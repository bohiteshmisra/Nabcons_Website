using System.Text.RegularExpressions;
using MongoDB.Bson;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.Analytics;

namespace NABCONS.Api.Services;

/// <summary>
/// Stores page views in MongoDB ("AnalyticsEvents") and computes the
/// statistics shown on the analytics page.
/// </summary>
public class AnalyticsService
{
    private const string CollectionName = "AnalyticsEvents";

    private static readonly Regex BotPattern = new(
        "bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private readonly IMongoCollection<AnalyticsEvent> _events;
    private readonly IMongoDatabase _database;
    private readonly string _timeZone;
    private readonly int _retentionDays;

    public AnalyticsService(MongoDbContext mongoDb, IConfiguration configuration)
    {
        _events = mongoDb.GetCollection<AnalyticsEvent>(CollectionName);
        _database = _events.Database;
        _timeZone = configuration["Analytics:TimeZone"] ?? "Asia/Kolkata";
        _retentionDays = Math.Clamp(configuration.GetValue<int>("Analytics:RetentionDays", 730), 30, 3650);
    }

    // =====================================================
    // Setup
    // =====================================================

    public async Task EnsureIndexesAsync()
    {
        var keys = Builders<AnalyticsEvent>.IndexKeys;

        await _events.Indexes.CreateManyAsync(new[]
        {
            new CreateIndexModel<AnalyticsEvent>(
                keys.Ascending(x => x.PageviewId),
                new CreateIndexOptions { Name = "UX_AnalyticsEvents_PageviewId", Unique = true }),
            new CreateIndexModel<AnalyticsEvent>(
                keys.Ascending(x => x.Type).Descending(x => x.Timestamp),
                new CreateIndexOptions { Name = "IX_AnalyticsEvents_Type_Timestamp" })
        });

        // Old page views are removed automatically after the retention period.
        var ttl = new CreateIndexModel<AnalyticsEvent>(
            keys.Ascending(x => x.Timestamp),
            new CreateIndexOptions
            {
                Name = "TTL_AnalyticsEvents_Timestamp",
                ExpireAfter = TimeSpan.FromDays(_retentionDays)
            });

        try
        {
            await _events.Indexes.CreateOneAsync(ttl);
        }
        catch (MongoCommandException)
        {
            // Retention period changed: recreate the TTL index.
            await _events.Indexes.DropOneAsync("TTL_AnalyticsEvents_Timestamp");
            await _events.Indexes.CreateOneAsync(ttl);
        }
    }

    // =====================================================
    // Collecting
    // =====================================================

    public static bool IsBot(string? userAgent) =>
        string.IsNullOrWhiteSpace(userAgent) || BotPattern.IsMatch(userAgent);

    /// <summary>Paths that are never counted (CMS and the analytics page itself).</summary>
    public static bool IsExcludedPath(string? path) =>
        string.IsNullOrEmpty(path) ||
        path.StartsWith("/admin", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/analytics", StringComparison.OrdinalIgnoreCase);

    public async Task RecordPageViewAsync(AnalyticsCollectRequest request, string? userAgent, string? siteHost)
    {
        var path = request.Path!.Split('?', '#')[0];
        if (path.Length > 1)
            path = path.TrimEnd('/');

        var analyticsEvent = new AnalyticsEvent
        {
            PageviewId = request.PageviewId,
            Type = "pageview",
            Path = path,
            Title = request.Title?.Trim(),
            Referrer = ReferrerHost(request.Referrer, siteHost),
            VisitorId = request.VisitorId!,
            SessionId = request.SessionId!,
            Language = request.Language ?? "en",
            Device = DeviceType(userAgent),
            Browser = BrowserName(userAgent),
            OperatingSystem = OperatingSystemName(userAgent),
            ScreenWidth = request.ScreenWidth,
            Timestamp = DateTime.UtcNow
        };

        try
        {
            await _events.InsertOneAsync(analyticsEvent);
        }
        catch (MongoWriteException ex) when (ex.WriteError?.Category == ServerErrorCategory.DuplicateKey)
        {
            // Same page view sent twice (e.g. retry): ignore.
        }
    }

    /// <summary>Records how long the visitor stayed (capped at 30 minutes).</summary>
    public Task RecordEngagementAsync(string pageviewId, int seconds)
    {
        var capped = Math.Clamp(seconds, 0, 1800);

        return _events.UpdateOneAsync(
            x => x.PageviewId == pageviewId && x.DurationSeconds < capped,
            Builders<AnalyticsEvent>.Update.Set(x => x.DurationSeconds, capped));
    }

    // =====================================================
    // Reporting
    // =====================================================

    public async Task<object> GetSummaryAsync(DateTime fromUtc, DateTime toUtc)
    {
        var match = new BsonDocument("$match", new BsonDocument
        {
            { "type", "pageview" },
            { "timestamp", new BsonDocument { { "$gte", fromUtc }, { "$lt", toUtc } } }
        });

        var totalsTask = Aggregate(match,
            new BsonDocument("$group", new BsonDocument
            {
                { "_id", BsonNull.Value },
                { "pageViews", new BsonDocument("$sum", 1) },
                { "visitors", new BsonDocument("$addToSet", "$visitorId") },
                { "sessions", new BsonDocument("$addToSet", "$sessionId") },
                { "avgSeconds", new BsonDocument("$avg", PositiveDuration()) }
            }),
            new BsonDocument("$project", new BsonDocument
            {
                { "pageViews", 1 },
                { "visitors", new BsonDocument("$size", "$visitors") },
                { "sessions", new BsonDocument("$size", "$sessions") },
                { "avgSeconds", 1 }
            }));

        var bounceTask = Aggregate(match,
            new BsonDocument("$group", new BsonDocument
            {
                { "_id", "$sessionId" },
                { "views", new BsonDocument("$sum", 1) }
            }),
            new BsonDocument("$group", new BsonDocument
            {
                { "_id", BsonNull.Value },
                { "sessions", new BsonDocument("$sum", 1) },
                { "bounces", new BsonDocument("$sum", new BsonDocument("$cond",
                    new BsonArray { new BsonDocument("$eq", new BsonArray { "$views", 1 }), 1, 0 })) }
            }));

        var dailyTask = Aggregate(match,
            new BsonDocument("$group", new BsonDocument
            {
                { "_id", new BsonDocument("$dateToString", new BsonDocument
                    {
                        { "format", "%Y-%m-%d" },
                        { "date", "$timestamp" },
                        { "timezone", _timeZone }
                    }) },
                { "views", new BsonDocument("$sum", 1) },
                { "visitors", new BsonDocument("$addToSet", "$visitorId") }
            }),
            new BsonDocument("$project", new BsonDocument
            {
                { "views", 1 },
                { "visitors", new BsonDocument("$size", "$visitors") }
            }),
            new BsonDocument("$sort", new BsonDocument("_id", 1)));

        var hourlyTask = Aggregate(match,
            new BsonDocument("$group", new BsonDocument
            {
                { "_id", new BsonDocument("$hour", new BsonDocument
                    {
                        { "date", "$timestamp" },
                        { "timezone", _timeZone }
                    }) },
                { "views", new BsonDocument("$sum", 1) }
            }));

        var pagesTask = Top(match, "path", 15, includeTitle: true);
        var referrersTask = Top(match, "referrer", 10);
        var devicesTask = Top(match, "device", 5);
        var browsersTask = Top(match, "browser", 8);
        var systemsTask = Top(match, "os", 8);
        var languagesTask = Top(match, "language", 2);

        var enquiriesTask = CountSubmissions("ContactEnquiries", fromUtc, toUtc);
        var partnersTask = CountSubmissions("PartnerEnquiries", fromUtc, toUtc);

        await Task.WhenAll(totalsTask, bounceTask, dailyTask, hourlyTask, pagesTask, referrersTask,
            devicesTask, browsersTask, systemsTask, languagesTask, enquiriesTask, partnersTask);

        var totals = totalsTask.Result.FirstOrDefault();
        var bounce = bounceTask.Result.FirstOrDefault();
        var sessions = Long(bounce?["sessions"]);

        // Every day in the range, including days without visits.
        var dailyLookup = dailyTask.Result.ToDictionary(d => d["_id"].AsString, d => d);
        var zone = FindTimeZone(_timeZone);
        var firstDay = TimeZoneInfo.ConvertTimeFromUtc(fromUtc, zone).Date;
        var lastDay = TimeZoneInfo.ConvertTimeFromUtc(toUtc.AddTicks(-1), zone).Date;
        var daily = new List<object>();
        for (var day = firstDay; day <= lastDay; day = day.AddDays(1))
        {
            var key = day.ToString("yyyy-MM-dd");
            dailyLookup.TryGetValue(key, out var row);
            daily.Add(new { date = key, views = Long(row?["views"]), visitors = Long(row?["visitors"]) });
        }

        var hourlyLookup = hourlyTask.Result.ToDictionary(h => (int)Long(h["_id"]), h => Long(h["views"]));
        var hourly = Enumerable.Range(0, 24)
            .Select(h => new { hour = h, views = hourlyLookup.GetValueOrDefault(h) })
            .ToList();

        return new
        {
            from = fromUtc,
            to = toUtc,
            timeZone = _timeZone,
            totals = new
            {
                pageViews = Long(totals?["pageViews"]),
                visitors = Long(totals?["visitors"]),
                sessions,
                avgSecondsOnPage = Math.Round(Double(totals?["avgSeconds"])),
                bounceRate = sessions == 0 ? 0 : Math.Round(100.0 * Long(bounce?["bounces"]) / sessions, 1),
                pagesPerSession = sessions == 0 ? 0 : Math.Round((double)Long(totals?["pageViews"]) / sessions, 2),
                contactEnquiries = enquiriesTask.Result,
                partnerRequests = partnersTask.Result
            },
            daily,
            hourly,
            topPages = pagesTask.Result,
            referrers = referrersTask.Result,
            devices = devicesTask.Result,
            browsers = browsersTask.Result,
            operatingSystems = systemsTask.Result,
            languages = languagesTask.Result
        };
    }

    /// <summary>Visitors active in the last 5 minutes and the pages they are on.</summary>
    public async Task<object> GetRealtimeAsync()
    {
        var since = DateTime.UtcNow.AddMinutes(-5);
        var match = new BsonDocument("$match", new BsonDocument
        {
            { "type", "pageview" },
            { "timestamp", new BsonDocument("$gte", since) }
        });

        var visitors = await Aggregate(match,
            new BsonDocument("$group", new BsonDocument { { "_id", "$visitorId" } }),
            new BsonDocument("$count", "count"));

        var pages = await Top(match, "path", 5);

        return new
        {
            activeVisitors = Long(visitors.FirstOrDefault()?["count"]),
            pages
        };
    }

    // =====================================================
    // Helpers
    // =====================================================

    private static BsonDocument PositiveDuration() =>
        new("$cond", new BsonArray
        {
            new BsonDocument("$gt", new BsonArray { "$durationSeconds", 0 }),
            "$durationSeconds",
            BsonNull.Value
        });

    private Task<List<BsonDocument>> Aggregate(params BsonDocument[] stages) =>
        _events.Aggregate<BsonDocument>(
                PipelineDefinition<AnalyticsEvent, BsonDocument>.Create(stages),
                new AggregateOptions { AllowDiskUse = true })
            .ToListAsync();

    private async Task<List<object>> Top(BsonDocument match, string field, int limit, bool includeTitle = false)
    {
        var group = new BsonDocument
        {
            { "_id", "$" + field },
            { "views", new BsonDocument("$sum", 1) },
            { "visitors", new BsonDocument("$addToSet", "$visitorId") },
            { "avgSeconds", new BsonDocument("$avg", PositiveDuration()) }
        };
        if (includeTitle)
            group.Add("title", new BsonDocument("$last", "$title"));

        var rows = await Aggregate(match,
            new BsonDocument("$group", group),
            new BsonDocument("$sort", new BsonDocument("views", -1)),
            new BsonDocument("$limit", limit));

        return rows.Select(r => (object)new
        {
            name = r["_id"].IsBsonNull ? null : r["_id"].ToString(),
            title = includeTitle && r.Contains("title") && !r["title"].IsBsonNull ? r["title"].AsString : null,
            views = Long(r["views"]),
            visitors = (long)r["visitors"].AsBsonArray.Count,
            avgSeconds = Math.Round(Double(r["avgSeconds"]))
        }).ToList();
    }

    private Task<long> CountSubmissions(string collection, DateTime fromUtc, DateTime toUtc) =>
        _database.GetCollection<BsonDocument>(collection).CountDocumentsAsync(new BsonDocument(
            "submittedAt", new BsonDocument { { "$gte", fromUtc }, { "$lt", toUtc } }));

    private static long Long(BsonValue? value) => value switch
    {
        null => 0,
        { IsInt32: true } => value.AsInt32,
        { IsInt64: true } => value.AsInt64,
        { IsDouble: true } => (long)value.AsDouble,
        _ => 0
    };

    private static double Double(BsonValue? value) => value switch
    {
        null => 0,
        { IsDouble: true } => value.AsDouble,
        { IsInt32: true } => value.AsInt32,
        { IsInt64: true } => value.AsInt64,
        _ => 0
    };

    private static TimeZoneInfo FindTimeZone(string id)
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(id);
        }
        catch (TimeZoneNotFoundException)
        {
            // Windows without ICU time-zone data: India Standard Time.
            return TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
        }
    }

