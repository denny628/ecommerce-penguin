using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using ECommerce.Data;
using ECommerce.Models.Entities;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace ECommerce.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    public const string SessionCookieName = "ecommerce_session";
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromDays(7);

    private readonly ECommerceDbContext _context;
    private readonly IConfiguration _configuration;
    private readonly IWebHostEnvironment _environment;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        ECommerceDbContext context,
        IConfiguration configuration,
        IWebHostEnvironment environment,
        ILogger<AuthController> logger)
    {
        _context = context;
        _configuration = configuration;
        _environment = environment;
        _logger = logger;
    }

    public class GoogleLoginRequest
    {
        public string IdToken { get; set; } = string.Empty;
    }

    [HttpPost("google-login")]
    public async Task<IActionResult> GoogleLogin([FromBody] GoogleLoginRequest request)
    {
        var clientId = _configuration["GoogleAuth:ClientId"];
        if (string.IsNullOrWhiteSpace(clientId))
        {
            return StatusCode(503, new { status = "Error", message = "Google 登入尚未完成設定。" });
        }

        try
        {
            var payload = await GoogleJsonWebSignature.ValidateAsync(
                request.IdToken,
                new GoogleJsonWebSignature.ValidationSettings { Audience = [clientId] });

            if (!IsGoogleEmailVerified(payload))
            {
                return BadRequest(new { status = "Error", message = "Google 信箱尚未完成驗證。" });
            }

            var user = await _context.Users.FirstOrDefaultAsync(item => item.Email == payload.Email);
            if (user is null)
            {
                user = new User
                {
                    FullName = payload.Name,
                    Email = payload.Email,
                    Role = "Buyer",
                    CreatedAt = DateTime.UtcNow
                };
                _context.Users.Add(user);
                await _context.SaveChangesAsync();
            }

            var token = GenerateJwtToken(user);
            Response.Cookies.Append(SessionCookieName, token, BuildCookieOptions());

            return Ok(new
            {
                status = "Success",
                message = "登入成功！",
                user = ToSessionUser(user)
            });
        }
        catch (InvalidJwtException)
        {
            return BadRequest(new { status = "Error", message = "Google Token 驗證失敗，無效的憑證。" });
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Google login failed.");
            return StatusCode(500, new { status = "Error", message = "伺服器內部錯誤。" });
        }
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        if (!TryGetCurrentUserId(out var userId)) return Unauthorized();

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(item => item.UserID == userId);
        return user is null
            ? Unauthorized()
            : Ok(new { status = "Success", user = ToSessionUser(user) });
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        Response.Cookies.Delete(SessionCookieName, BuildCookieOptions());
        return Ok(new { status = "Success" });
    }

    private static bool IsGoogleEmailVerified(GoogleJsonWebSignature.Payload payload) => payload.EmailVerified;

    private string GenerateJwtToken(User user)
    {
        var key = _configuration["Jwt:Key"]
            ?? throw new InvalidOperationException("JWT key is not configured.");
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
            SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.UserID.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim(ClaimTypes.Name, user.FullName ?? user.Email),
            new Claim(ClaimTypes.Role, user.Role)
        };

        var token = new JwtSecurityToken(
            issuer: _configuration["Jwt:Issuer"],
            audience: _configuration["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.Add(SessionLifetime),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private CookieOptions BuildCookieOptions() => new()
    {
        HttpOnly = true,
        Secure = !_environment.IsDevelopment() || Request.IsHttps,
        SameSite = SameSiteMode.Strict,
        Expires = DateTimeOffset.UtcNow.Add(SessionLifetime),
        IsEssential = true,
        Path = "/"
    };

    private bool TryGetCurrentUserId(out int userId)
    {
        var value = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        return int.TryParse(value, out userId);
    }

    private static object ToSessionUser(User user) => new
    {
        user.UserID,
        user.Email,
        user.FullName,
        user.Role
    };
}
