using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using System.Text.RegularExpressions;
using ECommerce.API.Services;
using ECommerce.Data;
using ECommerce.Models.Entities;
using Microsoft.Extensions.Options;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize]
public class OrderController : ControllerBase
{
    private const string PendingPaymentStatus = "待付款";
    private const string PaymentReviewStatus = "確認中";
    private const decimal ShippingFee = 60m;

    private readonly ECommerceDbContext _context;
    private readonly IWebHostEnvironment _env;
    private readonly IOrderNotificationEmailService _orderNotificationEmailService;
    private readonly ILogger<OrderController> _logger;
    private readonly IObjectStorageService _storage;
    private readonly IImageFileValidator _imageValidator;
    private readonly IMediaUrlService _mediaUrls;
    private readonly IBankAccountService _bankAccountService;
    private readonly StorageOptions _storageOptions;

    public OrderController(
        ECommerceDbContext context,
        IWebHostEnvironment env,
        IOrderNotificationEmailService orderNotificationEmailService,
        ILogger<OrderController> logger,
        IObjectStorageService storage,
        IImageFileValidator imageValidator,
        IMediaUrlService mediaUrls,
        IBankAccountService bankAccountService,
        IOptions<StorageOptions> storageOptions)
    {
        _context = context;
        _env = env;
        _orderNotificationEmailService = orderNotificationEmailService;
        _logger = logger;
        _storage = storage;
        _imageValidator = imageValidator;
        _mediaUrls = mediaUrls;
        _bankAccountService = bankAccountService;
        _storageOptions = storageOptions.Value;
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMyOrders()
    {
        if (!TryGetCurrentUserId(out int currentUserId))
        {
            return BadRequest(new { status = "Error", message = "🔒 認證失敗：無法識別有效的買家身分。" });
        }

        var orders = await _context.Orders
            .AsNoTracking()
            .Where(o => o.UserID == currentUserId)
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new
            {
                orderID = o.OrderID,
                status = o.Status,
                totalAmount = o.TotalAmount,
                createdAt = o.CreatedAt,
                receiverName = o.ReceiverName,
                receiverPhone = o.ReceiverPhone,
                receiverEmail = o.ReceiverEmail,
                instagram = o.Instagram,
                logisticsType = o.LogisticsType,
                storeId = o.StoreId,
                storeName = o.StoreName,
                shippingAddress = o.ShippingAddress,
                bankLastFive = o.BankLastFive,
                paymentProofImageUrl = string.IsNullOrWhiteSpace(o.PaymentProofImageUrl)
                    ? ""
                    : $"/api/orders/{Uri.EscapeDataString(o.OrderID)}/payment-proof",
                paymentSubmittedAt = o.PaymentSubmittedAt,
                items = o.OrderDetails.Select(od => new
                {
                    detailID = od.DetailID,
                    productName = od.ProductName,
                    imageUrl = od.ProductVariant != null && !string.IsNullOrEmpty(od.ProductVariant.VariantImageUrl)
                        ? _mediaUrls.ToProductUrl(od.ProductVariant.VariantImageUrl)
                        : (od.ProductVariant != null &&
                           od.ProductVariant.Product != null &&
                           od.ProductVariant.Product.ProductImages.Any()
                            ? _mediaUrls.ToProductUrl(od.ProductVariant.Product.ProductImages.OrderBy(pi => pi.SortOrder).First().ImageUrl)
                            : ""),
                    size = od.VariantSize,
                    color = od.VariantColor,
                    quantity = od.Quantity,
                    unitPrice = od.UnitPrice,
                    subtotal = od.UnitPrice * od.Quantity
                }).ToList()
            })
            .ToListAsync();

        var needsBankAccount = orders.Any(order =>
            order.status == "待付款" || order.status == PaymentReviewStatus);
        var bankAccount = needsBankAccount
            ? await _bankAccountService.GetAsync(HttpContext.RequestAborted)
            : null;

        return Ok(new { status = "Success", orders, bankAccount });
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrderFromCart([FromBody] CreateOrderRequest request)
    {
        if (!TryGetCurrentUserId(out int currentUserId))
        {
            return BadRequest(new { status = "Error", message = "🔒 認證失敗：無法識別有效的買家身分。" });
        }

        if (string.IsNullOrWhiteSpace(request.ReceiverName))
            return BadRequest(new { status = "Error", message = "請填寫收件人姓名。" });

        if (string.IsNullOrWhiteSpace(request.ReceiverPhone))
            return BadRequest(new { status = "Error", message = "請填寫收件人電話。" });

        if (string.IsNullOrWhiteSpace(request.ReceiverEmail))
            return BadRequest(new { status = "Error", message = "請填寫通知信箱。" });

        if (string.IsNullOrWhiteSpace(request.Instagram))
            return BadRequest(new { status = "Error", message = "請填寫 Instagram 帳號。" });

        if (string.IsNullOrWhiteSpace(request.StoreId) || string.IsNullOrWhiteSpace(request.StoreName))
            return BadRequest(new { status = "Error", message = "請填寫 7-11 門市店號與門市名稱。" });

        var bankAccount = await _bankAccountService.GetAsync(HttpContext.RequestAborted);
        if (bankAccount is null)
        {
            _logger.LogError("Payment settings are incomplete; order creation is disabled.");
            return StatusCode(503, new { status = "Error", message = "匯款資訊尚未完成設定，暫時無法建立訂單。" });
        }

        await ProductAvailabilityService.AutoUnpublishExpiredAsync(_context, DateTime.Now);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        try
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserID == currentUserId);

            if (user == null)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { status = "Error", message = "找不到使用者資料。" });
            }

            if (user.Role == "Blacklisted")
            {
                await transaction.RollbackAsync();
                return BadRequest(new { status = "Error", message = "此帳號目前無法建立訂單。" });
            }

            var cartItems = await _context.CartItems
                .Where(c => c.UserID == currentUserId)
                .ToListAsync();

            if (!cartItems.Any())
            {
                await transaction.RollbackAsync();
                return BadRequest(new { status = "Error", message = "⚠️ 您的購物車目前是空的，無法建立代購訂單。" });
            }

            var variantIds = cartItems.Select(c => c.VariantID).Distinct().ToList();

            var variants = await _context.ProductVariants
                .Include(v => v.Product)
                    .ThenInclude(p => p!.Category)
                .Include(v => v.Product)
                    .ThenInclude(p => p!.Tag)
                .Where(v => variantIds.Contains(v.VariantID))
                .ToDictionaryAsync(v => v.VariantID);

            foreach (var item in cartItems)
            {
                if (!variants.TryGetValue(item.VariantID, out var variant))
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { status = "Error", message = "❌ 結帳失敗：部分商品規格已不存在。" });
                }

                if (!variant.IsActive ||
                    variant.Product?.IsActive != true ||
                    ProductAvailabilityService.IsAutoUnpublishDue(variant.Product.AutoUnpublishAt, DateTime.Now))
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { status = "Error", message = "⚠️ 結帳失敗：部分商品已下架，請重新整理購物車。" });
                }

                if (variant.Stock < item.Quantity)
                {
                    await transaction.RollbackAsync();

                    var productName = variant.Product?.Name ?? "未知商品";

                    return BadRequest(new
                    {
                        status = "Error",
                        message = $"⚠️ 庫存不足：{productName}｜{variant.Color} / {variant.Size}，目前剩餘 {variant.Stock} 件。"
                    });
                }
            }

            string orderId = $"ORD-{DateTime.Now:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}";

            decimal totalAmount = cartItems.Sum(item =>
            {
                var variant = variants[item.VariantID];
                return variant.Price * item.Quantity;
            }) + ShippingFee;

            var notificationItems = cartItems
                .Select(item =>
                {
                    var variant = variants[item.VariantID];
                    return new OrderNotificationItem(
                        ProductName: variant.Product?.Name ?? "未知商品",
                        CategoryName: variant.Product?.Category?.Name,
                        TagName: variant.Product?.Tag?.Name,
                        Color: variant.Color,
                        Size: variant.Size,
                        Quantity: item.Quantity,
                        UnitPrice: variant.Price);
                })
                .ToList();

            var order = new Order
            {
                OrderID = orderId,
                UserID = currentUserId,
                TotalAmount = totalAmount,
                Status = "待付款",
                ShippingAddress = request.ShippingAddress,
                ReceiverName = request.ReceiverName.Trim(),
                ReceiverPhone = request.ReceiverPhone.Trim(),
                ReceiverEmail = request.ReceiverEmail.Trim(),
                Instagram = request.Instagram.Trim(),
                LogisticsType = request.LogisticsType,
                StoreId = request.StoreId?.Trim(),
                StoreName = request.StoreName?.Trim(),
                CreatedAt = DateTime.Now
            };

            await _context.Orders.AddAsync(order);

            foreach (var item in cartItems)
            {
                var variant = variants[item.VariantID];
                var productName = variant.Product?.Name ?? "未知商品";

                var affectedRows = await _context.ProductVariants
                    .Where(v => v.VariantID == item.VariantID && v.Stock >= item.Quantity)
                    .ExecuteUpdateAsync(setters =>
                        setters.SetProperty(v => v.Stock, v => v.Stock - item.Quantity)
                    );

                if (affectedRows == 0)
                {
                    await transaction.RollbackAsync();

                    return BadRequest(new
                    {
                        status = "Error",
                        message = $"⚠️ 庫存不足：{productName}｜{variant.Color} / {variant.Size}，庫存剛剛被其他人買走，請重新整理購物車。"
                    });
                }

                var orderDetail = new OrderDetail
                {
                    OrderID = orderId,
                    VariantID = item.VariantID,
                    Quantity = item.Quantity,
                    UnitPrice = variant.Price,
                    ProductName = productName,
                    VariantSize = variant.Size,
                    VariantColor = variant.Color
                };

                await _context.OrderDetails.AddAsync(orderDetail);
            }

            _context.CartItems.RemoveRange(cartItems);

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            try
            {
                await _orderNotificationEmailService.SendOrderCreatedAsync(
                    order,
                    notificationItems,
                    HttpContext.RequestAborted);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "訂單建立成功，但寄送下單通知信失敗。OrderID: {OrderID}", order.OrderID);
            }

            return Ok(new
            {
                status = "Success",
                orderID = orderId,
                orderStatus = order.Status,
                totalAmount = order.TotalAmount,
                bankAccount = new
                {
                    bankName = bankAccount.BankName,
                    bankCode = bankAccount.BankCode,
                    accountName = bankAccount.AccountName,
                    accountNumber = bankAccount.AccountNumber
                }
            });
        }
        catch (Exception exception)
        {
            await transaction.RollbackAsync();
            _logger.LogError(exception, "Order creation failed for user {UserID}.", currentUserId);
            return StatusCode(500, new
            {
                status = "Error",
                message = "建立訂單時發生系統異常，請稍後再試。"
            });
        }
    }

    [HttpPost("{orderId}/payment-proof")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadPaymentProof(
        string orderId,
        [FromForm] PaymentProofRequest request)
    {
        if (!TryGetCurrentUserId(out int currentUserId))
        {
            return BadRequest(new { status = "Error", message = "🔒 認證失敗：無法識別有效的買家身分。" });
        }

        if (string.IsNullOrWhiteSpace(request.BankLastFive) ||
            !Regex.IsMatch(request.BankLastFive, @"^\d{5}$"))
        {
            return BadRequest(new { status = "Error", message = "請輸入 5 碼匯款帳號末五碼。" });
        }

        if (request.Screenshot == null || request.Screenshot.Length == 0)
        {
            return BadRequest(new { status = "Error", message = "請上傳匯款截圖。" });
        }

        var order = await _context.Orders
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.OrderID == orderId && o.UserID == currentUserId);

        if (order == null)
        {
            return NotFound(new { status = "Error", message = "找不到此訂單。" });
        }

        if (!CanSubmitPaymentProof(order.Status))
        {
            return Conflict(new
            {
                status = "Error",
                message = "此訂單目前不是待付款狀態，無法重新提交匯款資料。",
                orderStatus = order.Status
            });
        }

        var validation = await _imageValidator.ValidateAsync(
            request.Screenshot,
            5 * 1024 * 1024,
            HttpContext.RequestAborted);
        if (!validation.IsValid)
        {
            return BadRequest(new { status = "Error", message = validation.Error });
        }

        var objectKey = $"{_storageOptions.PaymentProofPrefix.Trim('/')}/{Guid.NewGuid():N}{validation.Extension}";
        var previousObjectKey = order.PaymentProofImageUrl;
        var paymentSubmittedAt = DateTime.UtcNow;
        var objectUploaded = false;

        try
        {
            await using var uploadStream = request.Screenshot.OpenReadStream();
            await _storage.UploadAsync(
                uploadStream,
                objectKey,
                validation.ContentType,
                HttpContext.RequestAborted);
            objectUploaded = true;

            var updatedRows = await _context.Orders
                .Where(item =>
                    item.OrderID == orderId &&
                    item.UserID == currentUserId &&
                    item.Status == PendingPaymentStatus)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.BankLastFive, request.BankLastFive)
                    .SetProperty(item => item.PaymentProofImageUrl, objectKey)
                    .SetProperty(item => item.PaymentSubmittedAt, paymentSubmittedAt)
                    .SetProperty(item => item.Status, PaymentReviewStatus),
                    HttpContext.RequestAborted);

            if (updatedRows == 0)
            {
                await TryDeletePaymentProofObjectAsync(objectKey, "payment status race cleanup");
                return Conflict(new
                {
                    status = "Error",
                    message = "訂單狀態已變更，未接受這次匯款資料。請重新整理訂單。"
                });
            }
        }
        catch (OperationCanceledException)
        {
            if (objectUploaded)
            {
                await TryDeletePaymentProofObjectAsync(objectKey, "cancelled payment proof cleanup");
            }

            throw;
        }
        catch (Exception exception)
        {
            if (objectUploaded)
            {
                await TryDeletePaymentProofObjectAsync(objectKey, "failed payment proof cleanup");
            }

            _logger.LogError(exception, "Payment proof submission failed for order {OrderID}.", orderId);
            return StatusCode(500, new
            {
                status = "Error",
                message = "送出匯款資料時發生系統異常，請稍後再試。"
            });
        }

        if (!string.IsNullOrWhiteSpace(previousObjectKey) &&
            !string.Equals(previousObjectKey, objectKey, StringComparison.Ordinal))
        {
            await TryDeletePaymentProofObjectAsync(previousObjectKey, "replaced payment proof cleanup");
        }

        return Ok(new
        {
            status = "Success",
            message = "匯款資料已送出，請等待賣家確認。",
            orderID = orderId,
            orderStatus = PaymentReviewStatus,
            bankLastFive = request.BankLastFive,
            paymentProofImageUrl = $"/api/orders/{Uri.EscapeDataString(orderId)}/payment-proof"
        });
    }

    [HttpGet("{orderId}/payment-proof")]
    public async Task<IActionResult> GetPaymentProof(string orderId, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId)) return Unauthorized();

        var order = await _context.Orders.AsNoTracking().FirstOrDefaultAsync(
            item => item.OrderID == orderId,
            cancellationToken);
        if (order is null || string.IsNullOrWhiteSpace(order.PaymentProofImageUrl)) return NotFound();

        var isAdmin = User.IsInRole("Admin");
        if (!isAdmin && order.UserID != currentUserId) return Forbid();

        if (order.PaymentProofImageUrl.StartsWith("/uploads/payment-proofs/", StringComparison.OrdinalIgnoreCase))
        {
            var legacyFileName = Path.GetFileName(order.PaymentProofImageUrl);
            var legacyPath = Path.Combine(_env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot"), "uploads", "payment-proofs", legacyFileName);
            return System.IO.File.Exists(legacyPath)
                ? PhysicalFile(legacyPath, LegacyContentType(legacyPath))
                : NotFound();
        }

        var storedObject = await _storage.GetAsync(order.PaymentProofImageUrl, cancellationToken);
        return storedObject is null ? NotFound() : File(storedObject.Data, storedObject.ContentType);
    }

    private static string LegacyContentType(string path) => Path.GetExtension(path).ToLowerInvariant() switch
    {
        ".png" => "image/png",
        ".webp" => "image/webp",
        _ => "image/jpeg"
    };

    private static bool CanSubmitPaymentProof(string status) => status == PendingPaymentStatus;

    private async Task TryDeletePaymentProofObjectAsync(string? objectKey, string reason)
    {
        var paymentProofPrefix = $"{_storageOptions.PaymentProofPrefix.Trim('/')}/";
        if (string.IsNullOrWhiteSpace(objectKey) ||
            !objectKey.StartsWith(paymentProofPrefix, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        try
        {
            await _storage.DeleteAsync(objectKey, CancellationToken.None);
        }
        catch (Exception exception)
        {
            _logger.LogError(
                exception,
                "Unable to delete payment proof object {ObjectKey} during {Reason}.",
                objectKey,
                reason);
        }
    }

    private bool TryGetCurrentUserId(out int userId)
    {
        userId = 0;

        var userIdStr =
            User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value
            ?? User.FindFirst("UserID")?.Value
            ?? User.FindFirst("userId")?.Value;

        return !string.IsNullOrEmpty(userIdStr)
            && int.TryParse(userIdStr, out userId);
    }
}

public class CreateOrderRequest
{
    public string ReceiverName { get; set; } = string.Empty;
    public string ReceiverPhone { get; set; } = string.Empty;
    public string ReceiverEmail { get; set; } = string.Empty;
    public string Instagram { get; set; } = string.Empty;
    public string LogisticsType { get; set; } = string.Empty;
    public string? StoreId { get; set; }
    public string? StoreName { get; set; }
    public string ShippingAddress { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
}

public class PaymentProofRequest
{
    public string BankLastFive { get; set; } = string.Empty;
    public IFormFile? Screenshot { get; set; }
}
