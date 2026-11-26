
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.Gallery;
using System.Security.Claims;
using System.Text.RegularExpressions;

namespace NABCONS.Api.Controllers.Gallery;

[ApiController]
[Route("api/gallery/sections")]
[Authorize(Policy = "ContentEditors")]
public class GalleryAdminController : ControllerBase
{
    private readonly IMongoCollection<GallerySection> _sections;
private readonly IMongoCollection<GalleryImage> _images;
private readonly IConfiguration _configuration;
private readonly IWebHostEnvironment _environment;

   public GalleryAdminController(
    MongoDbContext mongoDb,
    IConfiguration configuration,
    IWebHostEnvironment environment)
{
    _sections = mongoDb.GetCollection<GallerySection>("GallerySections");
    _images = mongoDb.GetCollection<GalleryImage>("GalleryImages");
    _configuration = configuration;
    _environment = environment;
}

    [HttpGet]
    public async Task<IActionResult> GetSections()
    {
        var sections = await _sections.Find(_ => true)
            .SortBy(x => x.DisplayOrder)
            .ThenBy(x => x.Title)
            .ToListAsync();

        return Ok(new
        {
            totalRecords = sections.Count,
            records = sections
        });
    }

    [HttpPost]
    public async Task<IActionResult> CreateSection(
        [FromBody] GallerySectionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Section title is required." });

        var slug = CreateSlug(request.Title);

        var existing = await _sections
            .Find(x => x.Slug == slug)
            .FirstOrDefaultAsync();

        if (existing != null)
            return Conflict(new { message = "A section with this title already exists." });

        var section = new GallerySection
        {
            Title = request.Title.Trim(),
            Slug = slug,
            Description = request.Description?.Trim(),
            DisplayOrder = request.DisplayOrder,
            IsPublished = false,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "Unknown"
        };

        await _sections.InsertOneAsync(section);

        return Created(
            $"/api/gallery/sections/{section.Id}",
            new
            {
                message = "Gallery section created successfully.",
                section
            });
    }

    [HttpPut("{sectionId}")]
    public async Task<IActionResult> UpdateSection(
        string sectionId,
        [FromBody] GallerySectionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Section title is required." });

        var section = await _sections
            .Find(x => x.Id == sectionId)
            .FirstOrDefaultAsync();

        if (section == null)
            return NotFound(new { message = "Gallery section not found." });

        var slug = CreateSlug(request.Title);

        var duplicate = await _sections
            .Find(x => x.Slug == slug && x.Id != sectionId)
            .FirstOrDefaultAsync();

        if (duplicate != null)
            return Conflict(new { message = "Another section already uses this title." });

        var update = Builders<GallerySection>.Update
            .Set(x => x.Title, request.Title.Trim())
            .Set(x => x.Slug, slug)
            .Set(x => x.Description, request.Description?.Trim())
            .Set(x => x.DisplayOrder, request.DisplayOrder)
            .Set(x => x.UpdatedAt, DateTime.UtcNow);

        await _sections.UpdateOneAsync(
            x => x.Id == sectionId,
            update);

        return Ok(new { message = "Gallery section updated successfully." });
    }

    [HttpPatch("{sectionId}/publish")]
    public async Task<IActionResult> UpdatePublishStatus(
        string sectionId,
        [FromBody] GalleryPublishRequest request)
    {
        var result = await _sections.UpdateOneAsync(
            x => x.Id == sectionId,
            Builders<GallerySection>.Update
                .Set(x => x.IsPublished, request.IsPublished)
                .Set(x => x.UpdatedAt, DateTime.UtcNow));

        if (result.MatchedCount == 0)
            return NotFound(new { message = "Gallery section not found." });

        return Ok(new
        {
            message = request.IsPublished
                ? "Gallery section published successfully."
                : "Gallery section unpublished successfully.",
            isPublished = request.IsPublished
        });
    }


    [HttpDelete("{sectionId}")]
    public async Task<IActionResult> DeleteSection(string sectionId)
    {
        var section = await _sections
            .Find(x => x.Id == sectionId)
            .FirstOrDefaultAsync();

        if (section == null)
            return NotFound(new { message = "Gallery section not found." });

        var images = await _images
            .Find(x => x.SectionId == sectionId)
            .ToListAsync();

        var configuredPath = _configuration["MediaSettings:UploadPath"];

        var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
            ? Path.Combine(_environment.ContentRootPath, "Data", "uploads", "media")
            : Path.IsPathRooted(configuredPath)
                ? configuredPath
                : Path.Combine(_environment.ContentRootPath, configuredPath);

        var galleryFolder = Path.GetFullPath(
            Path.Combine(uploadsFolder, "gallery"));

        const string galleryUrlPrefix = "/uploads/media/gallery/";

        // Validate every image path before deleting anything.
        var filesToDelete = new List<string>();

        foreach (var image in images)
        {
            if (!image.ImageUrl.StartsWith(
                galleryUrlPrefix, StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(new
                {
                    message = "Invalid gallery image path. Section was not deleted."
                });
            }

            var fileName = image.ImageUrl.Substring(galleryUrlPrefix.Length);

            if (string.IsNullOrWhiteSpace(fileName) ||
                fileName != Path.GetFileName(fileName))
            {
                return BadRequest(new
                {
                    message = "Invalid image filename. Section was not deleted."
                });
            }

            var filePath = Path.GetFullPath(
                Path.Combine(galleryFolder, fileName));

            if (!filePath.StartsWith(
                galleryFolder + Path.DirectorySeparatorChar,
                StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(new
                {
                    message = "Invalid image path. Section was not deleted."
                });
            }

            filesToDelete.Add(filePath);
        }

        // Delete physical image files.
        foreach (var filePath in filesToDelete)
        {
            if (System.IO.File.Exists(filePath))
                System.IO.File.Delete(filePath);
        }

        // Delete associated MongoDB image records.
        await _images.DeleteManyAsync(x => x.SectionId == sectionId);

        // Delete the gallery section.
        await _sections.DeleteOneAsync(x => x.Id == sectionId);

        return Ok(new
        {
            message = "Gallery section and its images deleted successfully.",
            deletedImages = images.Count
        });
    }

    private static string CreateSlug(string title)
    {
        var slug = title.Trim().ToLowerInvariant();
        slug = Regex.Replace(slug, @"[^a-z0-9]+", "-");
        return slug.Trim('-');
    }
}

public class GallerySectionRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DisplayOrder { get; set; }
}

public class GalleryPublishRequest
{
    public bool IsPublished { get; set; }
}
