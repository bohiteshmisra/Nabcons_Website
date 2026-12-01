
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NABCONS.Api.Models;

public class CmsContent
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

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

    [BsonElement("createdBy")]
    public string CreatedBy { get; set; } = string.Empty;

    [BsonElement("createdByName")]
    public string CreatedByName { get; set; } = string.Empty;

    [BsonElement("createdAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [BsonElement("updatedAt")]
    public DateTime? UpdatedAt { get; set; }

    [BsonElement("submittedAt")]
    public DateTime? SubmittedAt { get; set; }

    [BsonElement("publishedAt")]
    public DateTime? PublishedAt { get; set; }

    [BsonElement("publishedBy")]
    public string? PublishedBy { get; set; }

    [BsonElement("rejectionComment")]
    public string? RejectionComment { get; set; }

    [BsonElement("isDeleted")]
    public bool IsDeleted { get; set; } = false;

    
    [BsonElement("displayOrder")]
    public int DisplayOrder { get; set; } = 0;

    [BsonElement("isActive")]
    public bool IsActive { get; set; } = true;

[BsonElement("excelProjectId")]
public string? ExcelProjectId { get; set; }

[BsonElement("originalClientLocation")]
public string? OriginalClientLocation { get; set; }

[BsonElement("excelData")]
public Dictionary<string, string?>? ExcelData { get; set; }

}
