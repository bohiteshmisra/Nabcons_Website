using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NABCONS.Api.Models.Gallery;

public class GalleryImage
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    [BsonRepresentation(BsonType.ObjectId)]
    public string SectionId { get; set; } = string.Empty;

    public string ImageUrl { get; set; } = string.Empty;

    public string? Caption { get; set; }

    public string? AltText { get; set; }

    public int DisplayOrder { get; set; }

    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    public string UploadedBy { get; set; } = string.Empty;
}