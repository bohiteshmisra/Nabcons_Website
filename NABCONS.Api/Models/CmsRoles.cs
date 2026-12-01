
namespace NABCONS.Api.Models;

public static class CmsRoles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Editor = "Editor";
    public const string Publisher = "Publisher";
    public const string Viewer = "Viewer";

    public static readonly string[] All =
    {
        SuperAdmin,
        Editor,
        Publisher,
        Viewer
    };
}
