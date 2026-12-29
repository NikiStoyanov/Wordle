namespace Wordle.Server.Api.Features.Admin;

using System.ComponentModel.DataAnnotations;
using Data.Entities;

public class PagedResultDto<T>
{
    public List<T> Items { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages => PageSize > 0 ? (int)Math.Ceiling((double)TotalCount / PageSize) : 0;
}

public class WordLengthBreakdownDto
{
    public int Length { get; set; }
    public int TotalWords { get; set; }
    public int ActiveWords { get; set; }
    public int AnswerCandidates { get; set; }
}

public class AdminDashboardDto
{
    public int TotalUsers { get; set; }
    public int ActiveUsers { get; set; }
    public int DeletedUsers { get; set; }
    public int AdminUsers { get; set; }
    public int TotalWords { get; set; }
    public int ActiveWords { get; set; }
    public int AnswerCandidateWords { get; set; }
    public int TotalDailyAttempts { get; set; }
    public int TotalPracticeGames { get; set; }
    public int ActiveMultiplayerMatches { get; set; }
    public int TotalMultiplayerMatches { get; set; }
    public List<WordLengthBreakdownDto> WordsByLength { get; set; } = new();
}

public class AdminUserDto
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public bool IsDeleted { get; set; }
    public int TotalGamesPlayed { get; set; }
    public int TotalGamesWon { get; set; }
    public int MaxStreak { get; set; }
}

public class UpdateUserRoleDto
{
    public UserRole Role { get; set; }
}

public class AdminWordDto
{
    public int Id { get; set; }
    public string Text { get; set; } = string.Empty;
    public int Length { get; set; }
    public string Language { get; set; } = "en";
    public bool IsActive { get; set; }
    public bool IsAnswerCandidate { get; set; }
}

public class CreateWordDto
{
    [Required(ErrorMessage = "Word text is required.")]
    [StringLength(8, MinimumLength = 3, ErrorMessage = "Word must be between 3 and 8 letters.")]
    public string Text { get; set; } = string.Empty;

    public string Language { get; set; } = "en";
    public bool IsActive { get; set; } = true;
    public bool IsAnswerCandidate { get; set; } = true;
}

public class UpdateWordDto
{
    public bool IsActive { get; set; }
    public bool IsAnswerCandidate { get; set; }
}

public class AdminDailyChallengeDto
{
    public int Id { get; set; }
    public DateTime Date { get; set; }
    public int Length { get; set; }
    public string Language { get; set; } = "en";
    public int WordId { get; set; }
    public string WordText { get; set; } = string.Empty;
    public int AttemptsCount { get; set; }
    public int SolvedCount { get; set; }
}

public class SetDailyChallengeDto
{
    [Required]
    public DateTime Date { get; set; }

    [Range(3, 8, ErrorMessage = "Word length must be between 3 and 8.")]
    public int Length { get; set; } = 5;

    public string Language { get; set; } = "en";

    [Required(ErrorMessage = "Word text is required.")]
    public string WordText { get; set; } = string.Empty;
}

public class AdminMatchDto
{
    public string RoomCode { get; set; } = string.Empty;
    public int WordLength { get; set; }
    public string Language { get; set; } = "en";
    public MatchStatus Status { get; set; }
    public string HostUsername { get; set; } = string.Empty;
    public string? GuestUsername { get; set; }
    public string TargetWord { get; set; } = string.Empty;
    public int? WinnerId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? FinishedAtUtc { get; set; }
}
