using System.Globalization;
using System.Net;
using System.Net.Mail;
using System.Text;
using ECommerce.Models.Entities;
using Microsoft.Extensions.Options;

namespace ECommerce.API.Services;

public sealed class OrderNotificationEmailOptions
{
    public const string SectionName = "OrderNotificationEmail";

    public bool Enabled { get; set; }
    public string Recipient { get; set; } = "teampenguin9527@gmail.com";
    public string From { get; set; } = string.Empty;
    public string FromName { get; set; } = "企鵝小隊代購商城";
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public string UserName { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public bool EnableSsl { get; set; } = true;

    public bool HasSmtpSettings()
    {
        var requiresPassword = !string.IsNullOrWhiteSpace(UserName);

        return !string.IsNullOrWhiteSpace(Recipient)
            && !string.IsNullOrWhiteSpace(From)
            && !string.IsNullOrWhiteSpace(Host)
            && Port > 0
            && (!requiresPassword || !string.IsNullOrWhiteSpace(Password));
    }
}

public sealed record OrderNotificationItem(
    string ProductName,
    string? CategoryName,
    string? TagName,
    string Color,
    string Size,
    int Quantity,
    decimal UnitPrice)
{
    public decimal Subtotal => UnitPrice * Quantity;
}

public sealed record OrderNotificationEmailModel(
    string OrderId,
    string ReceiverName,
    string ReceiverEmail,
    string Instagram,
    decimal TotalAmount,
    DateTime CreatedAt,
    string? StoreName,
    IReadOnlyCollection<OrderNotificationItem> Items);

public sealed record OrderNotificationEmail(string Subject, string Body);

public static class OrderNotificationEmailBuilder
{
    public static OrderNotificationEmail Build(OrderNotificationEmailModel model)
    {
        var subjectLabel = GetSubjectLabel(model.Items);
        var body = new StringBuilder();

        body.AppendLine("新訂單通知");
        body.AppendLine();
        body.AppendLine($"訂單編號：{model.OrderId}");
        body.AppendLine($"下單時間：{model.CreatedAt:yyyy-MM-dd HH:mm:ss}");
        body.AppendLine($"買家名稱：{model.ReceiverName}");
        body.AppendLine($"買家 Email：{model.ReceiverEmail}");

        if (!string.IsNullOrWhiteSpace(model.Instagram))
        {
            body.AppendLine($"Instagram：{model.Instagram}");
        }

        if (!string.IsNullOrWhiteSpace(model.StoreName))
        {
            body.AppendLine($"取貨門市：{model.StoreName}");
        }

        body.AppendLine();
        body.AppendLine("購買商品：");

        var index = 1;
        foreach (var item in model.Items)
        {
            body.AppendLine($"{index}. {item.ProductName}");
            body.AppendLine($"   標籤/類別：{GetItemLabel(item)}");
            body.AppendLine($"   規格：{item.Color} / {item.Size}");
            body.AppendLine($"   數量：{item.Quantity}");
            body.AppendLine($"   單價：{FormatCurrency(item.UnitPrice)}");
            body.AppendLine($"   小計：{FormatCurrency(item.Subtotal)}");
            body.AppendLine();
            index++;
        }

        body.AppendLine($"總金額：{FormatCurrency(model.TotalAmount)}");

        return new OrderNotificationEmail(
            Subject: $"{subjectLabel}下單通知",
            Body: body.ToString().TrimEnd());
    }

    private static string GetSubjectLabel(IEnumerable<OrderNotificationItem> items)
    {
        var labels = items
            .Select(GetItemLabel)
            .Where(label => !string.IsNullOrWhiteSpace(label))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return labels.Count switch
        {
            0 => "未分類",
            1 => labels[0],
            _ => "多類別"
        };
    }

    private static string GetItemLabel(OrderNotificationItem item)
    {
        if (!string.IsNullOrWhiteSpace(item.TagName))
        {
            return item.TagName.Trim();
        }

        if (!string.IsNullOrWhiteSpace(item.CategoryName))
        {
            return item.CategoryName.Trim();
        }

        return "未分類";
    }

    private static string FormatCurrency(decimal amount)
    {
        var format = amount == decimal.Truncate(amount) ? "N0" : "N2";
        return $"NT$ {amount.ToString(format, CultureInfo.InvariantCulture)}";
    }
}

public interface IOrderNotificationEmailService
{
    Task SendOrderCreatedAsync(
        Order order,
        IReadOnlyCollection<OrderNotificationItem> items,
        CancellationToken cancellationToken = default);
}

public sealed class SmtpOrderNotificationEmailService : IOrderNotificationEmailService
{
    private readonly OrderNotificationEmailOptions _options;
    private readonly ILogger<SmtpOrderNotificationEmailService> _logger;

    public SmtpOrderNotificationEmailService(
        IOptions<OrderNotificationEmailOptions> options,
        ILogger<SmtpOrderNotificationEmailService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task SendOrderCreatedAsync(
        Order order,
        IReadOnlyCollection<OrderNotificationItem> items,
        CancellationToken cancellationToken = default)
    {
        if (!_options.Enabled)
        {
            _logger.LogInformation("Order notification email is disabled. OrderID: {OrderID}", order.OrderID);
            return;
        }

        if (!_options.HasSmtpSettings())
        {
            _logger.LogWarning("Order notification email SMTP settings are incomplete. OrderID: {OrderID}", order.OrderID);
            return;
        }

        cancellationToken.ThrowIfCancellationRequested();

        var email = OrderNotificationEmailBuilder.Build(new OrderNotificationEmailModel(
            OrderId: order.OrderID,
            ReceiverName: order.ReceiverName ?? string.Empty,
            ReceiverEmail: order.ReceiverEmail ?? string.Empty,
            Instagram: order.Instagram ?? string.Empty,
            TotalAmount: order.TotalAmount,
            CreatedAt: order.CreatedAt,
            StoreName: order.StoreName,
            Items: items));

        using var message = new MailMessage
        {
            From = new MailAddress(_options.From, _options.FromName),
            Subject = email.Subject,
            Body = email.Body,
            IsBodyHtml = false
        };

        message.To.Add(_options.Recipient);

        using var client = new SmtpClient(_options.Host, _options.Port)
        {
            EnableSsl = _options.EnableSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false
        };

        if (!string.IsNullOrWhiteSpace(_options.UserName))
        {
            client.Credentials = new NetworkCredential(_options.UserName, _options.Password);
        }

        await client.SendMailAsync(message);
    }
}
