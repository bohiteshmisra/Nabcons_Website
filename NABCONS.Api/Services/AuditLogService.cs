
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;
using System.Security.Claims;

namespace NABCONS.Api.Services;

public class AuditLogService
{
    private readonly IMongoCollection<AuditLog> _auditLogs;

    public AuditLogService(MongoDbContext mongoDb)
    {
        _auditLogs = mongoDb.GetCollection<AuditLog>("AuditLogs");
    }

    public async Task LogAsync(
        ClaimsPrincipal user,
        string action,
        string entityType,
        string? entityId,
        string description)
    {
        var log = new AuditLog
        {
            UserId = user.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "System",
            UserName = user.Identity?.Name ?? "System",
            UserEmail = user.FindFirst(ClaimTypes.Email)?.Value ?? string.Empty,
            UserRole = user.FindFirst(ClaimTypes.Role)?.Value ?? "System",
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Description = description,
            Timestamp = DateTime.UtcNow
        };

        await _auditLogs.InsertOneAsync(log);
    }
}
