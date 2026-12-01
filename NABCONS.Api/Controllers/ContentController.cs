
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;
using NABCONS.Api.Services;
using System.Security.Claims;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/content")]
public class ContentController : ControllerBase
{
    private readonly IMongoCollection<CmsContent> _contents;
    private readonly IMongoCollection<ContentRevision> _revisions;
    private readonly AuditLogService _auditLogService;

    public ContentController(
        MongoDbContext mongoDb,
        AuditLogService auditLogService)
    {
        _contents = mongoDb.GetCollection<CmsContent>("Contents");
        _revisions = mongoDb.GetCollection<ContentRevision>("ContentRevisions");
        _auditLogService = auditLogService;
    }

    [HttpPost]
[Authorize(Policy = "ContentEditors")]
public async Task<IActionResult> CreateContent(
        [FromBody] ContentRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Body))
        {
            return BadRequest(new
            {
                message = "Content body cannot be empty."
            });
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var userName = User.Identity?.Name ?? "Unknown";

        if (string.IsNullOrWhiteSpace(userId))
        {
            return Unauthorized();
        }

        var contentType = request.ContentType.Trim();
        var slug = request.Slug.Trim().ToLowerInvariant();

        var existingContent = await _contents
            .Find(x =>
                x.ContentType == contentType &&
                x.Slug == slug &&
                !x.IsDeleted)
            .FirstOrDefaultAsync();

        if (existingContent != null)
        {
            return Conflict(new
            {
                message = "This slug is already in use for this content type."
            });
        }

        var now = DateTime.UtcNow;

        var content = new CmsContent
        {
            ContentType = contentType,
            Title = request.Title.Trim(),
            Slug = slug,
            Summary = request.Summary.Trim(),
            Body = request.Body.Trim(),
            FeaturedImage = request.FeaturedImage,
            State = request.State?.Trim(),
            ReleaseDate = request.ReleaseDate,
            ExpiryDate = request.ExpiryDate,
            DocumentUrl = request.DocumentUrl,
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive,
            Status = ContentStatus.Draft,
            CreatedBy = userId,
            CreatedByName = userName,
            CreatedAt = now
        };

        await _contents.InsertOneAsync(content);

        var revision = new ContentRevision
        {
            ContentId = content.Id!,
            ContentType = content.ContentType,
            Title = content.Title,
            Slug = content.Slug,
            Summary = content.Summary,
            Body = content.Body,
            FeaturedImage = request.FeaturedImage,
            State = request.State?.Trim(),
            ReleaseDate = request.ReleaseDate,
            ExpiryDate = request.ExpiryDate,
            DocumentUrl = request.DocumentUrl,
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive,
            Status = ContentStatus.Draft,
            Version = 1,
            SubmittedBy = userId,
            SubmittedByName = userName,
            CreatedAt = now
        };

        await _revisions.InsertOneAsync(revision);

        await _auditLogService.LogAsync(
            User,
            "ContentCreated",
            "Content",
            content.Id,
            $"Created draft {content.ContentType}: {content.Title}"
        );

        return Created(
            $"/api/content/{content.Id}",
            new
            {
                message = "Content created successfully as Draft.",
                contentId = content.Id,
                revisionId = revision.Id,
                content.Status,
                revision.Version
            }
        );
    }
    
