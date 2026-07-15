using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ECommerce.Data;
using Microsoft.AspNetCore.Authorization;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/test")] // 明確指定前綴路由為 /api/test
public class TestConnectionController : ControllerBase
{
    private readonly ECommerceDbContext _context;
    private readonly IWebHostEnvironment _environment;
    private readonly ILogger<TestConnectionController> _logger;

    public TestConnectionController(
        ECommerceDbContext context,
        IWebHostEnvironment environment,
        ILogger<TestConnectionController> logger)
    {
        _context = context;
        _environment = environment;
        _logger = logger;
    }

    [HttpGet("db-check")] // 完整路徑為 /api/test/db-check
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetUserCount()
    {
        if (_environment.IsProduction()) return NotFound();

        try
        {
            // 嘗試向家中的 SQL Server 查詢 Users 表的總筆數
            var count = await _context.Users.CountAsync();
            return Ok(new { 
                status = "Success", 
                message = "Mac 成功連線至家中的 SQL Server！", 
                userCount = count 
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Database diagnostic failed.");
            return StatusCode(500, new { 
                status = "Error", 
                message = "資料庫連線檢查失敗。"
            });
        }
    }
}
