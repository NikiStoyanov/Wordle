namespace Wordle.Server.Api.Features.Game;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Common;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class GameController : ApiControllerBase
{
    private readonly DailyChallengeService _dailyChallengeService;
    private readonly PracticeService _practiceService;

    public GameController(DailyChallengeService dailyChallengeService, PracticeService practiceService)
    {
        _dailyChallengeService = dailyChallengeService;
        _practiceService = practiceService;
    }

    [HttpGet("today")]
    [AllowAnonymous]
    public async Task<IActionResult> GetTodayChallenge([FromQuery] int length = 5, [FromQuery] string language = "en")
    {
        if (TryGetUserId(out int userId))
        {
            return Ok(await _dailyChallengeService.GetTodayChallengeStatusAsync(userId, length, language));
        }

        return Ok(await _dailyChallengeService.GetGuestTodayChallengeStatusAsync(length, language));
    }

    [HttpPost("guess")]
    [EnableRateLimiting("guess")]
    public async Task<IActionResult> SubmitGuess([FromBody] SubmitGuessDto dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _dailyChallengeService.SubmitGuessAsync(userId, dto.Guess, dto.Length, dto.Language, dto.HardMode));
    }

    [HttpPost("guest/guess")]
    [AllowAnonymous]
    [EnableRateLimiting("guess")]
    public async Task<IActionResult> SubmitGuestGuess([FromBody] SubmitGuestGuessDto dto)
    {
        return Ok(await _dailyChallengeService.SubmitGuestGuessAsync(dto));
    }

    [HttpPost("practice/start")]
    [AllowAnonymous]
    [EnableRateLimiting("guess")]
    public async Task<IActionResult> StartPractice([FromBody] StartPracticeDto? dto)
    {
        int? userId = TryGetUserId(out int id) ? id : null;
        return Ok(await _practiceService.StartPracticeAsync(userId, dto ?? new StartPracticeDto()));
    }

    [HttpGet("practice/{sessionId:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPracticeStatus(Guid sessionId)
    {
        return Ok(await _practiceService.GetPracticeStatusAsync(sessionId));
    }

    [HttpPost("practice/{sessionId:guid}/guess")]
    [AllowAnonymous]
    [EnableRateLimiting("guess")]
    public async Task<IActionResult> SubmitPracticeGuess(Guid sessionId, [FromBody] SubmitPracticeGuessDto dto)
    {
        return Ok(await _practiceService.SubmitGuessAsync(sessionId, dto));
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats([FromQuery] int length = 5, [FromQuery] string language = "en")
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _dailyChallengeService.GetUserStatsAsync(userId, length, language));
    }

    [HttpGet("stats/all")]
    public async Task<IActionResult> GetAllStats([FromQuery] string language = "en")
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _dailyChallengeService.GetAllUserStatsAsync(userId, language));
    }

    [HttpGet("lengths")]
    [AllowAnonymous]
    public IActionResult GetAvailableLengths() => Ok(new[] { 3, 4, 5, 6, 7, 8 });
}
