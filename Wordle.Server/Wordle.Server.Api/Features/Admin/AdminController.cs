namespace Wordle.Server.Api.Features.Admin;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Common;
using Data.Entities;
using Features.Multiplayer;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public class AdminController : ApiControllerBase
{
    private readonly AdminService _adminService;
    private readonly IHubContext<MultiplayerHub> _hubContext;

    public AdminController(AdminService adminService, IHubContext<MultiplayerHub> hubContext)
    {
        _adminService = adminService;
        _hubContext = hubContext;
    }

    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard([FromQuery] string language = "en") =>
        Ok(await _adminService.GetDashboardAsync(language));

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? search = null,
        [FromQuery] bool includeDeleted = false,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20) =>
        Ok(await _adminService.GetUsersAsync(search, includeDeleted, page, pageSize));

    [HttpPut("users/{id:int}/role")]
    public async Task<IActionResult> UpdateUserRole(int id, [FromBody] UpdateUserRoleDto dto)
    {
        if (!TryGetUserId(out int adminId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _adminService.UpdateUserRoleAsync(adminId, id, dto));
    }

    [HttpDelete("users/{id:int}")]
    public async Task<IActionResult> SoftDeleteUser(int id)
    {
        if (!TryGetUserId(out int adminId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        await _adminService.SoftDeleteUserAsync(adminId, id);
        return Ok(new { Message = "User deleted successfully." });
    }

    [HttpPost("users/{id:int}/restore")]
    public async Task<IActionResult> RestoreUser(int id) =>
        Ok(await _adminService.RestoreUserAsync(id));

    [HttpGet("words")]
    public async Task<IActionResult> GetWords(
        [FromQuery] string? search = null,
        [FromQuery] int? length = null,
        [FromQuery] bool? activeOnly = null,
        [FromQuery] bool? candidatesOnly = null,
        [FromQuery] string language = "en",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25) =>
        Ok(await _adminService.GetWordsAsync(search, length, activeOnly, candidatesOnly, language, page, pageSize));

    [HttpPost("words")]
    public async Task<IActionResult> AddWord([FromBody] CreateWordDto dto) =>
        Ok(await _adminService.AddWordAsync(dto));

    [HttpPut("words/{id:int}")]
    public async Task<IActionResult> UpdateWord(int id, [FromBody] UpdateWordDto dto) =>
        Ok(await _adminService.UpdateWordAsync(id, dto));

    [HttpDelete("words/{id:int}")]
    public async Task<IActionResult> DeleteWord(int id)
    {
        await _adminService.DeleteWordAsync(id);
        return Ok(new { Message = "Word deleted successfully." });
    }

    [HttpGet("daily-challenges")]
    public async Task<IActionResult> GetDailyChallenges([FromQuery] DateTime? date = null, [FromQuery] string language = "en") =>
        Ok(await _adminService.GetDailyChallengesAsync((date ?? DateTime.UtcNow).Date, language));

    [HttpPut("daily-challenges")]
    public async Task<IActionResult> SetDailyChallenge([FromBody] SetDailyChallengeDto dto) =>
        Ok(await _adminService.SetDailyChallengeAsync(dto));

    [HttpPost("daily-challenges/generate")]
    public async Task<IActionResult> GenerateDailyChallenges([FromQuery] DateTime? date = null, [FromQuery] string language = "en") =>
        Ok(await _adminService.GenerateDailyChallengesAsync((date ?? DateTime.UtcNow).Date, language));

    [HttpGet("matches")]
    public async Task<IActionResult> GetMatches(
        [FromQuery] MatchStatus? status = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20) =>
        Ok(await _adminService.GetMatchesAsync(status, page, pageSize));

    [HttpPost("matches/{roomCode}/cancel")]
    public async Task<IActionResult> CancelMatch(string roomCode)
    {
        var match = await _adminService.CancelMatchAsync(roomCode);
        var group = MultiplayerHub.GetGroupName(match.RoomCode);
        await _hubContext.Clients.Group(group).SendAsync("MatchFinished", new
        {
            roomCode = match.RoomCode,
            status = match.Status.ToString(),
            winnerId = match.WinnerId,
            isDraw = false,
            correctWord = match.TargetWord
        });
        return Ok(match);
    }
}
