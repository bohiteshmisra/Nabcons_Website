
using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models;

public class UpdateCmsUserRequest
{
    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [RegularExpression("^(SuperAdmin|Editor|Publisher|Viewer)$",
        ErrorMessage = "Invalid CMS role.")]
    public string Role { get; set; } = string.Empty;
}
