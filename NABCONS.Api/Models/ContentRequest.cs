
using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models;

public class ContentRequest
{
    [Required]
    [RegularExpression(
       "^(Page|Project|News|Tender|Circular|Career|Client|Testimonial)$",
        ErrorMessage = "Invalid content type."
    )]
    public string ContentType { get; set; } = string.Empty;

    [Required]
    [StringLength(200, MinimumLength = 3)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [StringLength(200)]
    [RegularExpression(
        "^[a-z0-9]+(?:-[a-z0-9]+)*$",
        ErrorMessage = "Slug must contain lowercase letters, numbers and hyphens only."
    )]
    public string Slug { get; set; } = string.Empty;

    [StringLength(500)]
    public string Summary { get; set; } = string.Empty;

    [Required]
    [MinLength(1)]
    public string Body { get; set; } = string.Empty;

    [StringLength(500)]
    public string? FeaturedImage { get; set; }

    [StringLength(100)]
    public string? State { get; set; }

    public DateTime? ReleaseDate { get; set; }

    public DateTime? ExpiryDate { get; set; }
    
    [StringLength(500)]
    public string? DocumentUrl { get; set; }

    [Range(0, 10000)]
    public int DisplayOrder { get; set; } = 0;

    public bool IsActive { get; set; } = true;
 
}
