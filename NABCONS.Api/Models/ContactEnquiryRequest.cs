using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace NABCONS.Api.Models;

/// <summary>
/// Contact Us form. Also the base for the Partner with us form.
/// These rules mirror the checks in the website so the server
/// never relies on the browser alone.
/// </summary>
public class ContactEnquiryRequest : IValidatableObject
{
    [Required(ErrorMessage = "Please select a title.")]
    [RegularExpression(@"^(Mr\.|Mrs\.|Miss\.|Ms\.|Dr\.)$",
        ErrorMessage = "Please select a valid title.")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Please enter your name.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Name must be 2 to 100 characters.")]
    [RegularExpression(@"^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F .'\-]*$",
        ErrorMessage = "Name can contain only letters, spaces, dots, apostrophes and hyphens.")]
    public string Name { get; set; } = string.Empty;

    [StringLength(150)]
    [RegularExpression(@"^[A-Za-z0-9\u0900-\u097F][A-Za-z0-9\u0900-\u097F &.,'()/\-]*$",
        ErrorMessage = "Company name contains characters that are not allowed.")]
    public string? CompanyName { get; set; }

    [Required(ErrorMessage = "Please enter your email address.")]
    [StringLength(254)]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    [RegularExpression(@"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$",
        ErrorMessage = "Please enter a valid email address.")]
    public string Email { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Address { get; set; }

    [Required(ErrorMessage = "Please enter your country.")]
    [StringLength(100)]
    [RegularExpression(@"^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F .()\-]*$",
        ErrorMessage = "Country can contain only letters and spaces.")]
    public string Country { get; set; } = string.Empty;

    [Required(ErrorMessage = "Please enter your state.")]
    [StringLength(100)]
    [RegularExpression(@"^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F .()\-]*$",
        ErrorMessage = "State can contain only letters and spaces.")]
    public string State { get; set; } = string.Empty;

    [StringLength(5)]
    [RegularExpression(@"^\+?[0-9]{1,4}$", ErrorMessage = "ISD code must be 1 to 4 digits.")]
    public string? IsdCode { get; set; }

    [StringLength(5)]
    [RegularExpression(@"^[0-9]{2,5}$", ErrorMessage = "STD code must be 2 to 5 digits.")]
    public string? StdCode { get; set; }

    [Required(ErrorMessage = "Please enter your mobile number.")]
    [RegularExpression(@"^[0-9]{7,15}$", ErrorMessage = "Enter a valid mobile number.")]
    public string MobileNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Please enter your message.")]
    [StringLength(3000, ErrorMessage = "Message cannot exceed 3000 characters.")]
    public string Message { get; set; } = string.Empty;

    public bool SubscribeNewsletter { get; set; }

    // ----- Bot protection -----

    [Required(ErrorMessage = "Please enter the security code.")]
    [StringLength(64)]
    public string CaptchaId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Please enter the security code.")]
    [StringLength(10)]
    public string CaptchaAnswer { get; set; } = string.Empty;

    /// <summary>
    /// Honeypot. Hidden from people; automated form-fillers tend to fill it.
    /// </summary>
    [StringLength(200)]
    public string? Website { get; set; }

    /// <summary>"India" or "भारत" (Hindi).</summary>
    public static bool IsIndia(string? country)
    {
        var value = country?.Trim();
        return string.Equals(value, "India", StringComparison.OrdinalIgnoreCase) || value == "भारत";
    }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Message.Trim().Length < 10)
        {
            yield return new ValidationResult(
                "Please enter a message of at least 10 characters.",
                new[] { nameof(Message) });
        }

        var isIndia = IsIndia(Country);

        if (isIndia && !Regex.IsMatch(MobileNumber ?? string.Empty, @"^[6-9][0-9]{9}$"))
        {
            yield return new ValidationResult(
                "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.",
                new[] { nameof(MobileNumber) });
        }
    }
}
