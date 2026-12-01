
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NABCONS.Api.Models.AnnualReports;

public class AnnualReport
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    [BsonElement("title")]
    public string Title { get; set; } = string.Empty;

    [BsonElement("reportYear")]
    public string ReportYear { get; set; } = string.Empty;

    [BsonElement("pdfUrl")]
    public string PdfUrl { get; set; } = string.Empty;

    [BsonElement("pdfFileName")]
    public string PdfFileName { get; set; } = string.Empty;

    [BsonElement("displayOrder")]
    public int DisplayOrder { get; set; } = 1;

    [BsonElement("isPublished")]
    public bool IsPublished { get; set; } = false;

    [BsonElement("isDeleted")]
    public bool IsDeleted { get; set; } = false;

    [BsonElement("createdBy")]
    public string CreatedBy { get; set; } = string.Empty;

    [BsonElement("createdAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [BsonElement("updatedAt")]
    public DateTime? UpdatedAt { get; set; }
}
