namespace Wordle.Server.Api.Data.Entities;

public class Word
{
    public int Id { get; set; }
    public string Text { get; set; } = string.Empty;
    public int Length { get; set; }
    public string Language { get; set; } = "en";
    public bool IsActive { get; set; } = true;
    public bool IsAnswerCandidate { get; set; } = true;
}
