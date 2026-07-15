using ECommerce.Data;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Services;

public static class ProductAvailabilityService
{
    public static bool IsAutoUnpublishDue(DateTime? autoUnpublishAt, DateTime now)
    {
        return autoUnpublishAt.HasValue && autoUnpublishAt.Value <= now;
    }

    public static Task<int> AutoUnpublishExpiredAsync(
        ECommerceDbContext context,
        DateTime now,
        CancellationToken cancellationToken = default)
    {
        return context.Products
            .Where(product => product.IsActive && product.AutoUnpublishAt.HasValue && product.AutoUnpublishAt.Value <= now)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(product => product.IsActive, false),
                cancellationToken);
    }
}

public sealed class ProductAutoUnpublishBackgroundService : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(30);

    private readonly IServiceScopeFactory _scopeFactory;

    public ProductAutoUnpublishBackgroundService(IServiceScopeFactory scopeFactory)
    {
        _scopeFactory = scopeFactory;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            using var scope = _scopeFactory.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<ECommerceDbContext>();

            await ProductAvailabilityService.AutoUnpublishExpiredAsync(context, DateTime.Now, stoppingToken);
            await Task.Delay(PollInterval, stoppingToken);
        }
    }
}
