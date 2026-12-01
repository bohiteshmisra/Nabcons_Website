
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;
using NABCONS.Api.Services;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/cms-users")]
[Authorize(Policy = "SuperAdminOnly")]
public class CmsUserController : ControllerBase
{
    private readonly IMongoCollection<CmsUser> _users;
    private readonly IPasswordHasher<CmsUser> _passwordHasher;
    private readonly AuditLogService _auditLogService;

    public CmsUserController(
    MongoDbContext mongoDb,
    IPasswordHasher<CmsUser> passwordHasher,
    AuditLogService auditLogService)
{
    _users = mongoDb.GetCollection<CmsUser>("Users");
    _passwordHasher = passwordHasher;
    _auditLogService = auditLogService;
}

    [HttpPost]
    public async Task<IActionResult> CreateUser(
        [FromBody] CreateCmsUserRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        var existingUser = await _users
            .Find(x => x.Email == email)
            .FirstOrDefaultAsync();

        if (existingUser != null)
        {
            return Conflict(new
            {
                message = "This email address is already registered."
            });
        }

        if (!request.Password.Any(char.IsUpper) ||
            !request.Password.Any(char.IsLower) ||
            !request.Password.Any(char.IsDigit) ||
            !request.Password.Any(c => !char.IsLetterOrDigit(c)))
        {
            return BadRequest(new
            {
                message = "Password must contain uppercase, lowercase, number and special character."
            });
        }

        var user = new CmsUser
        {
            FullName = request.FullName.Trim(),
            Email = email,
            Role = request.Role,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        user.PasswordHash = _passwordHasher.HashPassword(
            user,
            request.Password
        );

        try
        {
            await _users.InsertOneAsync(user);
            await _auditLogService.LogAsync(
            User,
            "UserCreated",
            "CmsUser",
            user.Id,
            $"Created CMS user {user.Email} with role {user.Role}."
    );
        }
        catch (MongoWriteException ex)
            when (ex.WriteError?.Category == ServerErrorCategory.DuplicateKey)
        {
            return Conflict(new
            {
                message = "This email address is already registered."
            });
        }

        return Created(
            $"/api/cms-users/{user.Id}",
            new
            {
                user.Id,
                user.FullName,
                user.Email,
                user.Role,
                user.IsActive,
                user.CreatedAt
            }
        );
    }

    [HttpGet]
    public async Task<IActionResult> GetUsers()
    {
        var users = await _users
            .Find(Builders<CmsUser>.Filter.Empty)
            .Project(user => new
            {
                user.Id,
                user.FullName,
                user.Email,
                user.Role,
                user.IsActive,
                user.CreatedAt,
                user.UpdatedAt
            })
            .ToListAsync();

        return Ok(users);
    }
    
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateUser(
        string id,
        [FromBody] UpdateCmsUserRequest request)
    {
        if (!MongoDB.Bson.ObjectId.TryParse(id, out _))
        {
            return BadRequest(new
            {
                message = "Invalid user ID."
            });
        }

        var user = await _users
            .Find(x => x.Id == id)
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return NotFound(new
            {
                message = "User not found."
            });
        }

        var currentUserId = User.FindFirst(
            System.Security.Claims.ClaimTypes.NameIdentifier
        )?.Value;

        // Prevent changing your own role.
        if (user.Id == currentUserId &&
            user.Role != request.Role)
        {
            return BadRequest(new
            {
                message = "You cannot change your own role."
            });
        }

        // Prevent modifying another SuperAdmin's role.
        if (user.Role == CmsRoles.SuperAdmin &&
            user.Role != request.Role)
        {
            return BadRequest(new
            {
                message = "Another SuperAdmin's role cannot be changed here."
            });
        }

        user.FullName = request.FullName.Trim();
        user.Role = request.Role;
        user.UpdatedAt = DateTime.UtcNow;

        await _users.ReplaceOneAsync(
            x => x.Id == id,
            user
        );
        await _auditLogService.LogAsync(
        User,
        "UserUpdated",
        "CmsUser",
        user.Id,
        $"Updated CMS user {user.Email}. Assigned role: {user.Role}."
        );

        return Ok(new
        {
            message = "User updated successfully.",
            user.Id,
            user.FullName,
            user.Email,
            user.Role,
            user.IsActive,
            user.UpdatedAt
        });
    }

    [HttpPatch("{id}/status")]
    public async Task<IActionResult> UpdateUserStatus(
        string id,
        [FromBody] bool isActive)
    {
        if (!MongoDB.Bson.ObjectId.TryParse(id, out _))
        {
            return BadRequest(new
            {
                message = "Invalid user ID."
            });
        }

        var user = await _users
            .Find(x => x.Id == id)
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return NotFound(new
            {
                message = "User not found."
            });
        }

        var currentUserId = User.FindFirst(
            System.Security.Claims.ClaimTypes.NameIdentifier
        )?.Value;

        if (user.Id == currentUserId && !isActive)
        {
            return BadRequest(new
            {
                message = "You cannot deactivate your own account."
            });
        }

        if (user.Role == CmsRoles.SuperAdmin && !isActive)
        {
            return BadRequest(new
            {
                message = "A SuperAdmin account cannot be deactivated through this API."
            });
        }

        user.IsActive = isActive;
        user.UpdatedAt = DateTime.UtcNow;

        await _users.ReplaceOneAsync(
            x => x.Id == id,
            user
        );
        await _auditLogService.LogAsync(
        User,
        isActive ? "UserActivated" : "UserDeactivated",
        "CmsUser",
        user.Id,
        $"CMS user {user.Email} was {(isActive ? "activated" : "deactivated")}."
        );

        return Ok(new
        {
            message = isActive
                ? "User activated successfully."
                : "User deactivated successfully.",
            user.Id,
            user.FullName,
            user.Email,
            user.Role,
            user.IsActive,
            user.UpdatedAt
        });
    }

}
