using Microsoft.Extensions.Options;

namespace ECommerce.API.Services;

public interface IMediaUrlService
{
    string ToProductUrl(string? storedValue);
}

public sealed class MediaUrlService(IOptions<AppOptions> options, IHttpContextAccessor httpContextAccessor)
    : IMediaUrlService
{
    public string ToProductUrl(string? storedValue)
    {
        if (string.IsNullOrWhiteSpace(storedValue)) return string.Empty;
        if (Uri.TryCreate(storedValue, UriKind.Absolute, out _)) return storedValue;
        if (!storedValue.Contains('.')) return storedValue;

        var baseUrl = options.Value.PublicBaseUrl.TrimEnd('/');
        if (string.IsNullOrWhiteSpace(baseUrl))
        {
            var request = httpContextAccessor.HttpContext?.Request;
            baseUrl = request is null ? string.Empty : $"{request.Scheme}://{request.Host}";
        }

        if (storedValue.StartsWith("products/", StringComparison.OrdinalIgnoreCase))
        {
            return $"{baseUrl}/api/media/{string.Join('/', storedValue.Split('/').Select(Uri.EscapeDataString))}";
        }

        var legacyName = storedValue.TrimStart('/');
        if (legacyName.StartsWith("uploads/", StringComparison.OrdinalIgnoreCase))
        {
            return $"{baseUrl}/{legacyName}";
        }

        return $"{baseUrl}/uploads/{Uri.EscapeDataString(legacyName)}";
    }
}
