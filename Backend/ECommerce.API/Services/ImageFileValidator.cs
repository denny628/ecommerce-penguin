using Microsoft.AspNetCore.Http;

namespace ECommerce.API.Services;

public interface IImageFileValidator
{
    Task<ImageValidationResult> ValidateAsync(IFormFile file, long maxBytes, CancellationToken cancellationToken);
}

public sealed record ImageValidationResult(bool IsValid, string Extension, string ContentType, string Error)
{
    public static ImageValidationResult Invalid(string error) => new(false, string.Empty, string.Empty, error);
}

public sealed class ImageFileValidator : IImageFileValidator
{
    public async Task<ImageValidationResult> ValidateAsync(
        IFormFile file,
        long maxBytes,
        CancellationToken cancellationToken)
    {
        if (file.Length <= 0)
        {
            return ImageValidationResult.Invalid("圖片檔案不可為空。");
        }

        if (file.Length > maxBytes)
        {
            return ImageValidationResult.Invalid($"圖片不可超過 {maxBytes / 1024 / 1024}MB。");
        }

        await using var stream = file.OpenReadStream();
        var header = new byte[12];
        var bytesRead = await stream.ReadAsync(header.AsMemory(0, header.Length), cancellationToken);
        var detected = Detect(header.AsSpan(0, bytesRead));

        return detected ?? ImageValidationResult.Invalid("檔案內容不是支援的 jpg、png 或 webp 圖片。");
    }

    public static ImageValidationResult? Detect(ReadOnlySpan<byte> header)
    {
        if (header.Length >= 3 && header[0] == 0xff && header[1] == 0xd8 && header[2] == 0xff)
        {
            return new ImageValidationResult(true, ".jpg", "image/jpeg", string.Empty);
        }

        if (header.Length >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a }))
        {
            return new ImageValidationResult(true, ".png", "image/png", string.Empty);
        }

        if (header.Length >= 12 &&
            header[..4].SequenceEqual("RIFF"u8) &&
            header.Slice(8, 4).SequenceEqual("WEBP"u8))
        {
            return new ImageValidationResult(true, ".webp", "image/webp", string.Empty);
        }

        return null;
    }
}
