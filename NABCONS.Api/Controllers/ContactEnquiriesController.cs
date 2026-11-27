
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;
using NABCONS.Api.Services;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/public/contact-enquiries")]
public class ContactEnquiriesController : ControllerBase
{
    private readonly IMongoCollection<ContactEnquiry> _enquiries;
    private readonly CaptchaService _captcha;

    public ContactEnquiriesController(MongoDbContext mongoDb, CaptchaService captcha)
    {
        _captcha = captcha;
        _enquiries = mongoDb.GetCollection<ContactEnquiry>(
            "ContactEnquiries");
    }

    [AllowAnonymous]
    [HttpPost]
    [EnableRateLimiting("public-forms")]
    public async Task<IActionResult> Submit(
        [FromBody] ContactEnquiryRequest request)
    {
        var rejection = PublicFormGuard.Check(request, _captcha);
        if (rejection != null)
            return rejection;

        var enquiry = new ContactEnquiry
        {
            Title = request.Title.Trim(),
            Name = request.Name.Trim(),
            CompanyName = request.CompanyName?.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Address = request.Address?.Trim(),
            Country = request.Country.Trim(),
            State = request.State.Trim(),
            IsdCode = request.IsdCode?.Trim(),
            StdCode = request.StdCode?.Trim(),
            MobileNumber = request.MobileNumber.Trim(),
            Message = request.Message.Trim(),
            SubscribeNewsletter = request.SubscribeNewsletter,
            Status = "New",
            SubmittedAt = DateTime.UtcNow
        };

        await _enquiries.InsertOneAsync(enquiry);

        return Ok(new
        {
            success = true,
            message = "Thank you for contacting NABCONS. Your enquiry has been submitted successfully.",
            enquiryId = enquiry.Id
        });
    }
}
