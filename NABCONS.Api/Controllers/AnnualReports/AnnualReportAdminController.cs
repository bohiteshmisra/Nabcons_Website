
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.AnnualReports;
using System.Security.Claims;

namespace NABCONS.Api.Controllers.AnnualReports;

[ApiController]
[Route("api/annual-reports")]
[Authorize(Policy = "ContentEditors")]
public class AnnualReportAdminController : ControllerBase
{
    private readonly IMongoCollection<AnnualReport> _reports;
    private readonly IConfiguration _configuration;
    private readonly IWebHostEnvironment _environment;

    private const long MaxPdfSize = 50 * 1024 * 1024;

    public AnnualReportAdminController(
        MongoDbContext mongoDb,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        _reports = mongoDb.GetCollection<AnnualReport>("AnnualReports");
        _configuration = configuration;
        _environment = environment;
    }

    [HttpGet]
    public async Task<IActionResult> GetReports()
    {
        var reports = await _reports
            .Find(x => !x.IsDeleted)
            .SortBy(x => x.DisplayOrder)
            .ThenByDescending(x => x.ReportYear)
            .ToListAsync();

        return Ok(new
        {
            totalRecords = reports.Count,
            records = reports
        });
    }

    [HttpPost("upload")]
    [RequestSizeLimit(55 * 1024 * 1024)]
    public async Task<IActionResult> UploadReport(
        [FromForm] AnnualReportUploadRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Report title is required." });

        if (string.IsNullOrWhiteSpace(request.ReportYear))
            return BadRequest(new { message = "Report year is required." });

        if (request.PdfFile == null || request.PdfFile.Length == 0)
            return BadRequest(new { message = "Please select a PDF file." });

        if (request.PdfFile.Length > MaxPdfSize)
            return BadRequest(new { message = "PDF size must not exceed 50 MB." });

        var extension = Path.GetExtension(request.PdfFile.FileName);

        if (!string.Equals(extension, ".pdf", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Only PDF files are allowed." });

        // Verify the actual file signature, not just its extension.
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
            return BadRequest(new { message = "The selected file is not a valid PDF." });
        }

        var configuredPath = _configuration["MediaSettings:UploadPath"];

        var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
            ? Path.Combine(_environment.ContentRootPath, "Data", "uploads", "media")
            : Path.IsPathRooted(configuredPath)
                ? configuredPath
                : Path.Combine(_environment.ContentRootPath, configuredPath);

        var reportFolder = Path.Combine(uploadsFolder, "annual-reports");
        Directory.CreateDirectory(reportFolder);

        var fileName = $"{Guid.NewGuid():N}.pdf";
        var filePath = Path.Combine(reportFolder, fileName);

        try
        {
            await using (var outputStream = new FileStream(
                filePath, FileMode.CreateNew, FileAccess.Write))
            {
                inputStream.Position = 0;
                await inputStream.CopyToAsync(outputStream);
            }

            var report = new AnnualReport
            {
                Title = request.Title.Trim(),
                ReportYear = request.ReportYear.Trim(),
                PdfUrl = $"/uploads/media/annual-reports/{fileName}",
                PdfFileName = Path.GetFileName(request.PdfFile.FileName),
                DisplayOrder = request.DisplayOrder,
                IsPublished = false,
                IsDeleted = false,
                CreatedBy = User.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? "Unknown",
                CreatedAt = DateTime.UtcNow
            };

            await _reports.InsertOneAsync(report);

            return Ok(new
            {
                message = "Annual report uploaded successfully.",
                record = report
            });
        }
        catch
        {
            if (System.IO.File.Exists(filePath))
                System.IO.File.Delete(filePath);

            throw;
        }
    }

    [HttpPut("{reportId}")]
    public async Task<IActionResult> UpdateReport(
        string reportId,
        [FromBody] AnnualReportUpdateRequest request)
    {
        var report = await _reports
            .Find(x => x.Id == reportId && !x.IsDeleted)
            .FirstOrDefaultAsync();

        if (report == null)
            return NotFound(new { message = "Annual report not found." });

        if (string.IsNullOrWhiteSpace(request.Title) ||
            string.IsNullOrWhiteSpace(request.ReportYear))
        {
            return BadRequest(new
            {
                message = "Report title and year are required."
            });
        }

        var update = Builders<AnnualReport>.Update
            .Set(x => x.Title, request.Title.Trim())
            .Set(x => x.ReportYear, request.ReportYear.Trim())
            .Set(x => x.DisplayOrder, request.DisplayOrder)
            .Set(x => x.UpdatedAt, DateTime.UtcNow);

        await _reports.UpdateOneAsync(
            x => x.Id == reportId && !x.IsDeleted,
            update);

        return Ok(new { message = "Annual report updated successfully." });
    }

    [HttpPatch("{reportId}/publish")]
    public async Task<IActionResult> PublishReport(
        string reportId,
        [FromBody] AnnualReportPublishRequest request)
    {
        var update = Builders<AnnualReport>.Update
            .Set(x => x.IsPublished, request.IsPublished)
            .Set(x => x.UpdatedAt, DateTime.UtcNow);

        var result = await _reports.UpdateOneAsync(
            x => x.Id == reportId && !x.IsDeleted,
            update);

        if (result.MatchedCount == 0)
            return NotFound(new { message = "Annual report not found." });

        return Ok(new
        {
            message = request.IsPublished
                ? "Annual report published."
                : "Annual report unpublished."
        });
    }

    [HttpDelete("{reportId}")]
    public async Task<IActionResult> DeleteReport(string reportId)
    {
        var report = await _reports
            .Find(x => x.Id == reportId && !x.IsDeleted)
            .FirstOrDefaultAsync();

        if (report == null)
            return NotFound(new { message = "Annual report not found." });

        const string urlPrefix = "/uploads/media/annual-reports/";

        if (report.PdfUrl.StartsWith(
            urlPrefix, StringComparison.OrdinalIgnoreCase))
        {
            var fileName = report.PdfUrl.Substring(urlPrefix.Length);

            if (!string.IsNullOrWhiteSpace(fileName) &&
                fileName == Path.GetFileName(fileName))
            {
                var configuredPath = _configuration["MediaSettings:UploadPath"];

                var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
                    ? Path.Combine(_environment.ContentRootPath, "Data", "uploads", "media")
                    : Path.IsPathRooted(configuredPath)
                        ? configuredPath
                        : Path.Combine(_environment.ContentRootPath, configuredPath);

                var reportFolder = Path.GetFullPath(
                    Path.Combine(uploadsFolder, "annual-reports"));

                var filePath = Path.GetFullPath(
                    Path.Combine(reportFolder, fileName));

                if (filePath.StartsWith(
                    reportFolder + Path.DirectorySeparatorChar,
                    StringComparison.OrdinalIgnoreCase) &&
                    System.IO.File.Exists(filePath))
                {
                    System.IO.File.Delete(filePath);
                }
            }
        }

        await _reports.UpdateOneAsync(
            x => x.Id == reportId,
            Builders<AnnualReport>.Update
                .Set(x => x.IsDeleted, true)
                .Set(x => x.IsPublished, false)
                .Set(x => x.UpdatedAt, DateTime.UtcNow));

        return Ok(new { message = "Annual report deleted successfully." });
    }
}

public class AnnualReportUploadRequest
{
    public string Title { get; set; } = string.Empty;
    public string ReportYear { get; set; } = string.Empty;
    public int DisplayOrder { get; set; } = 1;
    public IFormFile? PdfFile { get; set; }
}

public class AnnualReportUpdateRequest
{
    public string Title { get; set; } = string.Empty;
    public string ReportYear { get; set; } = string.Empty;
    public int DisplayOrder { get; set; } = 1;
}

public class AnnualReportPublishRequest
{
    public bool IsPublished { get; set; }
}
