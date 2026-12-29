namespace Wordle.Server.Tests;

using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Game;

public class PracticeServiceTests
{
    [Fact]
    public async Task StartPracticeAsync_ValidLength_CreatesSessionWithoutExposingWord()
    {
        await using var context = TestHelpers.CreateDbContext();
        context.Words.Add(new Word { Text = "APPLE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true });
        await context.SaveChangesAsync();

        var sut = new PracticeService(context, new GameService());
        var status = await sut.StartPracticeAsync(null, new StartPracticeDto { Length = 5, HardMode = true });

        Assert.NotEqual(Guid.Empty, status.SessionId);
        Assert.Equal(5, status.WordLength);
        Assert.True(status.HardMode);
        Assert.Null(status.CorrectWord);
    }

    [Fact]
    public async Task SubmitGuessAsync_WinRevealsWordAndMarksGameOver()
    {
        await using var context = TestHelpers.CreateDbContext();
        var word = new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true };
        context.Words.Add(word);
        await context.SaveChangesAsync();

        var sut = new PracticeService(context, new GameService());
        var started = await sut.StartPracticeAsync(null, new StartPracticeDto { Length = 5 });
        var result = await sut.SubmitGuessAsync(started.SessionId, new SubmitPracticeGuessDto { Guess = "CRANE" });

        Assert.True(result.IsWon);
        Assert.True(result.IsGameOver);
        Assert.Equal("CRANE", result.CorrectWord);
        Assert.Equal(1, result.AttemptsUsed);
    }

    [Fact]
    public async Task SubmitGuessAsync_HardModeViolation_ThrowsValidationException()
    {
        await using var context = TestHelpers.CreateDbContext();
        var target = new Word { Text = "CRATE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true };
        context.Words.AddRange(
            target,
            new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false },
            new Word { Text = "STARE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false }
        );
        await context.SaveChangesAsync();

        var sessionId = Guid.NewGuid();
        context.PracticeGames.Add(new PracticeGame
        {
            PublicId = sessionId,
            WordId = target.Id,
            WordLength = 5,
            Language = "en",
            HardMode = true,
            GuessesState = "[\"CRANE\"]",
            AttemptsCount = 1
        });
        await context.SaveChangesAsync();

        var sut = new PracticeService(context, new GameService());
        var ex = await Assert.ThrowsAsync<ValidationException>(() =>
            sut.SubmitGuessAsync(sessionId, new SubmitPracticeGuessDto { Guess = "STARE" }));

        Assert.Equal("HARD_MODE_POSITION_REQUIRED", ex.ErrorCode);
    }
}
