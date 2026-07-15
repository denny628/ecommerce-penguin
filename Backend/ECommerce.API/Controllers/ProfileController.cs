using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using ECommerce.Data;
using ECommerce.Models.Entities;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/profile")]
[Authorize]
public class ProfileController : ControllerBase
{
    private readonly ECommerceDbContext _context;

    public ProfileController(ECommerceDbContext context)
    {
        _context = context;
    }

    public class UpdateProfileRequest
    {
        public string FullName { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public string Address { get; set; } = string.Empty;
        public string Instagram { get; set; } = string.Empty;
    }

    [HttpGet]
    public async Task<IActionResult> GetProfile()
    {
        if (!TryGetCurrentUserId(out int currentUserId))
        {
            return BadRequest(new { status = "Error", message = "認證失敗：無法識別有效的買家身分。" });
        }

        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserID == currentUserId);

        if (user == null)
        {
            return NotFound(new { status = "Error", message = "找不到使用者資料。" });
        }

        return Ok(new { status = "Success", user = ToProfileDto(user) });
    }

    [HttpPut]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        if (!TryGetCurrentUserId(out int currentUserId))
        {
            return BadRequest(new { status = "Error", message = "認證失敗：無法識別有效的買家身分。" });
        }

        var user = await _context.Users.FirstOrDefaultAsync(u => u.UserID == currentUserId);

        if (user == null)
        {
            return NotFound(new { status = "Error", message = "找不到使用者資料。" });
        }

        var fullName = request.FullName.Trim();
        var phone = request.Phone.Trim();
        var address = request.Address.Trim();
        var instagram = request.Instagram.Trim();

        if (fullName.Length > 50)
        {
            return BadRequest(new { status = "Error", message = "姓名不可超過 50 個字。" });
        }

        if (phone.Length > 255)
        {
            return BadRequest(new { status = "Error", message = "電話資料不可超過 255 個字。" });
        }

        if (address.Length > 500)
        {
            return BadRequest(new { status = "Error", message = "收貨地址不可超過 500 個字。" });
        }

        if (instagram.Length > 100)
        {
            return BadRequest(new { status = "Error", message = "Instagram 帳號不可超過 100 個字。" });
        }

        user.FullName = string.IsNullOrWhiteSpace(fullName) ? null : fullName;
        user.Phone = string.IsNullOrWhiteSpace(phone) ? null : phone;
        user.Address = string.IsNullOrWhiteSpace(address) ? null : address;
        user.Instagram = string.IsNullOrWhiteSpace(instagram) ? null : instagram;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            status = "Success",
            message = "帳號資料已更新。",
            user = ToProfileDto(user)
        });
    }

    private static object ToProfileDto(User user)
    {
        return new
        {
            user.UserID,
            user.Email,
            user.FullName,
            user.Phone,
            user.Address,
            user.Instagram,
            user.Role,
            user.CreatedAt
        };
    }

    private bool TryGetCurrentUserId(out int userId)
    {
        userId = 0;

        var userIdStr =
            User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value
            ?? User.FindFirst("UserID")?.Value
            ?? User.FindFirst("userId")?.Value;

        return !string.IsNullOrEmpty(userIdStr)
            && int.TryParse(userIdStr, out userId);
    }
}
