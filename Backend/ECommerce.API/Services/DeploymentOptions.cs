namespace ECommerce.API.Services;

public sealed class AppOptions
{
    public const string SectionName = "App";
    public string PublicBaseUrl { get; set; } = string.Empty;
}

public sealed class StorageOptions
{
    public const string SectionName = "Storage";
    public string Endpoint { get; set; } = string.Empty;
    public string Bucket { get; set; } = string.Empty;
    public string AccessKey { get; set; } = string.Empty;
    public string SecretKey { get; set; } = string.Empty;
    public string ProductPrefix { get; set; } = "products";
    public string PaymentProofPrefix { get; set; } = "payment-proofs";

    public bool IsS3Configured() =>
        !string.IsNullOrWhiteSpace(Endpoint) &&
        !string.IsNullOrWhiteSpace(Bucket) &&
        !string.IsNullOrWhiteSpace(AccessKey) &&
        !string.IsNullOrWhiteSpace(SecretKey);
}
