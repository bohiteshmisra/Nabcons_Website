
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NABCONS.Api.Models;

public class ContentRevision
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    [BsonElement("contentId")]
    public string ContentId { get; set; } = string.Empty;

    [BsonElement("contentType")]
    public string ContentType { get; set; } = string.Empty;

    [BsonElement("title")]
    public string Title { get; set; } = string.Empty;

    [BsonElement("slug")]
    public string Slug { get; set; } = string.Empty;

    [BsonElement("summary")]
    public string Summary { get; set; } = string.Empty;

    [BsonElement("body")]
    public string Body { get; set; } = string.Empty;

    [BsonElement("featuredImage")]
    public string? FeaturedImage { get; set; }

    [BsonElement("state")]
    public string? State { get; set; }
    
    [BsonElement("releaseDate")]
    public DateTime? ReleaseDate { get; set; }

    [BsonElement("expiryDate")]
    public DateTime? ExpiryDate { get; set; }
    
    [BsonElement("documentUrl")]
    public string? DocumentUrl { get; set; }

    [BsonElement("status")]
    public string Status { get; set; } = ContentStatus.Draft;

    [BsonElement("version")]
    public int Version { get; set; } = 1;

    [BsonElement("submittedBy")]
    public string SubmittedBy { get; set; } = string.Empty;

    [BsonElement("submittedByName")]
    public string SubmittedByName { get; set; } = string.Empty;

    [BsonElement("submittedAt")]
    public DateTime? SubmittedAt { get; set; }

    [BsonElement("submissionComment")]
    public string? SubmissionComment { get; set; }

    [BsonElement("reviewedBy")]
    public string? ReviewedBy { get; set; }

    [BsonElement("reviewedByName")]
    public string? ReviewedByName { get; set; }

    [BsonElement("reviewedAt")]
    public DateTime? ReviewedAt { get; set; }

    [BsonElement("reviewComment")]
    public string? ReviewComment { get; set; }

    [BsonElement("createdAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    
    [BsonElement("displayOrder")]
    public int DisplayOrder { get; set; } = 0;

    [BsonElement("isActive")]
    public bool IsActive { get; set; } = true;

}
