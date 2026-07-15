using System.Text;
using ECommerce.API.Services;
using ECommerce.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

const string SessionCookieName = "ecommerce_session";
const string CorsPolicyName = "Frontend";

Environment.SetEnvironmentVariable(
    "DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE",
    Environment.GetEnvironmentVariable("DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE") ?? "false");

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddProblemDetails();
builder.Services.AddHttpContextAccessor();

builder.Services.Configure<OrderNotificationEmailOptions>(
    builder.Configuration.GetSection(OrderNotificationEmailOptions.SectionName));
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection(StorageOptions.SectionName));
builder.Services.Configure<AppOptions>(builder.Configuration.GetSection(AppOptions.SectionName));

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
var jwtKey = builder.Configuration["Jwt:Key"];
var jwtIssuer = builder.Configuration["Jwt:Issuer"];
var jwtAudience = builder.Configuration["Jwt:Audience"];

if (!builder.Environment.IsDevelopment())
{
    RequireSetting(connectionString, "ConnectionStrings__DefaultConnection");
    RequireSetting(jwtKey, "Jwt__Key");
    RequireSetting(jwtIssuer, "Jwt__Issuer");
    RequireSetting(jwtAudience, "Jwt__Audience");
    RequireSetting(builder.Configuration["GoogleAuth:ClientId"], "GoogleAuth__ClientId");
    RequireSetting(builder.Configuration["App:PublicBaseUrl"], "App__PublicBaseUrl");
    RequireSetting(builder.Configuration["DataProtection:KeysPath"], "DataProtection__KeysPath");
    RequireSetting(builder.Configuration["Storage:Endpoint"], "Storage__Endpoint");
    RequireSetting(builder.Configuration["Storage:Bucket"], "Storage__Bucket");
    RequireSetting(builder.Configuration["Storage:AccessKey"], "Storage__AccessKey");
    RequireSetting(builder.Configuration["Storage:SecretKey"], "Storage__SecretKey");

    if ((builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? []).Length == 0)
    {
        throw new InvalidOperationException("At least one Cors__AllowedOrigins value is required.");
    }
}

builder.Services.AddDbContext<ECommerceDbContext>(options => options.UseSqlServer(connectionString));
builder.Services.AddHostedService<ProductAutoUnpublishBackgroundService>();
builder.Services.AddScoped<IOrderNotificationEmailService, SmtpOrderNotificationEmailService>();
builder.Services.AddSingleton<IObjectStorageService, ObjectStorageService>();
builder.Services.AddSingleton<IImageFileValidator, ImageFileValidator>();
builder.Services.AddScoped<IMediaUrlService, MediaUrlService>();
builder.Services.AddSingleton<IBankAccountProtector, BankAccountProtector>();
builder.Services.AddScoped<IBankAccountService, BankAccountService>();
builder.Services.AddScoped<DatabaseReadyHealthCheck>();
builder.Services.AddHealthChecks();

var dataProtectionKeysPath = DataProtectionKeyDirectory.Resolve(
    builder.Configuration["DataProtection:KeysPath"],
    builder.Environment.ContentRootPath,
    builder.Environment.IsDevelopment());
var dataProtectionKeysDirectory = DataProtectionKeyDirectory.EnsureExists(dataProtectionKeysPath);
builder.Services.AddDataProtection()
    .SetApplicationName("ECommerceMVP")
    .PersistKeysToFileSystem(dataProtectionKeysDirectory);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtIssuer,
        ValidAudience = jwtAudience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey ?? string.Empty))
    };
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            if (context.Request.Cookies.TryGetValue(SessionCookieName, out var cookieToken))
            {
                context.Token = cookieToken;
            }

            return Task.CompletedTask;
        }
    };
});

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
if (builder.Environment.IsDevelopment() && allowedOrigins.Length == 0)
{
    allowedOrigins = ["http://localhost:3000", "http://0.0.0.0:3000"];
}

builder.Services.AddCors(options => options.AddPolicy(CorsPolicyName, policy =>
{
    policy.WithOrigins(allowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials();
}));

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
});

var app = builder.Build();

app.UseForwardedHeaders();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseExceptionHandler();
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseCors(CorsPolicyName);

app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/uploads/payment-proofs"))
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return;
    }

    await next();
});

app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapGet("/health/ready", async (DatabaseReadyHealthCheck check, CancellationToken cancellationToken) =>
{
    var result = await check.CheckAsync(cancellationToken);
    return result ? Results.Ok(new { status = "Healthy" }) : Results.StatusCode(503);
});
app.MapControllers();
app.Run();

static void RequireSetting(string? value, string environmentVariable)
{
    if (string.IsNullOrWhiteSpace(value))
    {
        throw new InvalidOperationException($"Missing required environment variable: {environmentVariable}");
    }
}

public partial class Program;
