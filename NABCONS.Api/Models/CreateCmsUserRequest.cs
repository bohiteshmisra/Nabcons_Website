
using System.ComponentModel.DataAnnotations;
using NABCONS.Api.Models;

namespace NABCONS.Api.Models;

public class CreateCmsUserRequest
{
    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(254)]
    public string Email { get; set; } = string.Empty;

    [Required]
    [MinLength(12)]
    [MaxLength(128)]
    public string Password { get; set; } = string.Empty;

    [Required]
    [RegularExpression("^(Editor|Publisher|Viewer)$",
        ErrorMessage = "Role must be Editor, Publisher or Viewer.")]
    public string Role { get; set; } = string.Empty;
}
