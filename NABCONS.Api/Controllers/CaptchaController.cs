using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using NABCONS.Api.Services;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/public/captcha")]
public class CaptchaController : ControllerBase
{
    private readonly CaptchaService _captcha;

    public CaptchaController(CaptchaService captcha)
    {
        _captcha = captcha;
    }

    /// <summary>Returns a new captcha image and its id.</summary>
    [AllowAnonymous]
    [HttpGet]
    [EnableRateLimiting("captcha")]
    public IActionResult Get()
    {
        Response.Headers.CacheControl = "no-store, no-cache, must-revalidate";
        Response.Headers.Pragma = "no-cache";

        return Ok(_captcha.Create());
    }
}