[HttpPost("{contentId}/submit")]
[Authorize(Policy = "ContentEditors")]
public async Task<IActionResult> SubmitForApproval(
    string contentId,
    [FromBody] SubmitContentRequest request)
{
    var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
    var userName = User.Identity?.Name ?? "Unknown";
    var userRole = User.FindFirstValue(ClaimTypes.Role);

    if (string.IsNullOrWhiteSpace(userId))
        return Unauthorized();

    var content = await _contents
        .Find(x => x.Id == contentId && !x.IsDeleted)
        .FirstOrDefaultAsync();

    if (content == null)
        return NotFound(new { message = "Content not found." });

    // Editors can submit only their own content.
    if (userRole != CmsRoles.SuperAdmin &&
        content.CreatedBy != userId)
    {
        return Forbid();
    }

    var revision = await _revisions
        .Find(x =>
            x.ContentId == contentId &&
            x.Status == ContentStatus.Draft)
        .SortByDescending(x => x.Version)
        .FirstOrDefaultAsync();

    if (revision == null)
    {
        return BadRequest(new
        {
            message = "No draft revision is available for submission."
        });
    }

    var now = DateTime.UtcNow;

    var revisionUpdate = Builders<ContentRevision>.Update
        .Set(x => x.Status, ContentStatus.PendingApproval)
        .Set(x => x.SubmittedBy, userId)
        .Set(x => x.SubmittedByName, userName)
        .Set(x => x.SubmittedAt, now)
        .Set(x => x.SubmissionComment, request.Comment?.Trim());

    var updateResult = await _revisions.UpdateOneAsync(
        x => x.Id == revision.Id &&
             x.Status == ContentStatus.Draft,
        revisionUpdate
    );

    if (updateResult.ModifiedCount == 0)
    {
        return Conflict(new
        {
            message = "This draft has already been submitted or changed."
        });
    }

    // Keep already-published content unchanged.
    if (content.Status != ContentStatus.Published)
    {
        var contentUpdate = Builders<CmsContent>.Update
            .Set(x => x.Status, ContentStatus.PendingApproval)
            .Set(x => x.SubmittedAt, now)
            .Set(x => x.UpdatedAt, now);

        await _contents.UpdateOneAsync(
            x => x.Id == contentId,
            contentUpdate
        );
    }

    await _auditLogService.LogAsync(
        User,
        "ContentSubmitted",
        "Content",
        contentId,
        $"Submitted {content.ContentType}: {content.Title} for approval."
    );

    return Ok(new
    {
        message = "Content submitted successfully for Publisher approval.",
        contentId,
        revisionId = revision.Id,
        status = ContentStatus.PendingApproval,
        version = revision.Version
    });
}
 [HttpGet]
[Authorize(Policy = "CmsUsers")]
public async Task<IActionResult> GetAllContent()
{
    var filter = Builders<CmsContent>.Filter.Eq(
        x => x.IsDeleted,
        false
    );

    var contents = await _contents
        .Find(filter)
        .SortByDescending(x => x.CreatedAt)
        .ToListAsync();

    var result = contents.Select(x => new
    {
        id = x.Id,
        contentType = x.ContentType,
        title = x.Title,
        slug = x.Slug,
        summary = x.Summary,
        state = x.State,
        status = x.Status.ToString(),
        createdByName = x.CreatedByName,
        createdAt = x.CreatedAt,
        updatedAt = x.UpdatedAt
    }).ToList();

    return Ok(new
    {
        totalRecords = result.Count,
        records = result
    });
}


[HttpGet("{contentId}")]
[Authorize(Policy = "ContentEditors")]
public async Task<IActionResult> GetContentById(string contentId)
{
    var content = await _contents
        .Find(x => x.Id == contentId && !x.IsDeleted)
        .FirstOrDefaultAsync();

    if (content == null)
    {
        return NotFound(new
        {
            message = "Content not found."
        });
    }

    return Ok(new
    {
        id = content.Id,
        contentType = content.ContentType,
        title = content.Title,
        slug = content.Slug,
        summary = content.Summary,
        body = content.Body,
        featuredImage = content.FeaturedImage,
        state = content.State,
        ReleaseDate = content.ReleaseDate,
        ExpiryDate = content.ExpiryDate,
        DocumentUrl = content.DocumentUrl,
        displayOrder = content.DisplayOrder,
        isActive = content.IsActive,
        status = content.Status
    });
}


