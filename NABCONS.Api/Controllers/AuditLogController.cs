
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/audit-logs")]
[Authorize(Policy = "SuperAdminOnly")]
public class AuditLogController : ControllerBase
{
    private readonly IMongoCollection<AuditLog> _auditLogs;

    public AuditLogController(MongoDbContext mongoDb)
    {
        _auditLogs = mongoDb.GetCollection<AuditLog>("AuditLogs");
    }

    [HttpGet]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] string? userEmail,
        [FromQuery] string? action,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        if (page < 1 || pageSize < 1 || pageSize > 100)
        {
            return BadRequest(new
            {
                message = "Invalid pagination values. Page must be positive and pageSize must be between 1 and 100."
            });
        }

        if (fromDate.HasValue && toDate.HasValue &&
            fromDate.Value > toDate.Value)
        {
            return BadRequest(new
            {
                message = "From date cannot be later than To date."
            });
        }

        var filter = Builders<AuditLog>.Filter.Empty;

        if (!string.IsNullOrWhiteSpace(userEmail))
        {
            filter &= Builders<AuditLog>.Filter.Regex(
    x => x.UserEmail,
    new MongoDB.Bson.BsonRegularExpression(
        System.Text.RegularExpressions.Regex.Escape(userEmail.Trim()),
        "i"
    )
);
        }

        if (!string.IsNullOrWhiteSpace(action))
        {
            filter &= Builders<AuditLog>.Filter
                .Eq(x => x.Action, action.Trim());
        }

        if (fromDate.HasValue)
        {
            var start = DateTime.SpecifyKind(
                fromDate.Value, DateTimeKind.Utc);

            filter &= Builders<AuditLog>.Filter
                .Gte(x => x.Timestamp, start);
        }

        if (toDate.HasValue)
        {
            var end = DateTime.SpecifyKind(
                toDate.Value, DateTimeKind.Utc);

            filter &= Builders<AuditLog>.Filter
                .Lte(x => x.Timestamp, end);
        }

        var totalRecords = await _auditLogs
            .CountDocumentsAsync(filter);

        var records = await _auditLogs
            .Find(filter)
            .SortByDescending(x => x.Timestamp)
            .Skip((page - 1) * pageSize)
            .Limit(pageSize)
            .ToListAsync();

        return Ok(new
        {
            totalRecords,
            page,
            pageSize,
            totalPages = (int)Math.Ceiling(
                totalRecords / (double)pageSize),
            records
        });
    }
}
