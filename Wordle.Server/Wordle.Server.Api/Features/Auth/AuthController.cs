namespace Wordle.Server.Api.Features.Auth;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Common;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ApiControllerBase
{
    private readonly AuthService _authService;

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        var token = await _authService.RegisterAsync(dto);
        return Ok(new { Token = token });
    }

    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var token = await _authService.LoginAsync(dto);
        return Ok(new { Token = token });
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetCurrentUser([FromQuery] string? language = null)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _authService.GetCurrentUserAsync(userId, language));
    }

    [Authorize]
    [HttpPut("language")]
    public async Task<IActionResult> UpdatePreferredLanguage([FromBody] UpdateLanguageDto dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        var language = await _authService.UpdatePreferredLanguageAsync(userId, dto);
        return Ok(new { Language = language, Message = "Preferred language updated successfully." });
    }

    [Authorize]
    [HttpPut("username")]
    public async Task<IActionResult> UpdateUsername([FromBody] UpdateUsernameDto dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        var newToken = await _authService.UpdateUsernameAsync(userId, dto);
        return Ok(new { Token = newToken, Message = "Username updated successfully." });
    }

    [Authorize]
    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        await _authService.ChangePasswordAsync(userId, dto);
        return Ok(new { Message = "Password updated successfully." });
    }

    [Authorize]
    [HttpDelete("me")]
    public async Task<IActionResult> DeleteAccount([FromBody] DeleteAccountDto dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        await _authService.DeleteAccountAsync(userId, dto);
        return Ok(new { Message = "Account deleted successfully." });
    }
}
