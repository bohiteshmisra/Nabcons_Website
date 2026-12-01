
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/setup")]
public class SuperAdminSetupController : ControllerBase
{
    private readonly IMongoCollection<CmsUser> _users;
    private readonly IPasswordHasher<CmsUser> _passwordHasher;
    private readonly IConfiguration _configuration;

    public SuperAdminSetupController(
        MongoDbContext mongoDb,
        IPasswordHasher<CmsUser> passwordHasher,
        IConfiguration configuration)
    {
        _users = mongoDb.GetCollection<CmsUser>("Users");
        _passwordHasher = passwordHasher;
        _configuration = configuration;
    }

    [HttpPost("super-admin")]
    public async Task<IActionResult> CreateFirstSuperAdmin(
        [FromHeader(Name = "X-Setup-Key")] string? setupKey,
        [FromBody] SuperAdminSetupRequest request)
    {
        // Setup is allowed only from this computer.
        var remoteIp = HttpContext.Connection.RemoteIpAddress;

        if (remoteIp == null || !IPAddress.IsLoopback(remoteIp))
            return NotFound();

        var configuredKey = _configuration["Setup:Key"];

        if (string.IsNullOrWhiteSpace(configuredKey))
            return NotFound();

        if (string.IsNullOrWhiteSpace(setupKey))
            return Unauthorized();

        var suppliedBytes = Encoding.UTF8.GetBytes(setupKey);
        var expectedBytes = Encoding.UTF8.GetBytes(configuredKey);

        if (suppliedBytes.Length != expectedBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(
                suppliedBytes, expectedBytes))
        {
            return Unauthorized();
        }

        var existingAdmin = await _users
            .Find(x => x.Role == CmsRoles.SuperAdmin)
            .FirstOrDefaultAsync();

        if (existingAdmin != null)
        {
            return Conflict(new
            {
                message = "Initial administrator setup is already complete."
            });
        }

        var email = request.Email.Trim().ToLowerInvariant();

        var existingEmail = await _users
            .Find(x => x.Email == email)
            .FirstOrDefaultAsync();

        if (existingEmail != null)
        {
            return Conflict(new
            {
                message = "This email address is already registered."
            });
        }

        if (request.Password.Length < 12 ||
            !request.Password.Any(char.IsUpper) ||
            !request.Password.Any(char.IsLower) ||
            !request.Password.Any(char.IsDigit) ||
            !request.Password.Any(c => !char.IsLetterOrDigit(c)))
        {
            return BadRequest(new
            {
                message = "Password must contain at least 12 characters, including uppercase, lowercase, number and special character."
            });
        }

        var user = new CmsUser
        {
            FullName = request.FullName.Trim(),
            Email = email,
            Role = CmsRoles.SuperAdmin,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        user.PasswordHash = _passwordHasher.HashPassword(
            user, request.Password
        );

        await _users.InsertOneAsync(user);

        return Created("/api/setup/super-admin", new
        {
            message = "Initial Super Admin created successfully.",
            email = user.Email,
            role = user.Role
        });
    }
}
