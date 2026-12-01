using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models;

/// <summary>
/// Multipart form posted by the "Partner with us" tab.
/// All contact fields plus GSTN and the company profile file.
/// </summary>
public class PartnerEnquiryRequest : ContactEnquiryRequest
{
    /// <summary>
    /// GST Identification Number. Required for partners in India,
    /// optional for partners outside India. Validated in the controller.
    /// </summary>
    [StringLength(15)]
    public string? Gstn { get; set; }

    [Required(ErrorMessage = "Please upload your company profile.")]
    public IFormFile? CompanyProfile { get; set; }
}
