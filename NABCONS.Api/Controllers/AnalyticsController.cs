using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using NABCONS.Api.Models.Analytics;
using NABCONS.Api.Services;

namespace NABCONS.Api.Controllers;

/// <summary>
/// Website analytics: collection from the public site, login for the
/// analytics page, and the statistics it shows.
/// </summary>
[ApiController]
public class AnalyticsController : ControllerBase
{
    private readonly AnalyticsService _analytics;
    private readonly JwtTokenService _tokens;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AnalyticsController> _logger;

    public AnalyticsController(
        AnalyticsService analytics,
        JwtTokenService tokens,
        IConfiguration configuration,
        ILogger<AnalyticsController> logger)
    {
        _analytics = analytics;
        _tokens = tokens;
        _configuration = configuration;
        _logger = logger;
    }

    // =====================================================
    // PUBLIC: page views from the website's tracker
    // =====================================================
    [AllowAnonymous]
    [HttpPost("api/public/analytics/collect")]
    [EnableRateLimiting("analytics")]
    [RequestSizeLimit(4 * 1024)]
    public async Task<IActionResult> Collect([FromBody] AnalyticsCollectRequest request)
    {
        var userAgent = Request.Headers.UserAgent.ToString();

        // Bots, the CMS and the analytics page itself are not counted.
        if (AnalyticsService.IsBot(userAgent))
            return NoContent();

        if (request.Type == "engagement")
        {
            if (request.Seconds > 0)
                await _analytics.RecordEngagementAsync(request.PageviewId, request.Seconds);

            return NoContent();
        }

        if (string.IsNullOrEmpty(request.Path) || !request.Path.StartsWith('/') ||
            string.IsNullOrEmpty(request.VisitorId) || string.IsNullOrEmpty(request.SessionId))
        {
            return BadRequest();
        }

        if (!AnalyticsService.IsExcludedPath(request.Path))
            await _analytics.RecordPageViewAsync(request, userAgent, Request.Host.Value);

        return NoContent();
    }

    // =====================================================
    // Analytics page login (user id + password from server settings)
    // =====================================================
    [AllowAnonymous]
    [HttpPost("api/analytics/login")]
    [EnableRateLimiting("analytics-login")]
    public IActionResult Login([FromBody] AnalyticsLoginRequest request)
    {
        var username = _configuration["Analytics:Username"];
        var passwordHash = _configuration["Analytics:PasswordHash"];

        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(passwordHash))
        {
            return StatusCode(503, new
            {
                message = "The analytics login has not been set up on this server."
            });
        }

        var userMatches = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(request.Username.Trim().ToLowerInvariant()),
            Encoding.UTF8.GetBytes(username.Trim().ToLowerInvariant()));

        // Always verify the password so timing does not reveal valid user ids.
        var passwordMatches = AnalyticsPasswordHasher.Verify(request.Password, passwordHash);

        if (!userMatches || !passwordMatches)
        {
            _logger.LogWarning("Failed analytics login for user id '{Username}'.", request.Username);
            return Unauthorized(new { message = "Invalid user id or password." });
        }

        var token = _tokens.GenerateAnalyticsToken(username, out var expiresAt);

        return Ok(new { token, expiresAt, username });
    }

    // =====================================================
    // Statistics (analytics login or Super Admin)
    // =====================================================
    [Authorize(Policy = "AnalyticsViewers")]
    [HttpGet("api/analytics/summary")]
    public async Task<IActionResult> Summary([FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] int days = 30)
    {
        DateTime fromUtc, toUtc;

        if (from.HasValue && to.HasValue)
        {
            // Dates are whole days; "to" is inclusive.
            fromUtc = DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc).AddHours(-5.5);
            toUtc = DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc).AddHours(-5.5);
        }
        else
        {
            days = Math.Clamp(days, 1, 730);
            toUtc = DateTime.UtcNow;
            fromUtc = toUtc.AddDays(-days);
        }

        if (toUtc <= fromUtc || (toUtc - fromUtc).TotalDays > 731)
            return BadRequest(new { message = "Please choose a date range of up to two years." });

        return Ok(await _analytics.GetSummaryAsync(fromUtc, toUtc));
    }

    [Authorize(Policy = "AnalyticsViewers")]
    [HttpGet("api/analytics/realtime")]
    public async Task<IActionResult> Realtime() => Ok(await _analytics.GetRealtimeAsync());
}
