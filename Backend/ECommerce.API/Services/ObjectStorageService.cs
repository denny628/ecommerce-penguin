using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;

namespace ECommerce.API.Services;

public sealed record StoredObject(byte[] Data, string ContentType);

public interface IObjectStorageService
{
    Task<string> UploadAsync(Stream stream, string objectKey, string contentType, CancellationToken cancellationToken);
    Task<StoredObject?> GetAsync(string objectKey, CancellationToken cancellationToken);
    Task DeleteAsync(string objectKey, CancellationToken cancellationToken);
}

public sealed class ObjectStorageService : IObjectStorageService, IDisposable
{
    private readonly IWebHostEnvironment _environment;
    private readonly StorageOptions _options;
    private readonly bool _useLocalStorage;
    private readonly IAmazonS3? _s3;

    public ObjectStorageService(IWebHostEnvironment environment, IOptions<StorageOptions> options)
    {
        _environment = environment;
        _options = options.Value;
        _useLocalStorage = environment.IsDevelopment() && !_options.IsS3Configured();

        if (_useLocalStorage) return;
        if (!_options.IsS3Configured())
        {
            throw new InvalidOperationException("S3-compatible object storage settings are incomplete.");
        }

        var credentials = new BasicAWSCredentials(_options.AccessKey, _options.SecretKey);
        _s3 = new AmazonS3Client(credentials, new AmazonS3Config
        {
            ServiceURL = _options.Endpoint.TrimEnd('/'),
            ForcePathStyle = true,
            AuthenticationRegion = "auto"
        });
    }

    public async Task<string> UploadAsync(
        Stream stream,
        string objectKey,
        string contentType,
        CancellationToken cancellationToken)
    {
        var safeKey = NormalizeKey(objectKey);

        if (!_useLocalStorage)
        {
            await _s3!.PutObjectAsync(new PutObjectRequest
            {
                BucketName = _options.Bucket,
                Key = safeKey,
                InputStream = stream,
                ContentType = contentType,
                AutoCloseStream = false,
                DisablePayloadSigning = true,
                DisableDefaultChecksumValidation = true
            }, cancellationToken);
            return safeKey;
        }

        var localPath = GetLocalPath(safeKey);
        Directory.CreateDirectory(Path.GetDirectoryName(localPath)!);
        await using var output = File.Create(localPath);
        await stream.CopyToAsync(output, cancellationToken);
        return safeKey;
    }

    public async Task<StoredObject?> GetAsync(string objectKey, CancellationToken cancellationToken)
    {
        var safeKey = NormalizeKey(objectKey);

        if (!_useLocalStorage)
        {
            try
            {
                using var response = await _s3!.GetObjectAsync(
                    _options.Bucket,
                    safeKey,
                    cancellationToken);
                await using var buffer = new MemoryStream();
                await response.ResponseStream.CopyToAsync(buffer, cancellationToken);
                return new StoredObject(
                    buffer.ToArray(),
                    string.IsNullOrWhiteSpace(response.Headers.ContentType)
                        ? ContentTypeFor(safeKey)
                        : response.Headers.ContentType);
            }
            catch (AmazonS3Exception exception) when (
                exception.StatusCode == System.Net.HttpStatusCode.NotFound ||
                exception.ErrorCode == "NoSuchKey")
            {
                return null;
            }
        }

        var localPath = GetLocalPath(safeKey);
        if (!File.Exists(localPath)) return null;

        return new StoredObject(
            await File.ReadAllBytesAsync(localPath, cancellationToken),
            ContentTypeFor(safeKey));
    }

    public async Task DeleteAsync(string objectKey, CancellationToken cancellationToken)
    {
        var safeKey = NormalizeKey(objectKey);
        if (!_useLocalStorage)
        {
            await _s3!.DeleteObjectAsync(_options.Bucket, safeKey, cancellationToken);
            return;
        }

        var localPath = GetLocalPath(safeKey);
        if (File.Exists(localPath)) File.Delete(localPath);
        await Task.CompletedTask;
    }

    private string GetLocalPath(string objectKey) =>
        Path.Combine(_environment.ContentRootPath, "App_Data", "storage", objectKey.Replace('/', Path.DirectorySeparatorChar));

    private static string NormalizeKey(string objectKey)
    {
        var normalized = objectKey.Replace('\\', '/').TrimStart('/');
        if (string.IsNullOrWhiteSpace(normalized) ||
            normalized.Split('/').Any(segment => segment is "." or ".."))
        {
            throw new InvalidOperationException("Invalid object key.");
        }

        return normalized;
    }

    private static string ContentTypeFor(string objectKey) => Path.GetExtension(objectKey).ToLowerInvariant() switch
    {
        ".png" => "image/png",
        ".webp" => "image/webp",
        _ => "image/jpeg"
    };

    public void Dispose() => _s3?.Dispose();
}