    private static string? ReferrerHost(string? referrer, string? siteHost)
    {
        if (string.IsNullOrWhiteSpace(referrer) || !Uri.TryCreate(referrer, UriKind.Absolute, out var uri))
            return null;

        var host = uri.Host.StartsWith("www.", StringComparison.OrdinalIgnoreCase) ? uri.Host[4..] : uri.Host;
        var site = siteHost?.Split(':')[0];
        if (site != null && site.StartsWith("www.", StringComparison.OrdinalIgnoreCase))
            site = site[4..];

        // Navigation within this website is not a referral.
        return string.Equals(host, site, StringComparison.OrdinalIgnoreCase) ? null : host.ToLowerInvariant();
    }

    private static string DeviceType(string? ua)
    {
        ua ??= string.Empty;
        if (Regex.IsMatch(ua, "iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))", RegexOptions.IgnoreCase))
            return "Tablet";
        if (Regex.IsMatch(ua, "Mobi|iPhone|iPod|Android|IEMobile|Opera Mini", RegexOptions.IgnoreCase))
            return "Mobile";
        return "Desktop";
    }

    private static string BrowserName(string? ua)
    {
        ua ??= string.Empty;
        if (ua.Contains("Edg/")) return "Edge";
        if (ua.Contains("OPR/") || ua.Contains("Opera")) return "Opera";
        if (ua.Contains("SamsungBrowser")) return "Samsung Internet";
        if (ua.Contains("Firefox/") || ua.Contains("FxiOS")) return "Firefox";
        if (ua.Contains("Chrome/") || ua.Contains("CriOS")) return "Chrome";
        if (ua.Contains("Safari/")) return "Safari";
        return "Other";
    }

    private static string OperatingSystemName(string? ua)
    {
        ua ??= string.Empty;
        if (ua.Contains("Windows")) return "Windows";
        if (ua.Contains("Android")) return "Android";
        if (ua.Contains("iPhone") || ua.Contains("iPad") || ua.Contains("iPod")) return "iOS";
        if (ua.Contains("Mac OS X") || ua.Contains("Macintosh")) return "macOS";
        if (ua.Contains("CrOS")) return "ChromeOS";
        if (ua.Contains("Linux")) return "Linux";
        return "Other";
    }
}
