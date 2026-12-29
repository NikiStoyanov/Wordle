namespace Wordle.Server.Api.Data.Entities;

public class PracticeGame
{
    public int Id { get; set; }
    public Guid PublicId { get; set; }
    public int? UserId { get; set; }
    public User? User { get; set; }
    public int WordId { get; set; }
    public Word Word { get; set; } = null!;
    public int WordLength { get; set; }
    public string Language { get; set; } = "en";
    public bool HardMode { get; set; }
    public string GuessesState { get; set; } = "[]";
    public int AttemptsCount { get; set; }
    public bool IsSolved { get; set; }
    public bool IsGameOver { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
