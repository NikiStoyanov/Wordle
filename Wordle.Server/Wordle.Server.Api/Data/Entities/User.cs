namespace Wordle.Server.Api.Data.Entities;

public class User
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.User;
    public int CurrentStreak { get; set; }
    public int MaxStreak { get; set; }
    public int TotalGamesPlayed { get; set; }
    public int TotalGamesWon { get; set; }
    public string PreferredLanguage { get; set; } = "en";
    public bool IsDeleted { get; set; } = false;
    public ICollection<UserWordStats> WordStats { get; set; } = new List<UserWordStats>();
}
