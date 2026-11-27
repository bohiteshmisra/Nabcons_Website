using System.IO.Compression;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using MongoDB.Bson;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;
using NABCONS.Api.Services;

namespace NABCONS.Api.Controllers;

/// <summary>
/// "Partner with us" submissions.
/// POST is public; listing and downloading profiles is Super Admin only.
/// Company profiles are stored outside the public media folder, so they
/// can only be downloaded through the authorised endpoint below.
/// </summary>
[ApiController]
public class PartnerEnquiriesController : ControllerBase
{
    private const long MaxFileSize = 10 * 1024 * 1024; // 10 MB

    private static readonly Regex GstnPattern = new(
        "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$",
        RegexOptions.Compiled);

    private static readonly Dictionary<string, string> AllowedTypes = new()
    {
        [".pdf"] = "application/pdf",
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".ppt"] = "application/vnd.ms-powerpoint",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    };

    private readonly IMongoCollection<PartnerEnquiry> _enquiries;
    private readonly string _uploadDirectory;
    private readonly CaptchaService _captcha;

    public PartnerEnquiriesController(
        MongoDbContext mongoDb,
        IConfiguration configuration,
        IWebHostEnvironment environment,
        CaptchaService captcha)
    {
        _captcha = captcha;
        _enquiries = mongoDb.GetCollection<PartnerEnquiry>("PartnerEnquiries");

        var configuredPath =
            configuration["PartnerSettings:UploadPath"] ?? "../Data/partner-profiles";

        _uploadDirectory = Path.IsPathRooted(configuredPath)
            ? configuredPath
            : Path.GetFullPath(Path.Combine(environment.ContentRootPath, configuredPath));
    }

    // =====================================================
    // PUBLIC: submit a partner enquiry (multipart/form-data)
    // =====================================================
    [AllowAnonymous]
    [HttpPost("api/public/partner-enquiries")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 12 * 1024 * 1024)]
    [EnableRateLimiting("public-forms")]
    public async Task<IActionResult> Submit([FromForm] PartnerEnquiryRequest request)
    {
        // Captcha first, before the uploaded file is processed or stored.
        var rejection = PublicFormGuard.Check(request, _captcha);
        if (rejection != null)
            return rejection;

        var country = request.Country.Trim();
        var gstn = request.Gstn?.Trim().ToUpperInvariant();
        var isIndia = string.Equals(country, "India", StringComparison.OrdinalIgnoreCase);

        if (string.IsNullOrEmpty(gstn))
        {
            if (isIndia)
                return BadRequest(new { message = "GSTN is required for partners based in India." });

            gstn = null;
        }
        else if (!GstnPattern.IsMatch(gstn))
        {
            return BadRequest(new { message = "Please enter a valid 15-character GSTN (e.g. 07AAACN1234A1Z5)." });
        }

        var file = request.CompanyProfile;

        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Please upload your company profile." });

        if (file.Length > MaxFileSize)
            return BadRequest(new { message = "Company profile cannot exceed 10 MB." });

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

        if (!AllowedTypes.TryGetValue(extension, out var contentType))
            return BadRequest(new { message = "Company profile must be a PDF, Word (.doc/.docx) or PowerPoint (.ppt/.pptx) file." });

        await using var buffer = new MemoryStream();
        await file.CopyToAsync(buffer);

        if (!HasValidSignature(buffer, extension))
            return BadRequest(new { message = "The uploaded file does not look like a valid PDF, Word or PowerPoint document." });

        Directory.CreateDirectory(_uploadDirectory);

        var storedFileName = $"{Guid.NewGuid():N}{extension}";
        var storedPath = Path.Combine(_uploadDirectory, storedFileName);

        buffer.Position = 0;
        await using (var output = new FileStream(storedPath, FileMode.CreateNew, FileAccess.Write))
        {
            await buffer.CopyToAsync(output);
        }

        var enquiry = new PartnerEnquiry
        {
            Title = request.Title.Trim(),
            Name = request.Name.Trim(),
            CompanyName = request.CompanyName?.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Address = request.Address?.Trim(),
            Country = country,
            State = request.State.Trim(),
            IsdCode = request.IsdCode?.Trim(),
            StdCode = request.StdCode?.Trim(),
            MobileNumber = request.MobileNumber.Trim(),
            Message = request.Message.Trim(),
            SubscribeNewsletter = request.SubscribeNewsletter,
            Gstn = gstn,
            CompanyProfile = new PartnerProfileFile
            {
                OriginalFileName = Path.GetFileName(file.FileName),
                StoredFileName = storedFileName,
                ContentType = contentType,
                SizeBytes = file.Length
            },
            Status = "New",
            SubmittedAt = DateTime.UtcNow
        };

        try
        {
            await _enquiries.InsertOneAsync(enquiry);
        }
        catch
        {
            // Don't leave orphaned files if the database write fails.
            System.IO.File.Delete(storedPath);
            throw;
        }

        return Ok(new
        {
            success = true,
            message = "Thank you for your interest in partnering with NABCONS. Our team will review your profile and get in touch.",
            enquiryId = enquiry.Id
        });
    }

    // =====================================================
    // ADMIN: list partner enquiries
    // =====================================================
    [Authorize(Policy = "SuperAdminOnly")]
    [HttpGet("api/partner-enquiries")]
    public async Task<IActionResult> List()
    {
        var items = await _enquiries
            .Find(FilterDefinition<PartnerEnquiry>.Empty)
            .SortByDescending(x => x.SubmittedAt)
            .Limit(500)
            .ToListAsync();

        return Ok(items);
    }

    // =====================================================
    // ADMIN: download a partner's company profile
    // =====================================================
    [Authorize(Policy = "SuperAdminOnly")]
    [HttpGet("api/partner-enquiries/{id}/company-profile")]
    public async Task<IActionResult> DownloadProfile(string id)
    {
        if (!ObjectId.TryParse(id, out _))
            return NotFound();

        var enquiry = await _enquiries.Find(x => x.Id == id).FirstOrDefaultAsync();

        if (enquiry == null || string.IsNullOrEmpty(enquiry.CompanyProfile.StoredFileName))
            return NotFound();

        // Stored names are generated by us; GetFileName guards against path tricks.
        var path = Path.Combine(_uploadDirectory, Path.GetFileName(enquiry.CompanyProfile.StoredFileName));

        if (!System.IO.File.Exists(path))
            return NotFound();

        return PhysicalFile(
            path,
            enquiry.CompanyProfile.ContentType,
            enquiry.CompanyProfile.OriginalFileName);
    }

    /// <summary>
    /// Checks the file's real content, not just its extension.
    /// </summary>
    private static bool HasValidSignature(MemoryStream buffer, string extension)
    {
        var bytes = buffer.GetBuffer();
        var length = buffer.Length;

        bool StartsWith(params byte[] signature) =>
            length >= signature.Length &&
            signature.Select((b, i) => bytes[i] == b).All(match => match);

        switch (extension)
        {
            case ".pdf":
                return StartsWith(0x25, 0x50, 0x44, 0x46); // %PDF

            case ".doc":
            case ".ppt":
                // Legacy Office (OLE compound document)
                return StartsWith(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1);

            case ".docx":
            case ".pptx":
                if (!StartsWith(0x50, 0x4B, 0x03, 0x04)) // ZIP
                    return false;

                var requiredEntry = extension == ".docx"
                    ? "word/document.xml"
                    : "ppt/presentation.xml";

                try
                {
                    buffer.Position = 0;
                    using var zip = new ZipArchive(buffer, ZipArchiveMode.Read, leaveOpen: true);
                    return zip.GetEntry(requiredEntry) != null;
                }
                catch (InvalidDataException)
                {
                    return false;
                }

            default:
                return false;
        }
    }
}
