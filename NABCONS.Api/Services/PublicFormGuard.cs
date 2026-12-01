using Microsoft.AspNetCore.Mvc;
using NABCONS.Api.Models;

namespace NABCONS.Api.Services;

/// <summary>
/// Bot checks shared by the public Contact Us and Partner with us forms.
/// </summary>
public static class PublicFormGuard
{
    /// <summary>
    /// Returns a 400 result if the submission fails the honeypot or captcha
    /// check, otherwise null.
    /// </summary>
    public static IActionResult? Check(ContactEnquiryRequest request, CaptchaService captcha)
    {
        // Honeypot field is hidden from people, so any value means a bot.
        if (!string.IsNullOrWhiteSpace(request.Website))
        {
            return new BadRequestObjectResult(new
            {
                message = "Your submission could not be processed."
            });
        }

        if (!captcha.Validate(request.CaptchaId, request.CaptchaAnswer))
        {
            return new BadRequestObjectResult(new
            {
                message = "The security code is incorrect or has expired. Please enter the new code.",
                code = "captcha_invalid"
            });
        }

        return null;
    }
}
