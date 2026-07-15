namespace ECommerce.API.Services;

public static class DataProtectionKeyDirectory
{
    private const string ApplicationDirectoryName = "ECommerceMVP";
    private const string KeyDirectoryName = "DataProtection-Keys";

    public static string Resolve(
        string? configuredPath,
        string contentRootPath,
        bool isDevelopment)
    {
        if (string.IsNullOrWhiteSpace(contentRootPath))
            throw new InvalidOperationException("API content root path is unavailable.");

        string candidatePath;
        if (string.IsNullOrWhiteSpace(configuredPath))
        {
            if (!isDevelopment)
                throw new InvalidOperationException(
                    "DataProtection__KeysPath must point to a directory outside the API release directory.");

            var localApplicationData = Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(localApplicationData))
                throw new InvalidOperationException("Unable to locate the current user's local application-data directory.");

            candidatePath = Path.Combine(
                localApplicationData,
                ApplicationDirectoryName,
                KeyDirectoryName,
                "Development");
        }
        else
        {
            candidatePath = Environment.ExpandEnvironmentVariables(configuredPath.Trim());
            if (!Path.IsPathRooted(candidatePath))
                candidatePath = Path.Combine(contentRootPath, candidatePath);
        }

        var resolvedPath = Path.GetFullPath(candidatePath);
        var resolvedContentRoot = Path.GetFullPath(contentRootPath);
        if (IsSameOrChildPath(resolvedPath, resolvedContentRoot))
        {
            throw new InvalidOperationException(
                "Data Protection keys must be stored outside the API project and release directory.");
        }

        return resolvedPath;
    }

    public static DirectoryInfo EnsureExists(string path)
    {
        var directory = Directory.CreateDirectory(path);
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(
                directory.FullName,
                UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }

        return directory;
    }

    private static bool IsSameOrChildPath(string candidatePath, string parentPath)
    {
        var comparison = OperatingSystem.IsWindows()
            ? StringComparison.OrdinalIgnoreCase
            : StringComparison.Ordinal;
        var normalizedParent = Path.TrimEndingDirectorySeparator(parentPath);
        var normalizedCandidate = Path.TrimEndingDirectorySeparator(candidatePath);

        return string.Equals(normalizedCandidate, normalizedParent, comparison) ||
               normalizedCandidate.StartsWith(
                   normalizedParent + Path.DirectorySeparatorChar,
                   comparison);
    }
}
