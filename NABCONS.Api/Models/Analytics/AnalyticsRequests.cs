using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models.Analytics;

/// <summary>Sent by the website's tracker (navigator.sendBeacon / fetch).</summary>
public class AnalyticsCollectRequest
{
    /// <summary>"pageview" or "engagement" (time spent on a page).</summary>
    [Required]
    [RegularExpression("^(pageview|engagement)$")]
    public string Type { get; set; } = "pageview";

    [Required]
    [RegularExpression("^[A-Za-z0-9-]{8,64}$")]
    public string PageviewId { get; set; } = string.Empty;

    [StringLength(300)]
    public string? Path { get; set; }

    [StringLength(200)]
    public string? Title { get; set; }

    [StringLength(500)]
    public string? Referrer { get; set; }

    [RegularExpression("^[A-Za-z0-9-]{8,64}$")]
    public string? VisitorId { get; set; }

    [RegularExpression("^[A-Za-z0-9-]{8,64}$")]
    public string? SessionId { get; set; }

    [RegularExpression("^(en|hi)$")]
    public string? Language { get; set; }

    [Range(0, 20000)]
    public int ScreenWidth { get; set; }

    /// <summary>Seconds on the page (engagement events only).</summary>
    [Range(0, 86400)]
    public int Seconds { get; set; }
}

public class AnalyticsLoginRequest
{
    [Required, StringLength(100)]
    public string Username { get; set; } = string.Empty;

    [Required, StringLength(200)]
    public string Password { get; set; } = string.Empty;
}
