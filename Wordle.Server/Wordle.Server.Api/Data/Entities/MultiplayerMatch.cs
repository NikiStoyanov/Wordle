namespace Wordle.Server.Api.Data.Entities;

public class MultiplayerMatch
{
    public int Id { get; set; }
    public string RoomCode { get; set; } = string.Empty;
    public int HostId { get; set; }
    public User Host { get; set; } = null!;
    public int? GuestId { get; set; }
    public User? Guest { get; set; }
    public int WordId { get; set; }
    public Word Word { get; set; } = null!;
    public int WordLength { get; set; } = 5;
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; }
    public int? WinnerId { get; set; }
    public MatchStatus Status { get; set; } = MatchStatus.Waiting;
    public string HostGuessesState { get; set; } = "[]";
    public string GuestGuessesState { get; set; } = "[]";
    public int HostAttemptsCount { get; set; }
    public int GuestAttemptsCount { get; set; }
    public bool HostSolved { get; set; }
    public bool GuestSolved { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? FinishedAtUtc { get; set; }
    public string? RematchRoomCode { get; set; }
}
