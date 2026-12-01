using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NABCONS.Api.Models;

/// <summary>
/// "Partner with us" submission. Same details as a contact enquiry,
/// plus GSTN and an uploaded company profile document.
/// </summary>
public class PartnerEnquiry
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    [BsonElement("title")]
    public string Title { get; set; } = string.Empty;

    [BsonElement("name")]
    public string Name { get; set; } = string.Empty;

    [BsonElement("companyName")]
    public string? CompanyName { get; set; }

    [BsonElement("email")]
    public string Email { get; set; } = string.Empty;

    [BsonElement("address")]
    public string? Address { get; set; }

    [BsonElement("country")]
    public string Country { get; set; } = string.Empty;

    [BsonElement("state")]
    public string State { get; set; } = string.Empty;

    [BsonElement("isdCode")]
    public string? IsdCode { get; set; }

    [BsonElement("stdCode")]
    public string? StdCode { get; set; }

    [BsonElement("mobileNumber")]
    public string MobileNumber { get; set; } = string.Empty;

    [BsonElement("message")]
    public string Message { get; set; } = string.Empty;

    [BsonElement("subscribeNewsletter")]
    public bool SubscribeNewsletter { get; set; }

    [BsonElement("gstn")]
    public string? Gstn { get; set; }

    [BsonElement("companyProfile")]
    public PartnerProfileFile CompanyProfile { get; set; } = new();

    [BsonElement("status")]
    public string Status { get; set; } = "New";

    [BsonElement("submittedAt")]
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}

public class PartnerProfileFile
{
    /// <summary>File name as uploaded by the partner (display only).</summary>
    [BsonElement("originalFileName")]
    public string OriginalFileName { get; set; } = string.Empty;

    /// <summary>Random name the file is stored under on disk.</summary>
    [BsonElement("storedFileName")]
    public string StoredFileName { get; set; } = string.Empty;

    [BsonElement("contentType")]
    public string ContentType { get; set; } = string.Empty;

    [BsonElement("sizeBytes")]
    public long SizeBytes { get; set; }
}
