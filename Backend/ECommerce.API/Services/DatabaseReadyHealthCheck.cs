using ECommerce.Data;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Services;

public sealed class DatabaseReadyHealthCheck(ECommerceDbContext context)
{
    public async Task<bool> CheckAsync(CancellationToken cancellationToken)
    {
        try
        {
            return await context.Database.CanConnectAsync(cancellationToken);
        }
        catch
        {
            return false;
        }
    }
}
