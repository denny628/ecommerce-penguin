using ECommerce.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/media")]
public sealed class MediaController(IObjectStorageService storage) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("products/{**objectPath}")]
    public async Task<IActionResult> GetProductImage(string objectPath, CancellationToken cancellationToken)
    {
        var storedObject = await storage.GetAsync($"products/{objectPath}", cancellationToken);
        return storedObject is null
            ? NotFound()
            : File(storedObject.Data, storedObject.ContentType);
    }
}