[HttpGet("pending-approval")]
[Authorize(Policy = "ContentPublishers")]
public async Task<IActionResult> GetPendingApproval()
{
    var pendingRevisions = await _revisions
        .Find(x => x.Status == ContentStatus.PendingApproval)
        .SortBy(x => x.SubmittedAt)
        .ToListAsync();

    var contentIds = pendingRevisions
        .Select(x => x.ContentId)
        .Distinct()
        .ToList();

    var contents = await _contents
        .Find(x => contentIds.Contains(x.Id!) && !x.IsDeleted)
        .ToListAsync();

    var contentLookup = contents.ToDictionary(x => x.Id!);

    var result = pendingRevisions
        .Where(x => contentLookup.ContainsKey(x.ContentId))
        .Select(x =>
        {
            var content = contentLookup[x.ContentId];

            return new
            {
                contentId = x.ContentId,
                revisionId = x.Id,
                contentType = x.ContentType,
                title = x.Title,
                slug = x.Slug,
                summary = x.Summary,
                body = x.Body,
                featuredImage = x.FeaturedImage,
                displayOrder = x.DisplayOrder,
                isActive = x.IsActive,
                version = x.Version,
                submittedBy = x.SubmittedBy,
                submittedByName = x.SubmittedByName,
                submittedAt = x.SubmittedAt,
                submissionComment = x.SubmissionComment,
                currentContentStatus = content.Status
            };
        })
        .ToList();

    return Ok(new
    {
        totalPending = result.Count,
        records = result
    });
}


[HttpPut("{contentId}")]
[Authorize(Policy = "ContentEditors")]
public async Task<IActionResult> UpdateContent(
    string contentId,
    [FromBody] ContentRequest request)
{
    var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
    var userName = User.Identity?.Name ?? "Unknown";
    var userRole = User.FindFirstValue(ClaimTypes.Role);

    if (string.IsNullOrWhiteSpace(userId))
        return Unauthorized();

    var content = await _contents
        .Find(x => x.Id == contentId && !x.IsDeleted)
        .FirstOrDefaultAsync();

    if (content == null)
        return NotFound(new { message = "Content not found." });

    if (userRole != CmsRoles.SuperAdmin &&
        content.CreatedBy != userId)
        return Forbid();

    if (content.Status == ContentStatus.PendingApproval)
        return BadRequest(new
        {
            message = "Content is already awaiting approval."
        });

    var slug = request.Slug.Trim().ToLowerInvariant();

    var duplicate = await _contents.Find(x =>
        x.Id != contentId &&
        x.ContentType == request.ContentType &&
        x.Slug == slug &&
        !x.IsDeleted
    ).FirstOrDefaultAsync();

    if (duplicate != null)
        return Conflict(new
        {
            message = "This slug is already in use."
        });

    var latestRevision = await _revisions
        .Find(x => x.ContentId == contentId)
        .SortByDescending(x => x.Version)
        .FirstOrDefaultAsync();

    var now = DateTime.UtcNow;
    var nextVersion = (latestRevision?.Version ?? 0) + 1;

    var revision = new ContentRevision
    {
        ContentId = contentId,
        ContentType = request.ContentType.Trim(),
        Title = request.Title.Trim(),
        Slug = slug,
        Summary = request.Summary.Trim(),
        Body = request.Body.Trim(),
        FeaturedImage = request.FeaturedImage,
        State = request.State?.Trim(),
        ReleaseDate = request.ReleaseDate,
        ExpiryDate = request.ExpiryDate,
        DocumentUrl = request.DocumentUrl,
        DisplayOrder = request.DisplayOrder,
        IsActive = request.IsActive,
        Status = ContentStatus.Draft,
        Version = nextVersion,
        SubmittedBy = userId,
        SubmittedByName = userName,
        CreatedAt = now
    };

    await _revisions.InsertOneAsync(revision);

    await _auditLogService.LogAsync(
        User,
        "ContentRevisionCreated",
        "Content",
        contentId,
        $"Created revision {nextVersion} for {content.ContentType}: {content.Title}"
    );

    return Ok(new
    {
        message = "Changes saved successfully as a new Draft revision.",
        contentId,
        revisionId = revision.Id,
        status = ContentStatus.Draft,
        version = nextVersion
    });
}


