
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Bson;
using MongoDB.Driver;
using NABCONS.Api.Models;
using NABCONS.Api.Data;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize]
public class DashboardController : ControllerBase
{
    private readonly IMongoCollection<CmsContent> _contentCollection;
    private readonly IMongoCollection<CmsUser> _usersCollection;

    public DashboardController(MongoDbContext context)
    {
        _contentCollection =
    context.GetCollection<CmsContent>("Contents");

        _usersCollection =
            context.GetCollection<CmsUser>("Users");
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var activeFilter =
            Builders<CmsContent>.Filter.Eq(x => x.IsDeleted, false);

        var totalContent =
            await _contentCollection.CountDocumentsAsync(activeFilter);

        var pendingApproval =
            await _contentCollection.CountDocumentsAsync(
                Builders<CmsContent>.Filter.And(
                    activeFilter,
                    Builders<CmsContent>.Filter.Eq(
                        x => x.Status,
                        ContentStatus.PendingApproval)));

        var publishedContent =
            await _contentCollection.CountDocumentsAsync(
                Builders<CmsContent>.Filter.And(
                    activeFilter,
                    Builders<CmsContent>.Filter.Eq(
                        x => x.Status,
                        ContentStatus.Published)));

        var cmsUsers =
            await _usersCollection.CountDocumentsAsync(
                new BsonDocument());

        return Ok(new
        {
            totalContent,
            pendingApproval,
            publishedContent,
            cmsUsers
        });
    }
}
