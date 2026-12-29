namespace Wordle.Server.Tests;

using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Game;

public class DailyChallengeServiceTests
{
    private static DailyChallengeService CreateSut(WordleDbContext context) => new(context, new GameService());

    private static async Task<(User User, DailyChallenge Challenge)> SeedUserAndChallengeAsync(
        WordleDbContext context,
        string wordText = "APPLE",
        int length = 5,
        DateTime? date = null)
    {
        var user = new User { Username = "testuser", PasswordHash = "hash" };
        var word = new Word { Text = wordText, Length = length, Language = "en", IsActive = true, IsAnswerCandidate = true };
        context.Users.Add(user);
        context.Words.Add(word);
        await context.SaveChangesAsync();

        var challenge = new DailyChallenge
        {
            Date = (date ?? DateTime.UtcNow).Date,
            Length = length,
            Language = "en",
            WordId = word.Id,
            Word = word
        };
        context.DailyChallenges.Add(challenge);
        await context.SaveChangesAsync();

        return (user, challenge);
    }

    [Fact]
    public async Task SubmitGuessAsync_WhenWonAndYesterdayWonForSameLength_IncrementsPerLengthStreak()
    {
        await using var context = TestHelpers.CreateDbContext();
        var today = DateTime.UtcNow.Date;
        var yesterday = today.AddDays(-1);
        var (user, _) = await SeedUserAndChallengeAsync(context, "APPLE", 5, today);

        context.UserWordStats.Add(new UserWordStats
        {
            UserId = user.Id,
            WordLength = 5,
            Language = "en",
            CurrentStreak = 3,
            MaxStreak = 5,
            TotalGamesPlayed = 10,
            TotalGamesWon = 8,
            LastWonDateUtc = yesterday
        });
        await context.SaveChangesAsync();

        var result = await CreateSut(context).SubmitGuessAsync(user.Id, "APPLE", 5);

        Assert.True(result.IsWon);
        Assert.True(result.IsGameOver);
        Assert.Equal("APPLE", result.CorrectWord);
        Assert.Equal(4, result.Stats?.CurrentStreak);
        Assert.Equal(5, result.Stats?.MaxStreak);
        Assert.Equal(11, result.Stats?.TotalGamesPlayed);
        Assert.Equal(9, result.Stats?.TotalGamesWon);
    }

    [Fact]
    public async Task SubmitGuessAsync_WhenWonOnLength6_DoesNotAlterLength5Streak()
    {
        await using var context = TestHelpers.CreateDbContext();
        var today = DateTime.UtcNow.Date;
        var (user, _) = await SeedUserAndChallengeAsync(context, "PLANET", 6, today);

        var stats5 = new UserWordStats
        {
            UserId = user.Id,
            WordLength = 5,
            Language = "en",
            CurrentStreak = 7,
            MaxStreak = 7,
            LastWonDateUtc = today.AddDays(-1)
        };
        context.UserWordStats.Add(stats5);
        await context.SaveChangesAsync();

        var result = await CreateSut(context).SubmitGuessAsync(user.Id, "PLANET", 6);

        Assert.True(result.IsWon);
        Assert.Equal(1, result.Stats?.CurrentStreak);
        Assert.Equal(7, stats5.CurrentStreak);
    }

    [Fact]
    public async Task SubmitGuessAsync_WhenLostAtAttempt6_ResetsStreakToZero()
    {
        await using var context = TestHelpers.CreateDbContext();
        var today = DateTime.UtcNow.Date;
        var (user, challenge) = await SeedUserAndChallengeAsync(context, "APPLE", 5, today);
        context.Words.Add(new Word { Text = "WATER", Length = 5, Language = "en", IsActive = true });
        context.UserWordStats.Add(new UserWordStats
        {
            UserId = user.Id,
            WordLength = 5,
            Language = "en",
            CurrentStreak = 4,
            MaxStreak = 6,
            TotalGamesPlayed = 10,
            TotalGamesWon = 8,
            LastWonDateUtc = today.AddDays(-1)
        });
        context.UserDailyAttempts.Add(new UserDailyAttempt
        {
            UserId = user.Id,
            DailyChallengeId = challenge.Id,
            AttemptsCount = 5,
            IsSolved = false,
            GuessesState = JsonSerializer.Serialize(new List<string> { "PLANT", "CRANE", "GHOST", "TIGER", "LEMON" })
        });
        await context.SaveChangesAsync();

        var result = await CreateSut(context).SubmitGuessAsync(user.Id, "WATER", 5);

        Assert.False(result.IsWon);
        Assert.True(result.IsGameOver);
        Assert.Equal(6, result.AttemptsUsed);
        Assert.Equal(0, result.Stats?.CurrentStreak);
        Assert.Equal("APPLE", result.CorrectWord);
    }