[HttpPost("{contentId}/review")]
[Authorize(Policy = "ContentPublishers")]
public async Task<IActionResult> ReviewContent(
    string contentId,
    [FromBody] ReviewContentRequest request)
{
    var reviewerId = User.FindFirstValue(ClaimTypes.NameIdentifier);
    var reviewerName = User.Identity?.Name ?? "Unknown";

    if (string.IsNullOrWhiteSpace(reviewerId))
        return Unauthorized();

    var decision = request.Decision?.Trim();

    if (decision != "Approve" && decision != "Reject")
        return BadRequest(new { message = "Decision must be Approve or Reject." });

    if (decision == "Reject" && string.IsNullOrWhiteSpace(request.Comment))
        return BadRequest(new { message = "A rejection comment is required." });

    var content = await _contents
        .Find(x => x.Id == contentId && !x.IsDeleted)
        .FirstOrDefaultAsync();

    if (content == null)
        return NotFound(new { message = "Content not found." });

    var revision = await _revisions
        .Find(x => x.ContentId == contentId &&
                    x.Status == ContentStatus.PendingApproval)
        .SortByDescending(x => x.Version)
        .FirstOrDefaultAsync();

    if (revision == null)
        return BadRequest(new { message = "No pending revision is available for review." });

   // Editors and Publishers cannot review their own revisions.
// Super Admin can review any revision.
bool isSuperAdmin = User.IsInRole(CmsRoles.SuperAdmin);

if (revision.SubmittedBy == reviewerId && !isSuperAdmin)
{
    return Forbid();
}

    var now = DateTime.UtcNow;
    var revisionStatus = decision == "Approve"
        ? ContentStatus.Approved
        : ContentStatus.Rejected;

    var revisionUpdate = Builders<ContentRevision>.Update
        .Set(x => x.Status, revisionStatus)
        .Set(x => x.ReviewedBy, reviewerId)
        .Set(x => x.ReviewedByName, reviewerName)
        .Set(x => x.ReviewedAt, now)
        .Set(x => x.ReviewComment, request.Comment?.Trim());

    var result = await _revisions.UpdateOneAsync(
        x => x.Id == revision.Id && x.Status == ContentStatus.PendingApproval,
        revisionUpdate);

    if (result.ModifiedCount == 0)
        return Conflict(new { message = "This revision has already been reviewed." });

    if (decision == "Approve")
    {
        // Keep an existing published version live until Super Admin publishes
        // the approved revision. New content is marked PendingPublish.
        if (content.Status != ContentStatus.Published)
        {
            await _contents.UpdateOneAsync(
                x => x.Id == contentId,
                Builders<CmsContent>.Update
                    .Set(x => x.Status, ContentStatus.PendingPublish)
                    .Set(x => x.UpdatedAt, now));
        }
    }
    else if (content.Status != ContentStatus.Published)
    {
        await _contents.UpdateOneAsync(
            x => x.Id == contentId,
            Builders<CmsContent>.Update
                .Set(x => x.Status, ContentStatus.Rejected)
                .Set(x => x.RejectionComment, request.Comment?.Trim())
                .Set(x => x.UpdatedAt, now));
    }

    await _auditLogService.LogAsync(
        User,
        decision == "Approve" ? "ContentApproved" : "ContentRejected",
        "Content",
        contentId,
        $"{decision}d revision {revision.Version} of {content.ContentType}: {content.Title}.");

    return Ok(new
    {
        message = decision == "Approve"
            ? "Content approved. It is awaiting Super Admin publication."
            : "Content rejected and returned to the Editor.",
        contentId,
        revisionId = revision.Id,
        decision,
        status = revisionStatus,
        reviewedBy = reviewerName,
        reviewedAt = now,
        reviewComment = request.Comment
    });
}

[HttpGet("pending-publish")]
[Authorize(Policy = "SuperAdminOnly")]
public async Task<IActionResult> GetPendingPublish()
{
    var approvedRevisions = await _revisions
        .Find(x => x.Status == ContentStatus.Approved)
        .SortBy(x => x.ReviewedAt)
        .ToListAsync();

    var contentIds = approvedRevisions.Select(x => x.ContentId).Distinct().ToList();
    var contents = await _contents
        .Find(x => contentIds.Contains(x.Id!) && !x.IsDeleted)
        .ToListAsync();
    var lookup = contents.ToDictionary(x => x.Id!);

    var records = approvedRevisions
        .Where(x => lookup.ContainsKey(x.ContentId))
        .Select(x => new
        {
            contentId = x.ContentId,
            revisionId = x.Id,
            contentType = x.ContentType,
            title = x.Title,
            version = x.Version,
            reviewedByName = x.ReviewedByName,
            reviewedAt = x.ReviewedAt,
            currentContentStatus = lookup[x.ContentId].Status
        })
        .ToList();

    return Ok(new { totalPending = records.Count, records });
}

