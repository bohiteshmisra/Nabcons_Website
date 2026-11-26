
namespace NABCONS.Api.Configuration;

public class JwtSettings
{
    public string SecretKey { get; set; } = string.Empty;

    public string Issuer { get; set; } = "NABCONS.CMS";

    public string Audience { get; set; } = "NABCONS.CMS.Users";

    public int ExpiryMinutes { get; set; } = 30;
}
