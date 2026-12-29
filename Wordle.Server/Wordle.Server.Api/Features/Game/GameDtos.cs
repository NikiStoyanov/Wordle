namespace Wordle.Server.Api.Features.Game;

using Data.Entities;

public class LetterEvaluationDto
{
    public char Letter { get; set; }
    public LetterState State { get; set; }

    public LetterEvaluationDto(char letter, LetterState state)
    {
        Letter = letter;
        State = state;
    }
}

public class GuessResultDto
{
    public bool IsWon { get; set; }
    public LetterEvaluationDto[] Evaluations { get; set; } = Array.Empty<LetterEvaluationDto>();
}

public class PreviousGuessDto
{
    public string Guess { get; set; } = string.Empty;
    public LetterEvaluationDto[] Evaluations { get; set; } = Array.Empty<LetterEvaluationDto>();
}

public class SubmitGuessDto
{
    public string Guess { get; set; } = string.Empty;
    public int? Length { get; set; }
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; } = false;
}

public class SubmitGuestGuessDto
{
    public string Guess { get; set; } = string.Empty;
    public int? Length { get; set; }
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; } = false;
    public List<string> PreviousGuesses { get; set; } = new();
}

public class UserStatsDto
{
    public int WordLength { get; set; } = 5;
    public string Language { get; set; } = "en";
    public int CurrentStreak { get; set; }
    public int MaxStreak { get; set; }
    public int TotalGamesPlayed { get; set; }
    public int TotalGamesWon { get; set; }
    public double WinPercentage { get; set; }
    public Dictionary<int, int> GuessDistribution { get; set; } = new();
}

public class DailyChallengeStatusDto
{
    public DateTime Date { get; set; }
    public int WordLength { get; set; } = 5;
    public string Language { get; set; } = "en";
    public bool HasPlayed { get; set; }
    public bool IsSolved { get; set; }
    public bool IsGameOver { get; set; }
    public int AttemptsUsed { get; set; }
    public List<PreviousGuessDto> PreviousGuesses { get; set; } = new();
    public string? CorrectWord { get; set; }
    public UserStatsDto Stats { get; set; } = new();
    public DateTime NextChallengeUtc { get; set; }
}

public class DailyChallengeResultDto
{
    public bool IsWon { get; set; }
    public bool IsGameOver { get; set; }
    public int WordLength { get; set; } = 5;
    public string Language { get; set; } = "en";
    public string? CorrectWord { get; set; }
    public LetterEvaluationDto[] Evaluations { get; set; } = Array.Empty<LetterEvaluationDto>();
    public int AttemptsUsed { get; set; }
    public UserStatsDto? Stats { get; set; }
}

public class StartPracticeDto
{
    public int Length { get; set; } = 5;
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; } = false;
}

public class SubmitPracticeGuessDto
{
    public string Guess { get; set; } = string.Empty;
    public bool? HardMode { get; set; }
}

public class PracticeGameStatusDto
{
    public Guid SessionId { get; set; }
    public int WordLength { get; set; }
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; }
    public bool IsSolved { get; set; }
    public bool IsGameOver { get; set; }
    public int AttemptsUsed { get; set; }
    public List<PreviousGuessDto> PreviousGuesses { get; set; } = new();
    public string? CorrectWord { get; set; }
}

public class PracticeGuessResultDto
{
    public Guid SessionId { get; set; }
    public bool IsWon { get; set; }
    public bool IsGameOver { get; set; }
    public int WordLength { get; set; }
    public string Language { get; set; } = "en";
    public string? CorrectWord { get; set; }
    public LetterEvaluationDto[] Evaluations { get; set; } = Array.Empty<LetterEvaluationDto>();
    public int AttemptsUsed { get; set; }
}
