
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/media")]
[Authorize(Policy = "ContentEditors")]
public class MediaController : ControllerBase
{
    private readonly IConfiguration _configuration;
private readonly IWebHostEnvironment _environment;

    private const long MaxFileSize = 5 * 1024 * 1024;

   public MediaController(
    IWebHostEnvironment environment,
    IConfiguration configuration)
{
    _environment = environment;
    _configuration = configuration;
}

    [HttpPost("upload")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> UploadImage(
        [FromForm] IFormFile file)
    {
        if (file == null || file.Length == 0)
        {
            return BadRequest(new
            {
                message = "Please select an image."
            });
        }

        if (file.Length > MaxFileSize)
        {
            return BadRequest(new
            {
                message = "Image size cannot exceed 5 MB."
            });
        }

        var extension = Path.GetExtension(file.FileName)
            .ToLowerInvariant();

        var allowedExtensions = new[]
        {
            ".jpg",
            ".jpeg",
            ".png",
            ".webp"
        };

        if (!allowedExtensions.Contains(extension))
        {
            return BadRequest(new
            {
                message = "Only JPG, JPEG, PNG and WebP images are allowed."
            });
        }

        // Verify the actual image file signature.
        await using var inputStream = file.OpenReadStream();

        var header = new byte[12];
        var bytesRead = await inputStream.ReadAsync(header, 0, header.Length);

        var isJpeg =
            bytesRead >= 3 &&
            header[0] == 0xFF &&
            header[1] == 0xD8 &&
            header[2] == 0xFF;

        var isPng =
            bytesRead >= 8 &&
            header[0] == 0x89 &&
            header[1] == 0x50 &&
            header[2] == 0x4E &&
            header[3] == 0x47 &&
            header[4] == 0x0D &&
            header[5] == 0x0A &&
            header[6] == 0x1A &&
            header[7] == 0x0A;

        var isWebP =
            bytesRead >= 12 &&
            header[0] == 0x52 &&
            header[1] == 0x49 &&
            header[2] == 0x46 &&
            header[3] == 0x46 &&
            header[8] == 0x57 &&
            header[9] == 0x45 &&
            header[10] == 0x42 &&
            header[11] == 0x50;

        var validImage =
            (extension == ".jpg" || extension == ".jpeg") && isJpeg ||
            extension == ".png" && isPng ||
            extension == ".webp" && isWebP;

        if (!validImage)
        {
            return BadRequest(new
            {
                message = "The selected file is not a valid image."
            });
        }

        var configuredPath = _configuration["MediaSettings:UploadPath"];

var uploadsFolder = string.IsNullOrWhiteSpace(configuredPath)
    ? Path.Combine(_environment.ContentRootPath, "Data", "uploads", "media")
    : Path.IsPathRooted(configuredPath)
        ? configuredPath
        : Path.Combine(_environment.ContentRootPath, configuredPath);

        Directory.CreateDirectory(uploadsFolder);

        // Generate a unique filename.
        var fileName = $"{Guid.NewGuid():N}{extension}";

        var filePath = Path.Combine(uploadsFolder, fileName);

        // CreateNew prevents accidental overwriting.
        await using (var outputStream = new FileStream(
            filePath,
            FileMode.CreateNew,
            FileAccess.Write))
        {
            inputStream.Position = 0;
            await inputStream.CopyToAsync(outputStream);
        }

        var imageUrl = $"/uploads/media/{fileName}";

        return Ok(new
        {
            message = "Image uploaded successfully.",
            imageUrl,
            fileName
        });
    }
}
