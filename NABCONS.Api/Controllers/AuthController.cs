
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using NABCONS.Api.Configuration;
using NABCONS.Api.Models;
using NABCONS.Api.Services;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly CmsAuthService _authService;
    private readonly JwtSettings _jwtSettings;
    private readonly JwtTokenService _jwtTokenService;
    

    public AuthController(
    CmsAuthService authService,
    IOptions<JwtSettings> jwtSettings,
    JwtTokenService jwtTokenService)
{
    _authService = authService;
    _jwtSettings = jwtSettings.Value;
    _jwtTokenService = jwtTokenService;
}

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request)
    {
        var user = await _authService.ValidateLoginAsync(
            request.Email,
            request.Password
        );

        if (user == null)
        {
            return Unauthorized(new
            {
                message = "Invalid email or password."
            });
        }

        var token = _jwtTokenService.GenerateToken(user);

        return Ok(new LoginResponse
        {
            AccessToken = token,
            TokenType = "Bearer",
            ExpiresIn = _jwtSettings.ExpiryMinutes * 60,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role
        });
    }
}
