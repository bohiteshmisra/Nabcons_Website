using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models;

public class ReviewContentRequest
{
    [Required]
    [RegularExpression(
        "^(Approve|Reject)$",
        ErrorMessage = "Decision must be Approve or Reject."
    )]
    public string Decision { get; set; } = string.Empty;

    [StringLength(1000)]
    public string? Comment { get; set; }
}