    [Fact]
    public async Task SubmitGuessAsync_ValidatesLengthDictionarySolvedAndMaxAttempts()
    {
        await using var context = TestHelpers.CreateDbContext();
        var (user, challenge) = await SeedUserAndChallengeAsync(context, "APPLE", 5);
        var sut = CreateSut(context);

        var lenEx = await Assert.ThrowsAsync<ValidationException>(() => sut.SubmitGuessAsync(user.Id, "FOUR", 5));
        Assert.Equal("WORD_LENGTH_MISMATCH", lenEx.ErrorCode);

        var dictEx = await Assert.ThrowsAsync<ValidationException>(() => sut.SubmitGuessAsync(user.Id, "ZZZZZ", 5));
        Assert.Equal("WORD_NOT_IN_DICTIONARY", dictEx.ErrorCode);

        await sut.SubmitGuessAsync(user.Id, "APPLE", 5);
        var solvedEx = await Assert.ThrowsAsync<ConflictException>(() => sut.SubmitGuessAsync(user.Id, "APPLE", 5));
        Assert.Equal("CHALLENGE_ALREADY_SOLVED", solvedEx.ErrorCode);

        var attempt = await context.UserDailyAttempts.SingleAsync(a => a.DailyChallengeId == challenge.Id);
        attempt.IsSolved = false;
        attempt.AttemptsCount = 6;
        await context.SaveChangesAsync();

        var maxEx = await Assert.ThrowsAsync<ConflictException>(() => sut.SubmitGuessAsync(user.Id, "APPLE", 5));
        Assert.Equal("MAX_ATTEMPTS_EXCEEDED", maxEx.ErrorCode);
    }

    [Fact]
    public async Task GetTodayChallengeStatusAsync_LapsedStreakReportsZeroWithoutMutatingDb()
    {
        await using var context = TestHelpers.CreateDbContext();
        var today = DateTime.UtcNow.Date;
        var (user, _) = await SeedUserAndChallengeAsync(context, "APPLE", 5, today);
        var stats = new UserWordStats
        {
            UserId = user.Id,
            WordLength = 5,
            Language = "en",
            CurrentStreak = 5,
            MaxStreak = 5,
            LastWonDateUtc = today.AddDays(-2)
        };
        context.UserWordStats.Add(stats);
        await context.SaveChangesAsync();

        var status = await CreateSut(context).GetTodayChallengeStatusAsync(user.Id, 5);

        Assert.False(status.HasPlayed);
        Assert.Null(status.CorrectWord);
        Assert.Equal(0, status.Stats.CurrentStreak);
        Assert.Equal(5, status.Stats.MaxStreak);
        Assert.Equal(5, stats.CurrentStreak);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(9)]
    public async Task GetTodayChallengeStatusAsync_InvalidLength_ThrowsValidationException(int invalidLength)
    {
        await using var context = TestHelpers.CreateDbContext();
        var ex = await Assert.ThrowsAsync<ValidationException>(() =>
            CreateSut(context).GetTodayChallengeStatusAsync(1, invalidLength));
        Assert.Equal("INVALID_WORD_LENGTH", ex.ErrorCode);
    }

    [Fact]
    public async Task EnsureDailyChallengesAsync_CreatesChallengesForLengths3To8()
    {
        await using var context = TestHelpers.CreateDbContext();
        context.Words.AddRange(
            new Word { Text = "CAT", Length = 3, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "PLAY", Length = 4, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "PLANET", Length = 6, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "CABINET", Length = 7, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "KEYBOARD", Length = 8, Language = "en", IsActive = true, IsAnswerCandidate = true }
        );
        await context.SaveChangesAsync();

        var today = DateTime.UtcNow.Date;
        await CreateSut(context).EnsureDailyChallengesAsync(today);

        var created = await context.DailyChallenges.Where(c => c.Date == today).ToListAsync();
        Assert.Equal(6, created.Count);
        Assert.Equal(new[] { 3, 4, 5, 6, 7, 8 }, created.Select(c => c.Length).OrderBy(x => x).ToArray());
    }
}
