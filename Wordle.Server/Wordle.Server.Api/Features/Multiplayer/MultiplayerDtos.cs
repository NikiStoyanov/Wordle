namespace Wordle.Server.Api.Features.Multiplayer;

using Data.Entities;
using Features.Game;

public class CreateMatchDto
{
    public int Length { get; set; } = 5;
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; }
}

public class SubmitMatchGuessDto
{
    public string Guess { get; set; } = string.Empty;
}

public class MatchStateDto
{
    public string RoomCode { get; set; } = string.Empty;
    public int WordLength { get; set; } = 5;
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; }
    public MatchStatus Status { get; set; }
    public int HostId { get; set; }
    public string HostUsername { get; set; } = string.Empty;
    public int? GuestId { get; set; }
    public string? GuestUsername { get; set; }
    public int? WinnerId { get; set; }
    public bool IsDraw { get; set; }
    public bool IsCurrentUserHost { get; set; }
    public bool MySolved { get; set; }
    public bool MyFinished { get; set; }
    public List<PreviousGuessDto> MyGuesses { get; set; } = new();
    public List<LetterState[]> OpponentProgress { get; set; } = new();
    public bool OpponentSolved { get; set; }
    public bool OpponentFinished { get; set; }
    public string? CorrectWord { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? FinishedAtUtc { get; set; }
    public string? RematchRoomCode { get; set; }
}

public class MatchGuessResultDto
{
    public string RoomCode { get; set; } = string.Empty;
    public bool IsWon { get; set; }
    public bool PlayerFinished { get; set; }
    public MatchStatus Status { get; set; }
    public int? WinnerId { get; set; }
    public bool IsDraw { get; set; }
    public LetterEvaluationDto[] Evaluations { get; set; } = Array.Empty<LetterEvaluationDto>();
    public LetterState[] OpponentRowStates { get; set; } = Array.Empty<LetterState>();
    public int AttemptsUsed { get; set; }
    public string? CorrectWord { get; set; }
}

public class MatchHistoryItemDto
{
    public string RoomCode { get; set; } = string.Empty;
    public int WordLength { get; set; }
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; }
    public MatchStatus Status { get; set; }
    public string OpponentUsername { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty; // "Won", "Lost", "Draw", "Cancelled"
    public string? TargetWord { get; set; }
    public int MyAttempts { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? FinishedAtUtc { get; set; }
}

public class LeaderboardEntryDto
{
    public int Rank { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public int MatchesPlayed { get; set; }
    public int Wins { get; set; }
    public int Draws { get; set; }
    public int Losses { get; set; }
    public double WinRate { get; set; }
}
