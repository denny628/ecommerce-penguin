using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using ECommerce.Data;
using ECommerce.Models.Entities;
using ECommerce.API.Services;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public class AdminController : ControllerBase
{
    private static readonly string[] AllowedOrderStatuses = { "待付款", "確認中", "已付款", "已出貨", "完成", "退款" };
    private static readonly string[] AllowedRoles = { "Buyer", "Seller", "Admin" };

    private readonly ECommerceDbContext _context;
    private readonly IMediaUrlService _mediaUrls;
    private readonly IBankAccountService _bankAccountService;

    public AdminController(
        ECommerceDbContext context,
        IMediaUrlService mediaUrls,
        IBankAccountService bankAccountService)
    {
        _context = context;
        _mediaUrls = mediaUrls;
        _bankAccountService = bankAccountService;
    }

    [HttpGet("bank-account")]
    public async Task<IActionResult> GetBankAccount()
    {
        Response.Headers.CacheControl = "no-store";
        var bankAccount = await _bankAccountService.GetAsync(HttpContext.RequestAborted);

        return Ok(bankAccount is null
            ? new
            {
                configured = false,
                bankName = string.Empty,
                bankCode = string.Empty,
                accountName = string.Empty,
                accountNumber = string.Empty,
                updatedAt = (DateTime?)null
            }
            : new
            {
                configured = true,
                bankName = bankAccount.BankName,
                bankCode = bankAccount.BankCode,
                accountName = bankAccount.AccountName,
                accountNumber = bankAccount.AccountNumber,
                updatedAt = (DateTime?)bankAccount.UpdatedAt
            });
    }

    [HttpPut("bank-account")]
    public async Task<IActionResult> UpdateBankAccount([FromBody] UpdateBankAccountRequest request)
    {
        Response.Headers.CacheControl = "no-store";

        var userIdValue = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value
            ?? User.FindFirst("UserID")?.Value;
        if (!int.TryParse(userIdValue, out var adminUserId))
        {
            return Unauthorized(new { status = "Error", message = "無法識別管理員身分。" });
        }

        try
        {
            var bankAccount = await _bankAccountService.UpsertAsync(
                request,
                adminUserId,
                HttpContext.RequestAborted);

            return Ok(new
            {
                status = "Success",
                configured = true,
                bankName = bankAccount.BankName,
                bankCode = bankAccount.BankCode,
                accountName = bankAccount.AccountName,
                accountNumber = bankAccount.AccountNumber,
                updatedAt = bankAccount.UpdatedAt
            });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { status = "Error", message = exception.Message });
        }
    }

    [HttpGet("orders")]
    public async Task<IActionResult> GetOrders([FromQuery] int? categoryID = null, [FromQuery] string? productName = null, [FromQuery] string? sellerName = null)
    {
        var query = _context.Orders
            .Include(o => o.OrderDetails)
                .ThenInclude(od => od.ProductVariant)
                    .ThenInclude(v => v!.Product)
                        .ThenInclude(p => p!.Seller)
            .Include(o => o.OrderDetails)
                .ThenInclude(od => od.ProductVariant)
                    .ThenInclude(v => v!.Product)
                        .ThenInclude(p => p!.ProductImages)
            .AsNoTracking()
            .AsQueryable();

        if (categoryID.HasValue && categoryID.Value > 0)
        {
            query = query.Where(o => o.OrderDetails.Any(od =>
                od.ProductVariant != null &&
                od.ProductVariant.Product != null &&
                od.ProductVariant.Product.CategoryID == categoryID.Value));
        }

        var cleanProductName = productName?.Trim();
        if (!string.IsNullOrWhiteSpace(cleanProductName))
        {
            query = query.Where(o => o.OrderDetails.Any(od =>
                od.ProductVariant != null &&
                od.ProductVariant.Product != null &&
                od.ProductVariant.Product.Name.Contains(cleanProductName)));
        }

        var cleanSellerName = sellerName?.Trim();
        if (!string.IsNullOrWhiteSpace(cleanSellerName))
        {
            query = query.Where(o => o.OrderDetails.Any(od =>
                od.ProductVariant != null &&
                od.ProductVariant.Product != null &&
                od.ProductVariant.Product.Seller != null &&
                (
                    (od.ProductVariant.Product.Seller.FullName != null &&
                        od.ProductVariant.Product.Seller.FullName.Contains(cleanSellerName)) ||
                    od.ProductVariant.Product.Seller.Email.Contains(cleanSellerName)
                )));
        }

        var dbOrders = await query
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        var orders = dbOrders
            .Select(o => new
            {
                orderID = o.OrderID,
                userID = o.UserID,
                totalAmount = o.TotalAmount,
                status = o.Status,
                receiverName = o.ReceiverName,
                receiverPhone = o.ReceiverPhone,
                logisticsType = o.LogisticsType,
                storeId = o.StoreId,
                storeName = o.StoreName,
                createdAt = o.CreatedAt,
                shippingAddress = o.ShippingAddress,
                instagram = o.Instagram,
                receiverEmail = o.ReceiverEmail,
                bankLastFive = o.BankLastFive,
                paymentProofImageUrl = string.IsNullOrWhiteSpace(o.PaymentProofImageUrl)
                    ? ""
                    : $"/api/orders/{Uri.EscapeDataString(o.OrderID)}/payment-proof",
                paymentSubmittedAt = o.PaymentSubmittedAt,
                items = o.OrderDetails.Select(od => new
                {
                    productName = od.ProductName,
                    sellerName = od.ProductVariant != null &&
                        od.ProductVariant.Product != null &&
                        od.ProductVariant.Product.Seller != null
                            ? (od.ProductVariant.Product.Seller.FullName ?? od.ProductVariant.Product.Seller.Email)
                            : "",
                    imageUrl = od.ProductVariant != null && od.ProductVariant.Product != null
                        ? _mediaUrls.ToProductUrl(od.ProductVariant.Product.ProductImages
                            .OrderBy(pi => pi.SortOrder)
                            .Select(pi => pi.ImageUrl)
                            .FirstOrDefault())
                        : "",
                    quantity = od.Quantity,
                    unitPrice = od.UnitPrice,
                    size = od.VariantSize,
                    color = od.VariantColor
                }).ToList()
            })
            .ToList();

        return Ok(orders);
    }

    public class UpdateOrderStatusRequest
    {
        public string Status { get; set; } = string.Empty;
    }

    public class BatchUpdateOrderStatusRequest
    {
        public List<string> OrderIds { get; set; } = new();
        public string Status { get; set; } = string.Empty;
    }

    [HttpPut("orders/{orderId}/status")]
    public async Task<IActionResult> UpdateOrderStatus(string orderId, [FromBody] UpdateOrderStatusRequest request)
    {
        var cleanStatus = (request.Status ?? "").Trim();

        if (!AllowedOrderStatuses.Contains(cleanStatus))
        {
            return BadRequest(new { status = "Error", message = "不支援的訂單狀態。" });
        }

        var order = await _context.Orders.FirstOrDefaultAsync(o => o.OrderID == orderId);

        if (order == null)
        {
            return NotFound(new { status = "Error", message = "找不到此訂單。" });
        }

        order.Status = cleanStatus;
        await _context.SaveChangesAsync();

        return Ok(new
        {
            status = "Success",
            orderID = order.OrderID,
            orderStatus = order.Status
        });
    }

    [HttpPut("orders/status")]
    public async Task<IActionResult> BatchUpdateOrderStatus([FromBody] BatchUpdateOrderStatusRequest request)
    {
        var cleanStatus = (request.Status ?? "").Trim();

        if (!AllowedOrderStatuses.Contains(cleanStatus))
        {
            return BadRequest(new { status = "Error", message = "不支援的訂單狀態。" });
        }

        var orderIds = request.OrderIds
            .Where(orderId => !string.IsNullOrWhiteSpace(orderId))
            .Select(orderId => orderId.Trim())
            .Distinct()
            .ToList();

        if (!orderIds.Any())
        {
            return BadRequest(new { status = "Error", message = "請先選取要更新的訂單。" });
        }

        var orders = await _context.Orders
            .Where(o => orderIds.Contains(o.OrderID))
            .ToListAsync();

        if (orders.Count != orderIds.Count)
        {
            var foundOrderIds = orders.Select(o => o.OrderID).ToHashSet();
            var missingOrderIds = orderIds.Where(orderId => !foundOrderIds.Contains(orderId)).ToList();

            return NotFound(new
            {
                status = "Error",
                message = "部分訂單不存在，未執行批量更新。",
                missingOrderIds
            });
        }

        foreach (var order in orders)
        {
            order.Status = cleanStatus;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            status = "Success",
            orderStatus = cleanStatus,
            updatedCount = orders.Count,
            orderIDs = orders.Select(o => o.OrderID).ToList()
        });
    }

    // 🟢 (1) 查詢所有人員資訊（升級：支援名稱與 Email 模糊查詢）
    [HttpGet("users")]
    public async Task<IActionResult> GetAllUsers([FromQuery] string? keyword = null)
    {
        var query = _context.Set<User>().AsQueryable();

        if (!string.IsNullOrEmpty(keyword))
        {
            query = query.Where(u => (u.FullName != null && u.FullName.Contains(keyword)) || u.Email.Contains(keyword));
        }

        var users = await query
            .OrderByDescending(u => u.UserID)
            .Select(u => new {
                u.UserID,
                u.Email,
                u.FullName,
                u.Role
            })
            .ToListAsync();
        return Ok(users);
    }

    public class UpdateUserStatusRequest
    {
        public string Role { get; set; } = "Buyer"; // 只接收 Role 欄位
    }

    [HttpPut("users/{id}/status")]
    public async Task<IActionResult> UpdateUserStatus(int id, [FromBody] UpdateUserStatusRequest request)
    {
        var targetUser = await _context.Set<User>().FindAsync(id);
        if (targetUser == null) return NotFound(new { message = "找不到該名使用者資料" });

        var cleanRole = request.Role.Trim();
        if (!AllowedRoles.Contains(cleanRole))
        {
            return BadRequest(new { message = "不支援的使用者角色。" });
        }

        targetUser.Role = cleanRole;

        await _context.SaveChangesAsync();
        return Ok(new { status = "Success", message = $"使用者「{targetUser.FullName}」權限狀態已成功變更！" });
    }
}
