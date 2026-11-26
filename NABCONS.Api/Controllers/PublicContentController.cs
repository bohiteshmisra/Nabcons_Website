
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/public/content")]
[AllowAnonymous]
public class PublicContentController : ControllerBase
{
    private readonly IMongoCollection<CmsContent> _contents;

    public PublicContentController(MongoDbContext mongoDb)
    {
        _contents = mongoDb.GetCollection<CmsContent>("Contents");
    }

    // GET: /api/public/content/News
    [HttpGet("{contentType}")]
    public async Task<IActionResult> GetPublishedContent(
        string contentType)
    {
        var allowedTypes = new[]
        {
            "Page",
            "Project",
            "News",
            "Tender",
            "Career",
            "Client",
            "Testimonial"
        };

        if (!allowedTypes.Contains(
            contentType,
            StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest(new
            {
                message = "Invalid content type."
            });
        }

        var filter = Builders<CmsContent>.Filter.And(
    Builders<CmsContent>.Filter.Eq(
        x => x.ContentType, contentType),
    Builders<CmsContent>.Filter.Eq(
        x => x.Status, ContentStatus.Published),
    Builders<CmsContent>.Filter.Eq(
        x => x.IsDeleted, false),
    Builders<CmsContent>.Filter.Eq(
        x => x.IsActive, true)
);
        var contents = await _contents
            .Find(filter)
            .SortBy(x => x.DisplayOrder)
.ThenByDescending(x => x.PublishedAt)
            .Project(x => new
{
    id = x.Id,
    contentType = x.ContentType,
    title = x.Title,
    slug = x.Slug,
    summary = x.Summary,
    body = x.Body,
    featuredImage = x.FeaturedImage,
    displayOrder = x.DisplayOrder,
    isActive = x.IsActive,
    publishedAt = x.PublishedAt
})
            .ToListAsync();

        return Ok(new
        {
            totalRecords = contents.Count,
            records = contents
        });
    }

    // GET: /api/public/content/News/nabcons-cms-test-news
    [HttpGet("{contentType}/{slug}")]
    public async Task<IActionResult> GetPublishedContentBySlug(
        string contentType,
        string slug)
    {
        var allowedTypes = new[]
        {
            "Page",
            "Project",
            "News",
            "Tender",
            "Career"
        };

        if (!allowedTypes.Contains(
            contentType,
            StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest(new
            {
                message = "Invalid content type."
            });
        }

       
var content = await _contents
    .Find(x =>
        x.ContentType == contentType &&
        x.Slug == slug &&
        x.Status == ContentStatus.Published &&
        !x.IsDeleted &&
        x.IsActive)
    .Project(x => new
    {
        id = x.Id,
        contentType = x.ContentType,
        title = x.Title,
        slug = x.Slug,
        summary = x.Summary,
        body = x.Body,
        featuredImage = x.FeaturedImage,
        displayOrder = x.DisplayOrder,
        isActive = x.IsActive,
        publishedAt = x.PublishedAt
    })
    .FirstOrDefaultAsync();


        if (content == null)
        {
            return NotFound(new
            {
                message = "Published content not found."
            });
        }

        return Ok(content);
    }
}
