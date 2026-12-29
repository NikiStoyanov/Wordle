namespace Wordle.Server.Api.Data.Entities;

public class UserWordStats
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int WordLength { get; set; }
    public string Language { get; set; } = "en";
    public int CurrentStreak { get; set; }
    public int MaxStreak { get; set; }
    public int TotalGamesPlayed { get; set; }
    public int TotalGamesWon { get; set; }
    public DateTime? LastWonDateUtc { get; set; }
    public DateTime? LastPlayedDateUtc { get; set; }
}
