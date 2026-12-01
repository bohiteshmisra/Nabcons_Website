
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.InternationalPublications;
using System.Security.Claims;

namespace NABCONS.Api.Controllers.InternationalPublications;

[ApiController]
[Route("api/international-publications")]
[Authorize(Policy = "ContentEditors")]
public class InternationalPublicationAdminController : ControllerBase
{
    private readonly IMongoCollection<InternationalPublication> _publications;
    private readonly IConfiguration _configuration;
    private readonly IWebHostEnvironment _environment;

    private const long MaxPdfSize = 50 * 1024 * 1024;

    public InternationalPublicationAdminController(
        MongoDbContext mongoDb,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        _publications =
            mongoDb.GetCollection<InternationalPublication>(
                "InternationalPublications");

        _configuration = configuration;
        _environment = environment;
    }

    [HttpGet]
    public async Task<IActionResult> GetPublications()
    {
        var publications = await _publications
            .Find(x => !x.IsDeleted)
            .SortBy(x => x.DisplayOrder)
            .ThenByDescending(x => x.PublicationDate)
            .ToListAsync();

        return Ok(new
        {
            totalRecords = publications.Count,
            records = publications
        });
    }

    [HttpPost("upload")]
    [RequestSizeLimit(55 * 1024 * 1024)]
    public async Task<IActionResult> UploadPublication(
        [FromForm] InternationalPublicationUploadRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Publication title is required." });

        if (request.PdfFile == null || request.PdfFile.Length == 0)
            return BadRequest(new { message = "Please select a PDF file." });

        if (request.PdfFile.Length > MaxPdfSize)
            return BadRequest(new { message = "PDF size must not exceed 50 MB." });

        var extension = Path.GetExtension(request.PdfFile.FileName);

        if (!string.Equals(extension, ".pdf", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Only PDF files are allowed." });

        await using var inputStream = request.PdfFile.OpenReadStream();

        var header = new byte[5];
        var bytesRead = await inputStream.ReadAsync(header, 0, header.Length);

        if (bytesRead < 5 ||
            header[0] != 0x25 ||
            header[1] != 0x50 ||
            header[2] != 0x44 ||
            header[3] != 0x46 ||
            header[4] != 0x2D)
        {
            return BadRequest(new
            {
                message = "The selected file is not a valid PDF."
            });
        }

        var configuredPath = _configuration["MediaSettings:UploadPath"];

        var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
            ? Path.Combine(
                _environment.ContentRootPath,
                "Data",
                "uploads",
                "media")
            : Path.IsPathRooted(configuredPath)
                ? configuredPath
                : Path.Combine(_environment.ContentRootPath, configuredPath);

        var publicationFolder = Path.Combine(
            uploadsFolder,
            "international-publications");

        Directory.CreateDirectory(publicationFolder);

        var fileName = $"{Guid.NewGuid():N}.pdf";
        var filePath = Path.Combine(publicationFolder, fileName);

        try
        {
            await using (var outputStream = new FileStream(
                filePath,
                FileMode.CreateNew,
                FileAccess.Write))
            {
                inputStream.Position = 0;
                await inputStream.CopyToAsync(outputStream);
            }

            var publication = new InternationalPublication
            {
                Title = request.Title.Trim(),
                Description = request.Description?.Trim() ?? string.Empty,
                PublicationDate = request.PublicationDate,
                Publisher = request.Publisher?.Trim() ?? string.Empty,
                PdfUrl = $"/uploads/media/international-publications/{fileName}",
                PdfFileName = Path.GetFileName(request.PdfFile.FileName),
                DisplayOrder = request.DisplayOrder,
                IsPublished = false,
                IsDeleted = false,
                CreatedBy = User.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? "Unknown",
                CreatedAt = DateTime.UtcNow
            };

            await _publications.InsertOneAsync(publication);

            return Ok(new
            {
                message = "International publication uploaded successfully.",
                record = publication
            });
        }
        catch
        {
            if (System.IO.File.Exists(filePath))
                System.IO.File.Delete(filePath);

            throw;
        }
    }

    [HttpPut("{publicationId}")]
    public async Task<IActionResult> UpdatePublication(
        string publicationId,
        [FromBody] InternationalPublicationUpdateRequest request)
    {
        var publication = await _publications
            .Find(x => x.Id == publicationId && !x.IsDeleted)
            .FirstOrDefaultAsync();

        if (publication == null)
            return NotFound(new { message = "Publication not found." });

        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Publication title is required." });

        var update = Builders<InternationalPublication>.Update
            .Set(x => x.Title, request.Title.Trim())
            .Set(x => x.Description, request.Description?.Trim() ?? string.Empty)
            .Set(x => x.PublicationDate, request.PublicationDate)
            .Set(x => x.Publisher, request.Publisher?.Trim() ?? string.Empty)
            .Set(x => x.DisplayOrder, request.DisplayOrder)
            .Set(x => x.UpdatedAt, DateTime.UtcNow);

        await _publications.UpdateOneAsync(
            x => x.Id == publicationId && !x.IsDeleted,
            update);

        return Ok(new
        {
            message = "International publication updated successfully."
        });
    }

    [HttpPatch("{publicationId}/publish")]
    public async Task<IActionResult> PublishPublication(
        string publicationId,
        [FromBody] InternationalPublicationPublishRequest request)
    {
        var update = Builders<InternationalPublication>.Update
            .Set(x => x.IsPublished, request.IsPublished)
            .Set(x => x.UpdatedAt, DateTime.UtcNow);

        var result = await _publications.UpdateOneAsync(
            x => x.Id == publicationId && !x.IsDeleted,
            update);

        if (result.MatchedCount == 0)
            return NotFound(new { message = "Publication not found." });

        return Ok(new
        {
            message = request.IsPublished
                ? "International publication published."
                : "International publication unpublished."
        });
    }

    [HttpDelete("{publicationId}")]
    public async Task<IActionResult> DeletePublication(string publicationId)
    {
        var publication = await _publications
            .Find(x => x.Id == publicationId && !x.IsDeleted)
            .FirstOrDefaultAsync();

        if (publication == null)
            return NotFound(new { message = "Publication not found." });

        const string urlPrefix =
            "/uploads/media/international-publications/";

        if (publication.PdfUrl.StartsWith(
            urlPrefix,
            StringComparison.OrdinalIgnoreCase))
        {
            var fileName = publication.PdfUrl.Substring(urlPrefix.Length);

            if (!string.IsNullOrWhiteSpace(fileName) &&
                fileName == Path.GetFileName(fileName))
            {
                var configuredPath = _configuration["MediaSettings:UploadPath"];

                var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
                    ? Path.Combine(
                        _environment.ContentRootPath,
                        "Data",
                        "uploads",
                        "media")
                    : Path.IsPathRooted(configuredPath)
                        ? configuredPath
                        : Path.Combine(_environment.ContentRootPath, configuredPath);

                var publicationFolder = Path.GetFullPath(
                    Path.Combine(uploadsFolder, "international-publications"));

                var filePath = Path.GetFullPath(
                    Path.Combine(publicationFolder, fileName));

                if (filePath.StartsWith(
                    publicationFolder + Path.DirectorySeparatorChar,
                    StringComparison.OrdinalIgnoreCase) &&
                    System.IO.File.Exists(filePath))
                {
                    System.IO.File.Delete(filePath);
                }
            }
        }

        await _publications.UpdateOneAsync(
            x => x.Id == publicationId,
            Builders<InternationalPublication>.Update
                .Set(x => x.IsDeleted, true)
                .Set(x => x.IsPublished, false)
                .Set(x => x.UpdatedAt, DateTime.UtcNow));

        return Ok(new
        {
            message = "International publication deleted successfully."
        });
    }
}

public class InternationalPublicationUploadRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime? PublicationDate { get; set; }
    public string? Publisher { get; set; }
    public int DisplayOrder { get; set; } = 1;
    public IFormFile? PdfFile { get; set; }
}

public class InternationalPublicationUpdateRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime? PublicationDate { get; set; }
    public string? Publisher { get; set; }
    public int DisplayOrder { get; set; } = 1;
}

public class InternationalPublicationPublishRequest
{
    public bool IsPublished { get; set; }
}
