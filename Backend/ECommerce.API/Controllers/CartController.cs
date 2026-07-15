using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using ECommerce.API.Services;
using ECommerce.Data;
using ECommerce.Models.Entities;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/cart")]
[Authorize] // 🔒 受 JWT 安全憑證保護
public class CartController : ControllerBase
{
    private readonly ECommerceDbContext _context;
    private readonly IMediaUrlService _mediaUrls;

    public CartController(ECommerceDbContext context, IMediaUrlService mediaUrls)
    {
        _context = context;
        _mediaUrls = mediaUrls;
    }

    public class AddToCartRequest
    {
        public int ProductID { get; set; }
        public int Quantity { get; set; } = 1;
        // 接收前端傳來的規格字串，我們要靠這兩個去反查出 VariantID
        public string Size { get; set; } = "M";
        public string Color { get; set; } = "官方原色";
    }

    // 🟢 1. 修正：讀取購物車時，改由 CartItem -> ProductVariant -> Product 進行深度關聯撈取
    [HttpGet]
    public async Task<IActionResult> GetCart()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (!int.TryParse(userIdClaim, out int userId)) return BadRequest(new { status = "Error" });

        await ProductAvailabilityService.AutoUnpublishExpiredAsync(_context, DateTime.Now);

        var dbCartItems = await _context.Set<CartItem>()
            .Where(c => c.UserID == userId)
            .Include(c => c.ProductVariant)                    // 關聯到規格表
                .ThenInclude(pv => pv!.Product)                // 再往上關聯到商品主檔
                    .ThenInclude(p => p!.ProductImages)        // 再關聯到商品圖片
            .AsNoTracking()
            .ToListAsync();

        var cartItems = dbCartItems.Select(c => new
            {
                cartItemID = c.CartItemID,
                productID = c.ProductVariant != null ? c.ProductVariant.ProductID : 0,
                name = c.ProductVariant != null && c.ProductVariant.Product != null ? c.ProductVariant.Product.Name : "未知商品",
                
                // 🟢 金額改抓該規格 (Variant) 的獨立定價
                price = c.ProductVariant != null ? c.ProductVariant.Price : 0,
                quantity = c.Quantity,
                
                // 🟢 尺寸與顏色改由 Variant 提供
                size = c.ProductVariant != null ? c.ProductVariant.Size : "",
                color = c.ProductVariant != null ? c.ProductVariant.Color : "",
                
                salesType = c.ProductVariant != null && c.ProductVariant.Product != null ? c.ProductVariant.Product.SalesType : "InStock",
                isAvailable = c.ProductVariant != null &&
                    c.ProductVariant.IsActive &&
                    c.ProductVariant.Product != null &&
                    c.ProductVariant.Product.IsActive,
                
                // 🟢 圖片邏輯：優先使用該規格的專屬特寫圖，若無，則 fallback 到主檔的第一張商品圖
                imageUrl = c.ProductVariant != null && !string.IsNullOrEmpty(c.ProductVariant.VariantImageUrl)
                    ? _mediaUrls.ToProductUrl(c.ProductVariant.VariantImageUrl)
                    : (c.ProductVariant != null && c.ProductVariant.Product != null && c.ProductVariant.Product.ProductImages.Any()
                        ? _mediaUrls.ToProductUrl(c.ProductVariant.Product.ProductImages.OrderBy(pi => pi.SortOrder).First().ImageUrl)
                        : "📦")
            })
            .ToList();

        var totalAmount = cartItems.Sum(item => item.price * item.quantity);

        return Ok(new { status = "Success", items = cartItems, totalAmount = totalAmount });
    }

    // 🟢 2. 修正：加入購物車時，必須先反查出 VariantID 才能操作，並且防禦該 SKU 的獨立庫存
    [HttpPost("add")]
    [Authorize]
    public async Task<IActionResult> AddToCart([FromBody] AddToCartRequest request)
    {
        var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrEmpty(userIdStr) || !int.TryParse(userIdStr, out int userId))
        {
            return BadRequest(new { status = "Error", message = "🔒 認證失敗：無法在通行證中識別有效的會員身分。" });
        }

        await ProductAvailabilityService.AutoUnpublishExpiredAsync(_context, DateTime.Now);

        // 1. 🟢 核心變更：不再找 Product，而是利用 ProductID + Size + Color 去資料庫找出唯一的 SKU 規格 (Variant)
        var variant = await _context.Set<ProductVariant>()
            .Include(v => v.Product)
            .FirstOrDefaultAsync(v => v.IsActive && v.ProductID == request.ProductID && v.Size == request.Size && v.Color == request.Color);

        if (variant?.Product == null)
            return NotFound(new { status = "Error", message = "該商品規格目前不存在或已下架。" });

        if (request.Quantity > 0 &&
            (!variant.Product.IsActive ||
             ProductAvailabilityService.IsAutoUnpublishDue(variant.Product.AutoUnpublishAt, DateTime.Now)))
        {
            return NotFound(new { status = "Error", message = "該商品規格目前不存在或已下架。" });
        }

        // 2. 盤查該買家目前購物車內是否「已經存在」同款同規格項目（現在直接認 VariantID 即可）
        var existingItem = await _context.Set<CartItem>()
            .FirstOrDefaultAsync(c => c.UserID == userId && c.VariantID == variant.VariantID);

        int currentCartQty = existingItem != null ? existingItem.Quantity : 0;
        int targetTotalQty = currentCartQty + request.Quantity; // request.Quantity 有可能是負數

        // 3. 🟢 庫存防線變更：防禦標準改為該規格 (Variant) 的獨立庫存 Variant.Stock
        if (request.Quantity > 0 && targetTotalQty > variant.Stock)
        {
            return BadRequest(new { 
                status = "Error", 
                message = "⚠️ 抱歉！該規格物資目前庫存不足，無法再追加更多數量。" 
            });
        }

        // 執行變更或銷毀
        if (existingItem != null)
        {
            existingItem.Quantity = targetTotalQty;
            if (existingItem.Quantity <= 0) _context.Set<CartItem>().Remove(existingItem);
        }
        else if (request.Quantity > 0)
        {
            // 🟢 新增購物車項目時，只紀錄 VariantID (再也不需要存 ProductID, Size, Color)
            var newItem = new CartItem {
                UserID = userId, 
                VariantID = variant.VariantID, 
                Quantity = request.Quantity,
                AddedAt = DateTime.Now
            };
            await _context.Set<CartItem>().AddAsync(newItem);
        }

        await _context.SaveChangesAsync();
        return Ok(new { status = "Success", message = "購物車配額更新成功！" });
    }
    
    [HttpDelete("clear")]
    public async Task<IActionResult> ClearCart()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!int.TryParse(userIdClaim, out int userId)) return BadRequest(new { status = "Error" });

        var userCartItems = await _context.Set<CartItem>().Where(c => c.UserID == userId).ToListAsync();
        if (userCartItems.Any())
        {
            _context.Set<CartItem>().RemoveRange(userCartItems);
            await _context.SaveChangesAsync();
        }

        return Ok(new { status = "Success", message = "購物車已清空！" });
    }
}
