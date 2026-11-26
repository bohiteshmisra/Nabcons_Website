
namespace NABCONS.Api.Models;

public static class ContentStatus
{
    public const string Draft = "Draft";
    public const string PendingApproval = "PendingApproval";
    public const string Published = "Published";
    public const string Rejected = "Rejected";
    public const string Archived = "Archived";

    public static readonly string[] All =
    {
        Draft,
        PendingApproval,
        Published,
        Rejected,
        Archived
    };
}
