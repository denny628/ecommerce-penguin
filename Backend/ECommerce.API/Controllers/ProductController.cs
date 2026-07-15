using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using ECommerce.API.Services;
using ECommerce.Data;
using ECommerce.Models.Entities;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/products")]
public class ProductController : ControllerBase
{
    private readonly ECommerceDbContext _context;
    private readonly IObjectStorageService _storage;
    private readonly IImageFileValidator _imageValidator;
    private readonly IMediaUrlService _mediaUrls;
    private readonly StorageOptions _storageOptions;
    private readonly ILogger<ProductController> _logger;

    public ProductController(
        ECommerceDbContext context,
        IObjectStorageService storage,
        IImageFileValidator imageValidator,
        IMediaUrlService mediaUrls,
        Microsoft.Extensions.Options.IOptions<StorageOptions> storageOptions,
        ILogger<ProductController> logger)
    {
        _context = context;
        _storage = storage;
        _imageValidator = imageValidator;
        _mediaUrls = mediaUrls;
        _storageOptions = storageOptions.Value;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetAllProducts(
        [FromQuery] int? categoryID = null,
        [FromQuery] int? tagID = null,
        [FromQuery] string? name = null,
        [FromQuery] bool includeInactive = false)
    {
        try
        {
            if (includeInactive && !User.IsInRole("Admin") && !User.IsInRole("Seller"))
                return Forbid();

            await ProductAvailabilityService.AutoUnpublishExpiredAsync(_context, DateTime.Now);

            var query = _context.Set<Product>()
                .Include(p => p.ProductImages)
                .Include(p => p.ProductVariants) 
                .AsQueryable();

            if (!includeInactive)
                query = query.Where(p => p.IsActive);

            if (categoryID.HasValue && categoryID.Value > 0)
                query = query.Where(p => p.CategoryID == categoryID.Value);

            if (tagID.HasValue && tagID.Value > 0)
                query = query.Where(p => p.TagID == tagID.Value);

            if (!string.IsNullOrEmpty(name))
                query = query.Where(p => p.Name.Contains(name));

            var dbProducts = await query.ToListAsync();

            var result = dbProducts.Select(p => new
            {
                productID = p.ProductID,
                categoryID = p.CategoryID,
                tagID = p.TagID,
                sellerID = p.SellerID,
                name = p.Name,
                description = p.Description,
                price = p.Price,
                jpyPrice = p.JpyPrice,
                salesType = p.SalesType,
                notes = p.Notes,
                isActive = p.IsActive,
                createdAt = p.CreatedAt,
                autoUnpublishAt = p.AutoUnpublishAt,
                
                stock = p.ProductVariants.Where(v => v.IsActive).Sum(v => v.Stock),
                sizes = p.ProductVariants.Where(v => v.IsActive).Select(v => v.Size).Distinct().ToArray(),
                colors = p.ProductVariants.Where(v => v.IsActive).Select(v => v.Color).Distinct().ToArray(),

                // 回傳明細：讓前端總覽畫面可以直接獲取並維護各個 SKU 的 VariantID 獨立細節
                variants = p.ProductVariants.Where(v => v.IsActive).Select(v => new {
                    v.VariantID,
                    v.Size,
                    v.Color,
                    v.Stock,
                    v.Price
                }).ToList(),

                imageUrl = p.ProductImages
                    .OrderBy(pi => pi.SortOrder)
                    .Select(pi => _mediaUrls.ToProductUrl(pi.ImageUrl))
                    .FirstOrDefault() ?? "📦",
                imageUrls = p.ProductImages
                    .OrderBy(pi => pi.SortOrder)
                    .Select(pi => _mediaUrls.ToProductUrl(pi.ImageUrl))
                    .ToList()
            }).ToList();
            
            return Ok(result);
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Product listing failed.");
            return StatusCode(500, new { message = "讀取商品時發生系統錯誤。" });
        }
    }

    public class UpdateProductFormData
    {
        public int CategoryID { get; set; }
        public int? TagID { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public decimal Price { get; set; }
        public decimal? JpyPrice { get; set; }
        public string SalesType { get; set; } = "InStock";
        public string? Notes { get; set; }
        public bool IsActive { get; set; } = true; 
        public DateTime? AutoUnpublishAt { get; set; }
        public List<IFormFile>? Images { get; set; }
        public string? SortedImages { get; set; }
        
        public int Stock { get; set; } 
        public string? Size { get; set; }
        public string? Colors { get; set; }
        public string VariantsJson { get; set; } = string.Empty; 
    }

    public class VariantPayloadDto
    {
        public int? VariantID { get; set; }
        public string Size { get; set; } = "M";
        public string Color { get; set; } = "官方原色";
        public int Stock { get; set; }
    }

    private static string ExtractImageFileName(string? imageReference)
    {
        if (string.IsNullOrWhiteSpace(imageReference)) return string.Empty;

        var path = imageReference.Trim();
        if (Uri.TryCreate(path, UriKind.Absolute, out var absoluteUri))
        {
            path = absoluteUri.AbsolutePath;
        }
        else
        {
            var suffixIndex = path.IndexOfAny(new[] { '?', '#' });
            if (suffixIndex >= 0) path = path[..suffixIndex];
        }

        path = path.Replace('\\', '/');
        var slashIndex = path.LastIndexOf('/');
        var fileName = slashIndex >= 0 ? path[(slashIndex + 1)..] : path;

        try
        {
            return Uri.UnescapeDataString(fileName);
        }
        catch (UriFormatException)
        {
            return fileName;
        }
    }

    private static bool ImageFileNamesMatch(string? storedValue, string? incomingValue) =>
        string.Equals(
            ExtractImageFileName(storedValue),
            ExtractImageFileName(incomingValue),
            StringComparison.OrdinalIgnoreCase);

    private static string CreateVariantKey(string? size, string? color)
    {
        var normalizedSize = size?.Trim() ?? string.Empty;
        var normalizedColor = color?.Trim() ?? string.Empty;
        return $"{normalizedSize.Length}:{normalizedSize}{normalizedColor}";
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Seller")]
    public async Task<IActionResult> CreateProduct([FromForm] UpdateProductFormData request)
    {
        try
        {
            var validation = ProductInputValidator.Validate(request);
            if (validation.ErrorMessage is not null)
                return BadRequest(new { status = "Error", message = validation.ErrorMessage });

            if (!request.AutoUnpublishAt.HasValue)
                return BadRequest(new { status = "Error", message = "請設定商品自動下架時間。" });

            var validatedImages = await ValidateImagesAsync(request.Images);
            if (validatedImages.Error is not null)
                return BadRequest(new { status = "Error", message = validatedImages.Error });

            var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
            if (string.IsNullOrEmpty(userIdStr) || !int.TryParse(userIdStr, out int currentUserId))
                return BadRequest(new { status = "Error", message = "🔒 認證失敗：無法識別有效的賣家身分。" });

            var product = new Product
            {
                CategoryID = request.CategoryID,
                TagID = request.TagID,
                SellerID = currentUserId,
                Name = validation.Name,
                Description = request.Description,
                Price = request.Price,
                JpyPrice = request.JpyPrice,
                SalesType = request.SalesType,
                Notes = request.Notes,
                IsActive = request.IsActive,
                CreatedAt = DateTime.Now,
                AutoUnpublishAt = request.AutoUnpublishAt
            };
            await _context.Set<Product>().AddAsync(product);
            await _context.SaveChangesAsync(); 

            if (validation.HasVariantsPayload)
            {
                foreach (var variant in validation.Variants)
                {
                    await _context.Set<ProductVariant>().AddAsync(new ProductVariant
                    {
                        ProductID = product.ProductID,
                        Size = variant.Size,
                        Color = variant.Color,
                        Stock = variant.Stock,
                        Price = request.Price,
                        IsActive = true
                    });
                }
                await _context.SaveChangesAsync();
            }

            if (validatedImages.Images.Count > 0)
            {
                int count = 0;
                foreach (var image in validatedImages.Images)
                {
                    var objectKey = $"{_storageOptions.ProductPrefix.Trim('/')}/{Guid.NewGuid():N}{image.Validation.Extension}";
                    await using var stream = image.File.OpenReadStream();
                    await _storage.UploadAsync(stream, objectKey, image.Validation.ContentType, HttpContext.RequestAborted);
                    await _context.Set<ProductImage>().AddAsync(new ProductImage { ProductID = product.ProductID, ImageUrl = objectKey, IsPrimary = (count == 0), SortOrder = ++count, CreatedAt = DateTime.UtcNow });
                }
                await _context.SaveChangesAsync();
            }

            return Ok(new { status = "Success", message = "上架成功！" });
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Product creation failed.");
            return StatusCode(500, new { status = "Error", message = "建立商品時發生系統錯誤。" });
        }
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateProduct(int id, [FromForm] UpdateProductFormData request)
    {
        var validation = ProductInputValidator.Validate(request);
        if (validation.ErrorMessage is not null)
            return BadRequest(new { status = "Error", message = validation.ErrorMessage });

        if (!request.AutoUnpublishAt.HasValue)
            return BadRequest(new { status = "Error", message = "請設定商品自動下架時間。" });

        var validatedImages = await ValidateImagesAsync(request.Images);
        if (validatedImages.Error is not null)
            return BadRequest(new { status = "Error", message = validatedImages.Error });

        var product = await _context.Set<Product>()
            .Include(p => p.ProductImages)
            .Include(p => p.ProductVariants) 
            .FirstOrDefaultAsync(p => p.ProductID == id);
            
        if (product == null) return NotFound(new { message = "找不到該商品物資" });

        product.CategoryID = request.CategoryID;
        product.TagID = request.TagID;
        product.Name = validation.Name;
        product.Description = request.Description;
        product.Price = request.Price;
        product.JpyPrice = request.JpyPrice;
        product.SalesType = request.SalesType;
        product.Notes = request.Notes;
        product.IsActive = request.IsActive; 
        product.AutoUnpublishAt = request.AutoUnpublishAt;

        // 比對前端最終傳來的 VariantsJson 進行資料庫實體增刪改
        if (validation.HasVariantsPayload)
        {
            var incomingVariants = validation.Variants;
            var incomingKeys = incomingVariants
                .Select(variant => CreateVariantKey(variant.Size, variant.Color))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var deletedVariants = product.ProductVariants
                .Where(variant => variant.IsActive &&
                    !incomingKeys.Contains(CreateVariantKey(variant.Size, variant.Color)))
                .ToList();

            foreach (var oldVariant in deletedVariants)
            {
                oldVariant.IsActive = false;
                oldVariant.Stock = 0;
            }

            foreach (var incomingVariant in incomingVariants)
            {
                var incomingKey = CreateVariantKey(incomingVariant.Size, incomingVariant.Color);
                var existingVariant = product.ProductVariants.FirstOrDefault(variant =>
                    string.Equals(
                        CreateVariantKey(variant.Size, variant.Color),
                        incomingKey,
                        StringComparison.OrdinalIgnoreCase));

                if (existingVariant == null)
                {
                    await _context.Set<ProductVariant>().AddAsync(new ProductVariant
                    {
                        ProductID = product.ProductID,
                        Size = incomingVariant.Size,
                        Color = incomingVariant.Color,
                        Stock = incomingVariant.Stock,
                        Price = request.Price,
                        IsActive = true
                    });
                }
                else
                {
                    existingVariant.Size = incomingVariant.Size;
                    existingVariant.Color = incomingVariant.Color;
                    existingVariant.Stock = incomingVariant.Stock;
                    existingVariant.Price = request.Price;
                    existingVariant.IsActive = true;
                }
            }
        }

        if (!string.IsNullOrEmpty(request.SortedImages))
        {
            List<string>? sortedReferences;
            try
            {
                sortedReferences = System.Text.Json.JsonSerializer.Deserialize<List<string>>(request.SortedImages);
            }
            catch (System.Text.Json.JsonException)
            {
                return BadRequest(new { status = "Error", message = "圖片排序資料格式錯誤。" });
            }

            if (sortedReferences is null || sortedReferences.Count != product.ProductImages.Count)
                return BadRequest(new { status = "Error", message = "圖片清單已變更，請重新整理後再試。" });

            var matchedImageIds = new HashSet<int>();
            for (int i = 0; i < sortedReferences.Count; i++)
            {
                var img = product.ProductImages.FirstOrDefault(pi =>
                    ImageFileNamesMatch(pi.ImageUrl, sortedReferences[i]));

                if (img is null || !matchedImageIds.Add(img.ImageID))
                    return BadRequest(new { status = "Error", message = "圖片排序資料無法對應目前商品，請重新整理後再試。" });

                img.SortOrder = i + 1;
                img.IsPrimary = i == 0;
            }
        }

        if (validatedImages.Images.Count > 0)
        {
            int existingCount = product.ProductImages.Count;
            foreach (var image in validatedImages.Images)
            {
                var objectKey = $"{_storageOptions.ProductPrefix.Trim('/')}/{Guid.NewGuid():N}{image.Validation.Extension}";
                await using var stream = image.File.OpenReadStream();
                await _storage.UploadAsync(stream, objectKey, image.Validation.ContentType, HttpContext.RequestAborted);
                await _context.Set<ProductImage>().AddAsync(new ProductImage { ProductID = product.ProductID, ImageUrl = objectKey, IsPrimary = (existingCount == 0), SortOrder = ++existingCount, CreatedAt = DateTime.UtcNow });
            }
        }

        await _context.SaveChangesAsync();
        await ProductAvailabilityService.AutoUnpublishExpiredAsync(_context, DateTime.Now);
        return Ok(new { status = "Success", message = "商品內容與 SKU 規格矩陣異動同步成功！" });
    }

    [HttpGet("tags")]
    public async Task<IActionResult> GetTags([FromQuery] string? name = null)
    {
        var query = _context.Set<Tag>().AsQueryable();
        if (!string.IsNullOrEmpty(name)) query = query.Where(t => t.Name.Contains(name));
        var tags = await query.OrderByDescending(t => t.CreatedAt).Select(t => new { t.TagID, t.Name, t.IsActive }).ToListAsync();
        return Ok(tags);
    }

    public class CreateTagRequest { public string Name { get; set; } = string.Empty; public bool IsActive { get; set; } = true; }

    [HttpPost("tags")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateTag([FromBody] CreateTagRequest request)
    {
        var tag = new Tag { Name = request.Name, IsActive = request.IsActive, CreatedAt = DateTime.Now };
        await _context.Set<Tag>().AddAsync(tag);
        await _context.SaveChangesAsync();
        return Ok(new { status = "Success" });
    }

    [HttpPut("tags/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateTag(int id, [FromBody] CreateTagRequest request)
    {
        var tag = await _context.Set<Tag>().FindAsync(id);
        if (tag == null) return NotFound();
        tag.Name = request.Name; tag.IsActive = request.IsActive;
        await _context.SaveChangesAsync();
        return Ok(new { status = "Success" });
    }

    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories([FromQuery] string? name = null)
    {
        var query = _context.Categories.AsQueryable();
        if (!string.IsNullOrEmpty(name)) query = query.Where(c => c.Name.Contains(name));
        var categories = await query.OrderBy(c => c.SortOrder).Select(c => new { c.CategoryID, c.Name, c.SortOrder, c.IsActive }).ToListAsync();
        return Ok(categories);
    }

    public class CreateCategoryRequest { public string Name { get; set; } = string.Empty; public int SortOrder { get; set; } = 1; public bool IsActive { get; set; } = true; }
    public class BatchActiveRequest { public List<int> ProductIDs { get; set; } = new(); public bool IsActive { get; set; } }

    [HttpPost("categories")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateCategory([FromBody] CreateCategoryRequest request)
    {
        var newCategory = new Category { Name = request.Name, SortOrder = request.SortOrder, IsActive = request.IsActive };
        await _context.Categories.AddAsync(newCategory);
        await _context.SaveChangesAsync();
        return Ok(new { status = "Success" });
    }

    [HttpPut("categories/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] CreateCategoryRequest request)
    {
        var category = await _context.Categories.FindAsync(id);
        if (category == null) return NotFound();
        category.Name = request.Name; category.SortOrder = request.SortOrder; category.IsActive = request.IsActive; 
        await _context.SaveChangesAsync();
        return Ok(new { status = "Success" });
    }

    [HttpDelete("images/by-name")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteProductImageByName([FromQuery] string fileName)
    {
        var normalizedFileName = ExtractImageFileName(fileName);
        if (string.IsNullOrEmpty(normalizedFileName)) return BadRequest(new { message = "檔名不可為空" });

        var storedSuffix = "/" + normalizedFileName;
        var img = await _context.Set<ProductImage>().FirstOrDefaultAsync(pi =>
            pi.ImageUrl == normalizedFileName || pi.ImageUrl.EndsWith(storedSuffix));

        if (img == null) return NotFound(new { message = "找不到指定圖片。" });
        if (img.ImageUrl.StartsWith("products/", StringComparison.OrdinalIgnoreCase))
        {
            await _storage.DeleteAsync(img.ImageUrl, HttpContext.RequestAborted);
        }
        _context.Set<ProductImage>().Remove(img);
        await _context.SaveChangesAsync();
        return Ok(new { status = "Success" });
    }

    [HttpPost("batch-active")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> BatchUpdateActive([FromBody] BatchActiveRequest request)
    {
        if (request.ProductIDs == null || !request.ProductIDs.Any()) return BadRequest(new { message = "未選取任何商品代碼。" });
        var products = await _context.Set<Product>().Where(p => request.ProductIDs.Contains(p.ProductID)).ToListAsync();
        var now = DateTime.Now;
        var expiredProductIds = new List<int>();

        foreach (var p in products)
        {
            if (request.IsActive && ProductAvailabilityService.IsAutoUnpublishDue(p.AutoUnpublishAt, now))
            {
                p.IsActive = false;
                expiredProductIds.Add(p.ProductID);
                continue;
            }

            p.IsActive = request.IsActive;
        }

        await _context.SaveChangesAsync();
        return Ok(new { status = "Success", expiredProductIds });
    }

    private async Task<(List<ValidatedImage> Images, string? Error)> ValidateImagesAsync(List<IFormFile>? files)
    {
        var validated = new List<ValidatedImage>();
        foreach (var file in files ?? [])
        {
            if (file.Length == 0) continue;
            var result = await _imageValidator.ValidateAsync(file, 5 * 1024 * 1024, HttpContext.RequestAborted);
            if (!result.IsValid) return ([], result.Error);
            validated.Add(new ValidatedImage(file, result));
        }

        return (validated, null);
    }

    private sealed record ValidatedImage(IFormFile File, ImageValidationResult Validation);
}
