
using System.Text;
using System.Threading.RateLimiting;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using NABCONS.Api.Configuration;
using NABCONS.Api.Data;
using NABCONS.Api.Models;
using NABCONS.Api.Services;

// Utility: print a hash for the analytics password and exit.
//   NABCONS.Api.exe --hash-password "your password"
if (args.Length == 2 && args[0] == "--hash-password")
{
    Console.WriteLine(AnalyticsPasswordHasher.Hash(args[1]));
    return;
}

var builder = WebApplication.CreateBuilder(args);
// =====================================
// CORS CONFIGURATION
// =====================================

builder.Services.AddCors(options =>
{
    options.AddPolicy("NABCONSCors", policy =>
    {
        policy.WithOrigins(
                "http://localhost:4200",
                "http://localhost:50908"
            )
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddControllers();
// Allow Angular development server to access the API
builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularDev", policy =>
    {
        policy
            .WithOrigins(
                "http://localhost:50908",
                "http://localhost:61115"
            )
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});
builder.Services.AddAuthorization(options =>
{
    // Plain [Authorize] means "any CMS user". The analytics-page login
    // (role AnalyticsViewer) is deliberately excluded from the CMS.
    options.DefaultPolicy = new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .RequireRole(CmsRoles.All)
        .Build();

    options.AddPolicy("SuperAdminOnly", policy =>
        policy.RequireRole(CmsRoles.SuperAdmin));

    options.AddPolicy("AnalyticsViewers", policy =>
        policy.RequireRole(CmsRoles.AnalyticsViewer, CmsRoles.SuperAdmin));

    options.AddPolicy("ContentEditors", policy =>
        policy.RequireRole(CmsRoles.SuperAdmin, CmsRoles.Editor));

    options.AddPolicy("ContentPublishers", policy =>
        policy.RequireRole(CmsRoles.SuperAdmin, CmsRoles.Publisher));

    options.AddPolicy("CmsUsers", policy =>
        policy.RequireRole(
            CmsRoles.SuperAdmin,
            CmsRoles.Editor,
            CmsRoles.Publisher,
            CmsRoles.Viewer
        ));
});

// MongoDB configuration
builder.Services.Configure<MongoDbSettings>(
    builder.Configuration.GetSection("MongoDbSettings")
);

builder.Services.AddSingleton<MongoDbContext>();

// JWT configuration
builder.Services.Configure<JwtSettings>(
    builder.Configuration.GetSection("JwtSettings")
);

var jwtSettings = builder.Configuration
    .GetSection("JwtSettings")
    .Get<JwtSettings>()
    ?? throw new InvalidOperationException("JWT settings are missing.");

if (string.IsNullOrWhiteSpace(jwtSettings.SecretKey) ||
    Encoding.UTF8.GetByteCount(jwtSettings.SecretKey) < 32)
{
    throw new InvalidOperationException(
        "JWT secret must contain at least 32 bytes."
    );
}

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme =
        JwtBearerDefaults.AuthenticationScheme;

    options.DefaultChallengeScheme =
        JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        RoleClaimType = ClaimTypes.Role,

        ValidIssuer = jwtSettings.Issuer,
        ValidAudience = jwtSettings.Audience,

        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(jwtSettings.SecretKey)
        ),

        ClockSkew = TimeSpan.FromSeconds(30)
    };
});

// Password hashing and application services
builder.Services.AddScoped<IPasswordHasher<CmsUser>, PasswordHasher<CmsUser>>();
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<CmsAuthService>();
builder.Services.AddScoped<AuditLogService>();

// Public form protection: captcha + per-IP rate limits
builder.Services.AddSingleton<CaptchaService>();
builder.Services.AddSingleton<AnalyticsService>();

var formsPerMinute = builder.Configuration.GetValue<int>("RateLimiting:FormSubmissionsPerMinute", 5);
var captchasPerMinute = builder.Configuration.GetValue<int>("RateLimiting:CaptchasPerMinute", 30);

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync(
            "{\"message\":\"Too many requests from your network. Please wait a minute and try again.\"}",
            cancellationToken);
    };

    options.AddPolicy("public-forms", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = formsPerMinute,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    // Page views from one network (allows busy offices behind one IP).
    options.AddPolicy("analytics", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = builder.Configuration.GetValue<int>("RateLimiting:AnalyticsEventsPerMinute", 300),
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    // Analytics login: slows down password guessing.
    options.AddPolicy("analytics-login", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = builder.Configuration.GetValue<int>("RateLimiting:AnalyticsLoginsPerMinute", 5),
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    options.AddPolicy("captcha", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = captchasPerMinute,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

// OpenAPI
builder.Services.AddOpenApi();

builder.Host.UseWindowsService();
var app = builder.Build();

// Enable CORS - Angular development server
app.UseCors("NABCONSCors");

// Ensure MongoDB indexes are created before application starts.
using (var scope = app.Services.CreateScope())
{
    var mongoDb = scope.ServiceProvider
        .GetRequiredService<MongoDbContext>();

    await mongoDb.EnsureIndexesAsync();

    await scope.ServiceProvider
        .GetRequiredService<AnalyticsService>()
        .EnsureIndexesAsync();
}

app.MapOpenApi();

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    ContentTypeProvider = new Microsoft.AspNetCore.StaticFiles.FileExtensionContentTypeProvider
    {
        Mappings =
        {
            [".geojson"] = "application/geo+json"
        }
    }
});
var mediaPath = builder.Configuration["MediaSettings:UploadPath"];

if (!string.IsNullOrWhiteSpace(mediaPath))
{
    var mediaDirectory = Path.IsPathRooted(mediaPath)
        ? mediaPath
        : Path.Combine(app.Environment.ContentRootPath, mediaPath);

    Directory.CreateDirectory(mediaDirectory);

    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(
            mediaDirectory),
        RequestPath = "/uploads/media"
    });
}

app.UseRouting();
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.MapFallbackToFile("index.html");

app.Run();
