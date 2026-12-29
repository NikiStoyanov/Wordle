namespace Wordle.Server.Api.Features.Multiplayer;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

[Authorize]
public class MultiplayerHub : Hub
{
    public async Task JoinMatchGroup(string roomCode)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, GetGroupName(roomCode));
    }

    public async Task LeaveMatchGroup(string roomCode)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetGroupName(roomCode));
    }

    public static string GetGroupName(string roomCode) => $"match_{roomCode.Trim().ToUpperInvariant()}";
}
