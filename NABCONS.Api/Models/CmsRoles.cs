
namespace NABCONS.Api.Models;

public static class CmsRoles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Editor = "Editor";
    public const string Publisher = "Publisher";
    public const string Viewer = "Viewer";

    /// <summary>
    /// Analytics page only (website_stats login). Deliberately not in
    /// <see cref="All"/>: it cannot be given to CMS users.
    /// </summary>
    public const string AnalyticsViewer = "AnalyticsViewer";

    public static readonly string[] All =
    {
        SuperAdmin,
        Editor,
        Publisher,
        Viewer
    };
}
