
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/public/projects")]
[AllowAnonymous]
public class PublicProjectsController : ControllerBase
{
    private readonly IMongoCollection<CmsContent> _contents;

    public PublicProjectsController(MongoDbContext mongoDb)
    {
        _contents = mongoDb.GetCollection<CmsContent>("Contents");
    }

    // GET: /api/public/projects/state-counts
    [HttpGet("state-counts")]
    public async Task<IActionResult> GetStateWiseProjectCounts()
    {
        var filter = Builders<CmsContent>.Filter.And(
            Builders<CmsContent>.Filter.Eq(
                x => x.ContentType, "Project"),
            Builders<CmsContent>.Filter.Eq(
                x => x.Status, ContentStatus.Published),
            Builders<CmsContent>.Filter.Eq(
                x => x.IsDeleted, false),
            Builders<CmsContent>.Filter.Ne(
                x => x.State, null),
            Builders<CmsContent>.Filter.Ne(
                x => x.State, "")
        );

        var results = await _contents
            .Aggregate()
            .Match(filter)
            .Group(
                x => x.State,
                group => new
                {
                    State = group.Key,
                    ProjectCount = group.Count()
                })
            .SortByDescending(x => x.ProjectCount)
            .ToListAsync();

        return Ok(new
        {
            totalStates = results.Count,
            totalProjects = results.Sum(x => x.ProjectCount),
            records = results
        });
    }
}
