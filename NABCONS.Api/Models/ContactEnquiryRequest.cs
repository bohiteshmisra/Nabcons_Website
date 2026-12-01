
using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models;

public class ContactEnquiryRequest
{
    [Required]
    public string Title { get; set; } = string.Empty;

    [Required, StringLength(100)]
    public string Name { get; set; } = string.Empty;

    [StringLength(150)]
    public string? CompanyName { get; set; }

    [Required, EmailAddress, StringLength(254)]
    public string Email { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Address { get; set; }

    [Required, StringLength(100)]
    public string Country { get; set; } = string.Empty;

    [Required, StringLength(100)]
    public string State { get; set; } = string.Empty;

    [StringLength(5)]
    public string? IsdCode { get; set; }

    [StringLength(6)]
    public string? StdCode { get; set; }

    [Required, RegularExpression(@"^[0-9]{7,15}$",
        ErrorMessage = "Enter a valid mobile number.")]
    public string MobileNumber { get; set; } = string.Empty;

    [Required, StringLength(3000, MinimumLength = 5)]
    public string Message { get; set; } = string.Empty;

    public bool SubscribeNewsletter { get; set; }
}
