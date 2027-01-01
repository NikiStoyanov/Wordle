namespace Wordle.Server.Api.Features.Multiplayer;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.SignalR;
using Common;
using Data.Entities;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class MultiplayerController : ApiControllerBase
{
    private readonly MultiplayerService _multiplayerService;
    private readonly IHubContext<MultiplayerHub> _hubContext;

    public MultiplayerController(
        MultiplayerService multiplayerService,
        IHubContext<MultiplayerHub> hubContext)
    {
        _multiplayerService = multiplayerService;
        _hubContext = hubContext;
    }

    [HttpPost("rooms")]
    [EnableRateLimiting("guess")]
    public async Task<IActionResult> CreateRoom([FromBody] CreateMatchDto? dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _multiplayerService.CreateRoomAsync(userId, dto ?? new CreateMatchDto()));
    }

    [HttpPost("rooms/{roomCode}/join")]
    public async Task<IActionResult> JoinRoom(string roomCode)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        var state = await _multiplayerService.JoinRoomAsync(userId, roomCode);
        var group = MultiplayerHub.GetGroupName(state.RoomCode);
        await _hubContext.Clients.Group(group).SendAsync("PlayerJoined", new
        {
            roomCode = state.RoomCode,
            guestId = state.GuestId,
            guestUsername = state.GuestUsername,
            status = state.Status.ToString(),
            startedAtUtc = state.StartedAtUtc
        });

        return Ok(state);
    }

    [HttpGet("rooms/{roomCode}")]
    public async Task<IActionResult> GetMatchState(string roomCode)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _multiplayerService.GetMatchStateAsync(userId, roomCode));
    }

    [HttpPost("rooms/{roomCode}/guess")]
    [EnableRateLimiting("guess")]
    public async Task<IActionResult> SubmitGuess(string roomCode, [FromBody] SubmitMatchGuessDto dto)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        var result = await _multiplayerService.SubmitGuessAsync(userId, roomCode, dto);
        var group = MultiplayerHub.GetGroupName(result.RoomCode);

        await _hubContext.Clients.Group(group).SendAsync("OpponentProgressUpdated", new
        {
            roomCode = result.RoomCode,
            playerId = userId,
            rowStates = result.OpponentRowStates.Select(s => s.ToString()).ToArray(),
            attemptsUsed = result.AttemptsUsed,
            playerFinished = result.PlayerFinished,
            isWon = result.IsWon
        });

        if (result.Status == MatchStatus.Finished)
        {
            await _hubContext.Clients.Group(group).SendAsync("MatchFinished", new
            {
                roomCode = result.RoomCode,
                status = result.Status.ToString(),
                winnerId = result.WinnerId,
                isDraw = result.IsDraw,
                correctWord = result.CorrectWord
            });
        }

        return Ok(result);
    }

    [HttpPost("rooms/{roomCode}/forfeit")]
    public async Task<IActionResult> ForfeitMatch(string roomCode)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        var state = await _multiplayerService.ForfeitMatchAsync(userId, roomCode);
        var group = MultiplayerHub.GetGroupName(state.RoomCode);

        await _hubContext.Clients.Group(group).SendAsync("MatchFinished", new
        {
            roomCode = state.RoomCode,
            status = state.Status.ToString(),
            winnerId = state.WinnerId,
            isDraw = state.IsDraw,
            correctWord = state.CorrectWord
        });

        return Ok(state);
    }

    [HttpGet("history")]
    public async Task<IActionResult> GetHistory([FromQuery] int limit = 20)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        return Ok(await _multiplayerService.GetMatchHistoryAsync(userId, limit));
    }

    [HttpGet("leaderboard")]
    [AllowAnonymous]
    public async Task<IActionResult> GetLeaderboard([FromQuery] int limit = 15) =>
        Ok(await _multiplayerService.GetLeaderboardAsync(limit));

    [HttpPost("rooms/{roomCode}/rematch")]
    public async Task<IActionResult> CreateOrJoinRematch(string roomCode)
    {
        if (!TryGetUserId(out int userId))
            return Unauthorized(new { ErrorCode = "INVALID_TOKEN", Message = "Invalid or missing token claims." });

        var rematchState = await _multiplayerService.CreateOrJoinRematchAsync(userId, roomCode);
        var oldGroup = MultiplayerHub.GetGroupName(roomCode);

        await _hubContext.Clients.Group(oldGroup).SendAsync("RematchCreated", new
        {
            rematchRoomCode = rematchState.RoomCode,
            initiatedByUserId = userId
        });

        return Ok(rematchState);
    }
}
