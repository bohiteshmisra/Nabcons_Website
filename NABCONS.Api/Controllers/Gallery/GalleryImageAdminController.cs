
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.Gallery;
using System.Security.Claims;

namespace NABCONS.Api.Controllers.Gallery;

[ApiController]
[Route("api/gallery/sections/{sectionId}/images")]
[Authorize(Policy = "ContentEditors")]
public class GalleryImageAdminController : ControllerBase
{
    private readonly IMongoCollection<GallerySection> _sections;
    private readonly IMongoCollection<GalleryImage> _images;
    private readonly IConfiguration _configuration;
    private readonly IWebHostEnvironment _environment;

    private const long MaxFileSize = 5 * 1024 * 1024;
    private const int MaxFilesPerUpload = 20;

    public GalleryImageAdminController(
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
    public async Task<IActionResult> GetImages(string sectionId)
    {
        var section = await _sections
            .Find(x => x.Id == sectionId)
            .FirstOrDefaultAsync();

        if (section == null)
            return NotFound(new { message = "Gallery section not found." });

        var images = await _images
            .Find(x => x.SectionId == sectionId)
            .SortBy(x => x.DisplayOrder)
            .ToListAsync();

        return Ok(new
        {
            totalRecords = images.Count,
            records = images
        });
    }

    [HttpPost("upload")]
    [RequestSizeLimit(110 * 1024 * 1024)]
    public async Task<IActionResult> UploadImages(
        string sectionId,
        [FromForm] List<IFormFile> files)
    {
        var section = await _sections
            .Find(x => x.Id == sectionId)
            .FirstOrDefaultAsync();

        if (section == null)
            return NotFound(new { message = "Gallery section not found." });

        if (files == null || files.Count == 0)
            return BadRequest(new { message = "Please select images." });

        if (files.Count > MaxFilesPerUpload)
            return BadRequest(new { message = "You can upload a maximum of 20 images at a time." });

        var configuredPath = _configuration["MediaSettings:UploadPath"];

        var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
            ? Path.Combine(_environment.ContentRootPath, "Data", "uploads", "media")
            : Path.IsPathRooted(configuredPath)
                ? configuredPath
                : Path.Combine(_environment.ContentRootPath, configuredPath);

        var galleryFolder = Path.Combine(uploadsFolder, "gallery");
        Directory.CreateDirectory(galleryFolder);

        var existingCount = await _images.CountDocumentsAsync(
            x => x.SectionId == sectionId);

        var uploadedImages = new List<GalleryImage>();
        var savedFiles = new List<string>();

        try
        {
            foreach (var file in files)
            {
                if (file.Length == 0 || file.Length > MaxFileSize)
                    return BadRequest(new
                    {
                        message = $"Each image must be between 1 byte and 5 MB: {file.FileName}"
                    });

                var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

                if (!new[] { ".jpg", ".jpeg", ".png", ".webp" }.Contains(extension))
                    return BadRequest(new
                    {
                        message = $"Unsupported image format: {file.FileName}"
                    });

                await using var inputStream = file.OpenReadStream();

                var header = new byte[12];
                var bytesRead = await inputStream.ReadAsync(header, 0, header.Length);

                var isJpeg = bytesRead >= 3 &&
                    header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;

                var isPng = bytesRead >= 8 &&
                    header[0] == 0x89 && header[1] == 0x50 &&
                    header[2] == 0x4E && header[3] == 0x47 &&
                    header[4] == 0x0D && header[5] == 0x0A &&
                    header[6] == 0x1A && header[7] == 0x0A;

                var isWebP = bytesRead >= 12 &&
                    header[0] == 0x52 && header[1] == 0x49 &&
                    header[2] == 0x46 && header[3] == 0x46 &&
                    header[8] == 0x57 && header[9] == 0x45 &&
                    header[10] == 0x42 && header[11] == 0x50;

                var validImage =
                    ((extension == ".jpg" || extension == ".jpeg") && isJpeg) ||
                    (extension == ".png" && isPng) ||
                    (extension == ".webp" && isWebP);

                if (!validImage)
                    return BadRequest(new
                    {
                        message = $"Invalid image file: {file.FileName}"
                    });

                var fileName = $"{Guid.NewGuid():N}{extension}";
                var filePath = Path.Combine(galleryFolder, fileName);

                await using (var outputStream = new FileStream(
                    filePath, FileMode.CreateNew, FileAccess.Write))
                {
                    inputStream.Position = 0;
                    await inputStream.CopyToAsync(outputStream);
                }

                savedFiles.Add(filePath);

                uploadedImages.Add(new GalleryImage
                {
                    SectionId = sectionId,
                    ImageUrl = $"/uploads/media/gallery/{fileName}",
                    Caption = null,
                    AltText = null,
                    DisplayOrder = (int)existingCount + uploadedImages.Count + 1,
                    UploadedAt = DateTime.UtcNow,
                    UploadedBy = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "Unknown"
                });
            }

            await _images.InsertManyAsync(uploadedImages);

            return Ok(new
            {
                message = "Images uploaded successfully.",
                totalUploaded = uploadedImages.Count,
                records = uploadedImages
            });
        }
        catch
        {
            foreach (var filePath in savedFiles)
            {
                if (System.IO.File.Exists(filePath))
                    System.IO.File.Delete(filePath);
            }

            throw;
        }
    }

    [HttpPut("{imageId}")]
    public async Task<IActionResult> UpdateImage(
        string sectionId,
        string imageId,
        [FromBody] GalleryImageUpdateRequest request)
    {
        var image = await _images
            .Find(x => x.Id == imageId && x.SectionId == sectionId)
            .FirstOrDefaultAsync();

        if (image == null)
            return NotFound(new { message = "Gallery image not found." });

        var update = Builders<GalleryImage>.Update
            .Set(x => x.Caption, request.Caption?.Trim())
            .Set(x => x.AltText, request.AltText?.Trim())
            .Set(x => x.DisplayOrder, request.DisplayOrder);

        await _images.UpdateOneAsync(
            x => x.Id == imageId && x.SectionId == sectionId,
            update);

        return Ok(new
        {
            message = "Gallery image updated successfully."
        });
    }

    [HttpDelete("{imageId}")]
    public async Task<IActionResult> DeleteImage(
        string sectionId,
        string imageId)
    {
        var image = await _images
            .Find(x => x.Id == imageId && x.SectionId == sectionId)
            .FirstOrDefaultAsync();

        if (image == null)
            return NotFound(new { message = "Gallery image not found." });

        var configuredPath = _configuration["MediaSettings:UploadPath"];

        var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
            ? Path.Combine(_environment.ContentRootPath, "Data", "uploads", "media")
            : Path.IsPathRooted(configuredPath)
                ? configuredPath
                : Path.Combine(_environment.ContentRootPath, configuredPath);

        // Only allow deletion of files inside the gallery folder.
        const string galleryUrlPrefix = "/uploads/media/gallery/";

        if (!image.ImageUrl.StartsWith(
            galleryUrlPrefix, StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new
            {
                message = "Invalid gallery image path."
            });
        }

        var fileName = image.ImageUrl.Substring(galleryUrlPrefix.Length);

        if (string.IsNullOrWhiteSpace(fileName) ||
            fileName != Path.GetFileName(fileName))
        {
            return BadRequest(new
            {
                message = "Invalid image filename."
            });
        }

        var galleryFolder = Path.GetFullPath(
            Path.Combine(uploadsFolder, "gallery"));

        var filePath = Path.GetFullPath(
            Path.Combine(galleryFolder, fileName));

        if (!filePath.StartsWith(
            galleryFolder + Path.DirectorySeparatorChar,
            StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new
            {
                message = "Invalid image path."
            });
        }

        // Delete the physical file first.
        if (System.IO.File.Exists(filePath))
            System.IO.File.Delete(filePath);

        // Delete the MongoDB record.
        await _images.DeleteOneAsync(
            x => x.Id == imageId && x.SectionId == sectionId);

        return Ok(new
        {
            message = "Gallery image deleted successfully."
        });
    }
}

public class GalleryImageUpdateRequest
{
    public string? Caption { get; set; }
    public string? AltText { get; set; }
    public int DisplayOrder { get; set; }
}

