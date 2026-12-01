using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NABCONS.Api.Models.Analytics;

/// <summary>
/// One page view on the public website. No IP address or cookie is stored:
/// visitors are identified only by a random id kept in their browser.
/// </summary>
[BsonIgnoreExtraElements]
public class AnalyticsEvent
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    /// <summary>Random id created by the browser for this page view.</summary>
    [BsonElement("pageviewId")]
    public string PageviewId { get; set; } = string.Empty;

    [BsonElement("type")]
    public string Type { get; set; } = "pageview";

    [BsonElement("path")]
    public string Path { get; set; } = "/";

    [BsonElement("title")]
    public string? Title { get; set; }

    /// <summary>Referring website (host only), null for direct visits.</summary>
    [BsonElement("referrer")]
    public string? Referrer { get; set; }

    [BsonElement("visitorId")]
    public string VisitorId { get; set; } = string.Empty;

    [BsonElement("sessionId")]
    public string SessionId { get; set; } = string.Empty;

    [BsonElement("language")]
    public string Language { get; set; } = "en";

    [BsonElement("device")]
    public string Device { get; set; } = "Desktop";

    [BsonElement("browser")]
    public string Browser { get; set; } = "Other";

    [BsonElement("os")]
    public string OperatingSystem { get; set; } = "Other";

    [BsonElement("screenWidth")]
    public int ScreenWidth { get; set; }

    /// <summary>Seconds the visitor stayed on the page (0 until reported).</summary>
    [BsonElement("durationSeconds")]
    public int DurationSeconds { get; set; }

    [BsonElement("timestamp")]
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
