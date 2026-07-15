using System.Text.Json;
using ECommerce.API.Controllers;

namespace ECommerce.API.Services;

public sealed record ValidatedProductVariant(
    int? VariantID,
    string Size,
    string Color,
    int Stock);

public sealed record ProductInputValidationResult(
    string Name,
    IReadOnlyList<ValidatedProductVariant> Variants,
    bool HasVariantsPayload,
    string? ErrorMessage);

public static class ProductInputValidator
{
    private const int ProductNameMaxLength = 100;
    private const int VariantDimensionMaxLength = 50;
    private const decimal MaximumStoredPrice = 99_999_999.99m;

    private static readonly JsonSerializerOptions VariantJsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public static ProductInputValidationResult Validate(ProductController.UpdateProductFormData request)
    {
        var name = request.Name?.Trim() ?? string.Empty;
        if (name.Length == 0)
            return Failure(name, "商品名稱不得空白。");

        if (name.Length > ProductNameMaxLength)
            return Failure(name, $"商品名稱最多 {ProductNameMaxLength} 個字。");

        if (request.Price < 0)
            return Failure(name, "商品售價不可小於 0。");

        if (request.Price > MaximumStoredPrice)
            return Failure(name, "商品售價不可超過 99,999,999.99。");

        if (request.JpyPrice < 0)
            return Failure(name, "日幣價格不可小於 0。");

        if (request.JpyPrice > MaximumStoredPrice)
            return Failure(name, "日幣價格不可超過 99,999,999.99。");

        if (request.Stock < 0)
            return Failure(name, "商品庫存不可小於 0。");

        if (string.IsNullOrWhiteSpace(request.VariantsJson))
            return Success(name, [], hasVariantsPayload: false);

        List<ProductController.VariantPayloadDto>? payloads;
        try
        {
            payloads = JsonSerializer.Deserialize<List<ProductController.VariantPayloadDto>>(
                request.VariantsJson,
                VariantJsonOptions);
        }
        catch (JsonException)
        {
            return Failure(name, "商品規格資料格式錯誤。");
        }
        catch (NotSupportedException)
        {
            return Failure(name, "商品規格資料格式錯誤。");
        }

        if (payloads is null)
            return Failure(name, "商品規格資料格式錯誤。");

        var normalizedVariants = new List<ValidatedProductVariant>(payloads.Count);
        var colorsBySize = new Dictionary<string, HashSet<string>>(StringComparer.OrdinalIgnoreCase);

        foreach (var payload in payloads)
        {
            var size = payload.Size?.Trim() ?? string.Empty;
            var color = payload.Color?.Trim() ?? string.Empty;

            if (size.Length == 0)
                return Failure(name, "商品規格的尺寸不得空白。");

            if (size.Length > VariantDimensionMaxLength)
                return Failure(name, $"商品規格的尺寸最多 {VariantDimensionMaxLength} 個字。");

            if (color.Length == 0)
                return Failure(name, "商品規格的顏色不得空白。");

            if (color.Length > VariantDimensionMaxLength)
                return Failure(name, $"商品規格的顏色最多 {VariantDimensionMaxLength} 個字。");

            if (payload.Stock < 0)
                return Failure(name, $"商品規格「{color} / {size}」的庫存不可小於 0。");

            if (!colorsBySize.TryGetValue(size, out var colors))
            {
                colors = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                colorsBySize.Add(size, colors);
            }

            if (!colors.Add(color))
                return Failure(name, $"商品規格「{color} / {size}」的尺寸與顏色組合不可重複。");

            normalizedVariants.Add(new ValidatedProductVariant(
                payload.VariantID,
                size,
                color,
                payload.Stock));
        }

        return Success(name, normalizedVariants, hasVariantsPayload: true);
    }

    private static ProductInputValidationResult Success(
        string name,
        IReadOnlyList<ValidatedProductVariant> variants,
        bool hasVariantsPayload) =>
        new(name, variants, hasVariantsPayload, ErrorMessage: null);

    private static ProductInputValidationResult Failure(string name, string message) =>
        new(name, [], HasVariantsPayload: false, ErrorMessage: message);
}