[HttpPost("{contentId}/publish")]
[Authorize(Policy = "SuperAdminOnly")]
public async Task<IActionResult> PublishContent(string contentId)
{
    var publisherId = User.FindFirstValue(ClaimTypes.NameIdentifier);
    var publisherName = User.Identity?.Name ?? "Unknown";
    if (string.IsNullOrWhiteSpace(publisherId))
        return Unauthorized();

    var content = await _contents
        .Find(x => x.Id == contentId && !x.IsDeleted)
        .FirstOrDefaultAsync();
    if (content == null)
        return NotFound(new { message = "Content not found." });

    var revision = await _revisions
        .Find(x => x.ContentId == contentId && x.Status == ContentStatus.Approved)
        .SortByDescending(x => x.Version)
        .FirstOrDefaultAsync();
    if (revision == null)
        return BadRequest(new { message = "No approved revision is waiting for publication." });

    var now = DateTime.UtcNow;
    var revisionResult = await _revisions.UpdateOneAsync(
        x => x.Id == revision.Id && x.Status == ContentStatus.Approved,
        Builders<ContentRevision>.Update.Set(x => x.Status, ContentStatus.Published));

    if (revisionResult.ModifiedCount == 0)
        return Conflict(new { message = "This revision has already been published or changed." });

    await _contents.UpdateOneAsync(
        x => x.Id == contentId,
        Builders<CmsContent>.Update
            .Set(x => x.ContentType, revision.ContentType)
            .Set(x => x.Title, revision.Title)
            .Set(x => x.Slug, revision.Slug)
            .Set(x => x.Summary, revision.Summary)
            .Set(x => x.Body, revision.Body)
            .Set(x => x.FeaturedImage, revision.FeaturedImage)
            .Set(x => x.State, revision.State)
            .Set(x => x.ReleaseDate, revision.ReleaseDate)
            .Set(x => x.ExpiryDate, revision.ExpiryDate)
            .Set(x => x.DocumentUrl, revision.DocumentUrl)
            .Set(x => x.DisplayOrder, revision.DisplayOrder)
            .Set(x => x.IsActive, revision.IsActive)
            .Set(x => x.Status, ContentStatus.Published)
            .Set(x => x.PublishedAt, now)
            .Set(x => x.PublishedBy, publisherId)
            .Set(x => x.UpdatedAt, now)
            .Set(x => x.RejectionComment, null));

    await _auditLogService.LogAsync(
        User, "ContentPublished", "Content", contentId,
        $"Super Admin {publisherName} published revision {revision.Version} of {content.ContentType}: {content.Title}.");

    return Ok(new
    {
        message = "Content published successfully.",
        contentId,
        revisionId = revision.Id,
        status = ContentStatus.Published,
        publishedBy = publisherName,
        publishedAt = now
    });
}

[HttpDelete("{contentId}")]
[Authorize(Policy = "ContentEditors")]
public async Task<IActionResult> DeleteContent(string contentId)
{
    var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
    var userRole = User.FindFirstValue(ClaimTypes.Role);

    if (string.IsNullOrWhiteSpace(userId))
        return Unauthorized();

    // Only Super Admin can permanently delete content.
    if (userRole != CmsRoles.SuperAdmin)
        return Forbid();

    var content = await _contents
        .Find(x => x.Id == contentId && !x.IsDeleted)
        .FirstOrDefaultAsync();

    if (content == null)
        return NotFound(new { message = "Content not found." });

    // Record deletion in audit history before removing database records.
    await _auditLogService.LogAsync(
        User,
        "ContentDeleted",
        "Content",
        contentId,
        $"Permanently deleted {content.ContentType}: {content.Title}"
    );

    // Permanently delete the content and its revision history.
    await _revisions.DeleteManyAsync(
        x => x.ContentId == contentId
    );

    var result = await _contents.DeleteOneAsync(
        x => x.Id == contentId
    );

    if (result.DeletedCount == 0)
        return NotFound(new { message = "Content could not be deleted." });

    return Ok(new
    {
        message = "Content and its revision history deleted successfully.",
        contentId
    });
}
}
