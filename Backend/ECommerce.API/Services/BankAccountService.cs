using System.Text.RegularExpressions;
using ECommerce.Data;
using ECommerce.Models.Entities;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Services;

public sealed record BankAccountDto(
    string BankName,
    string BankCode,
    string AccountName,
    string AccountNumber,
    DateTime UpdatedAt);

public sealed class UpdateBankAccountRequest
{
    public string BankName { get; set; } = string.Empty;
    public string BankCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public string AccountNumber { get; set; } = string.Empty;
}

public static partial class BankAccountValidation
{
    [GeneratedRegex(@"^[0-9]{3}$", RegexOptions.CultureInvariant)]
    private static partial Regex BankCodeRegex();

    [GeneratedRegex(@"^[0-9]{6,16}$", RegexOptions.CultureInvariant)]
    private static partial Regex AccountNumberRegex();

    public static string NormalizeAccountNumber(string? value) =>
        Regex.Replace(value ?? string.Empty, @"[\s-]", string.Empty);

    public static bool IsValidBankCode(string? value) =>
        BankCodeRegex().IsMatch((value ?? string.Empty).Trim());

    public static bool IsValidAccountNumber(string? value) =>
        AccountNumberRegex().IsMatch(value ?? string.Empty);

    public static bool TryNormalize(
        UpdateBankAccountRequest request,
        out UpdateBankAccountRequest normalized,
        out string error)
    {
        normalized = new UpdateBankAccountRequest
        {
            BankName = (request.BankName ?? string.Empty).Trim(),
            BankCode = (request.BankCode ?? string.Empty).Trim(),
            AccountName = (request.AccountName ?? string.Empty).Trim(),
            AccountNumber = NormalizeAccountNumber(request.AccountNumber)
        };

        if (string.IsNullOrWhiteSpace(normalized.BankName) || normalized.BankName.Length > 100)
        {
            error = "銀行名稱為必填，且不可超過 100 個字元。";
            return false;
        }

        if (!IsValidBankCode(normalized.BankCode))
        {
            error = "銀行代碼必須是 3 碼數字。";
            return false;
        }

        if (string.IsNullOrWhiteSpace(normalized.AccountName) || normalized.AccountName.Length > 100)
        {
            error = "戶名為必填，且不可超過 100 個字元。";
            return false;
        }

        if (!IsValidAccountNumber(normalized.AccountNumber))
        {
            error = "銀行帳號必須是 6 至 16 碼數字。";
            return false;
        }

        error = string.Empty;
        return true;
    }
}

public interface IBankAccountProtector
{
    string Protect(string plaintext);
    string Unprotect(string ciphertext);
}

public sealed class BankAccountProtector : IBankAccountProtector
{
    private readonly IDataProtector _protector;

    public BankAccountProtector(IDataProtectionProvider provider)
    {
        _protector = provider.CreateProtector("ECommerceMVP.BankAccountSettings.v1");
    }

    public string Protect(string plaintext) => _protector.Protect(plaintext);
    public string Unprotect(string ciphertext) => _protector.Unprotect(ciphertext);
}

public interface IBankAccountService
{
    Task<BankAccountDto?> GetAsync(CancellationToken cancellationToken = default);
    Task<BankAccountDto> UpsertAsync(
        UpdateBankAccountRequest request,
        int updatedByUserID,
        CancellationToken cancellationToken = default);
}

public sealed class BankAccountService : IBankAccountService
{
    private const int SingletonID = 1;
    private readonly ECommerceDbContext _context;
    private readonly IBankAccountProtector _protector;

    public BankAccountService(ECommerceDbContext context, IBankAccountProtector protector)
    {
        _context = context;
        _protector = protector;
    }

    public async Task<BankAccountDto?> GetAsync(CancellationToken cancellationToken = default)
    {
        var setting = await _context.BankAccountSettings
            .AsNoTracking()
            .SingleOrDefaultAsync(item => item.BankAccountSettingID == SingletonID, cancellationToken);

        return setting is null ? null : ToDto(setting);
    }

    public async Task<BankAccountDto> UpsertAsync(
        UpdateBankAccountRequest request,
        int updatedByUserID,
        CancellationToken cancellationToken = default)
    {
        if (!BankAccountValidation.TryNormalize(request, out var normalized, out var error))
        {
            throw new ArgumentException(error, nameof(request));
        }

        var setting = await _context.BankAccountSettings
            .SingleOrDefaultAsync(item => item.BankAccountSettingID == SingletonID, cancellationToken);

        if (setting is null)
        {
            setting = new BankAccountSetting { BankAccountSettingID = SingletonID };
            await _context.BankAccountSettings.AddAsync(setting, cancellationToken);
        }

        setting.BankName = normalized.BankName;
        setting.BankCode = normalized.BankCode;
        setting.AccountNameEncrypted = _protector.Protect(normalized.AccountName);
        setting.AccountNumberEncrypted = _protector.Protect(normalized.AccountNumber);
        setting.UpdatedAt = DateTime.UtcNow;
        setting.UpdatedByUserID = updatedByUserID;

        await _context.SaveChangesAsync(cancellationToken);
        return ToDto(setting);
    }

    private BankAccountDto ToDto(BankAccountSetting setting) => new(
        setting.BankName,
        setting.BankCode,
        _protector.Unprotect(setting.AccountNameEncrypted),
        _protector.Unprotect(setting.AccountNumberEncrypted),
        setting.UpdatedAt);
}
