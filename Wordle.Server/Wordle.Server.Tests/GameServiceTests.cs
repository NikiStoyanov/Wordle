namespace Wordle.Server.Tests;

using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Game;

public class GameServiceTests
{
    private readonly GameService _sut = new();

    [Fact]
    public void EvaluateGuess_AllCorrect_ReturnsIsWonTrue()
    {
        var result = _sut.EvaluateGuess("apple", "APPLE");

        Assert.True(result.IsWon);
        Assert.Equal(5, result.Evaluations.Length);
        Assert.All(result.Evaluations, e => Assert.Equal(LetterState.Correct, e.State));
    }

    [Fact]
    public void EvaluateGuess_DuplicateLettersInGuess_HandlesExactCountsCorrectly()
    {
        var result = _sut.EvaluateGuess("SPEED", "CRANE");

        Assert.False(result.IsWon);
        Assert.Equal(LetterState.Absent, result.Evaluations[0].State);
        Assert.Equal(LetterState.Absent, result.Evaluations[1].State);
        Assert.Equal(LetterState.Present, result.Evaluations[2].State);
        Assert.Equal(LetterState.Absent, result.Evaluations[3].State);
        Assert.Equal(LetterState.Absent, result.Evaluations[4].State);
    }

    [Fact]
    public void EvaluateGuess_CorrectOverridesEarlierPresentForDuplicateLetter()
    {
        var result = _sut.EvaluateGuess("POPPY", "APPLE");

        Assert.False(result.IsWon);
        Assert.Equal(LetterState.Present, result.Evaluations[0].State);
        Assert.Equal(LetterState.Absent, result.Evaluations[1].State);
        Assert.Equal(LetterState.Correct, result.Evaluations[2].State);
        Assert.Equal(LetterState.Absent, result.Evaluations[3].State);
        Assert.Equal(LetterState.Absent, result.Evaluations[4].State);
    }

    [Theory]
    [InlineData("CAT", "BAT")]
    [InlineData("PLANET", "PLANET")]
    [InlineData("KEYBOARD", "KEYSTONE")]
    public void EvaluateGuess_SupportsLengths3To8(string guess, string target)
    {
        var result = _sut.EvaluateGuess(guess, target);

        Assert.Equal(target.Length, result.Evaluations.Length);
        Assert.Equal(guess == target, result.IsWon);
    }

    [Fact]
    public void EvaluateGuess_LengthMismatch_ThrowsValidationException()
    {
        var ex = Assert.Throws<ValidationException>(() => _sut.EvaluateGuess("FOUR", "APPLE"));

        Assert.Equal("WORD_LENGTH_MISMATCH", ex.ErrorCode);
        Assert.Contains("does not match", ex.Message);
    }

    [Fact]
    public void ValidateHardMode_MissingGreenLetterAtPosition_ThrowsHardModePositionRequired()
    {
        var ex = Assert.Throws<ValidationException>(() =>
            _sut.ValidateHardMode("STARE", new[] { "CRANE" }, "CRATE"));

        Assert.Equal("HARD_MODE_POSITION_REQUIRED", ex.ErrorCode);
        Assert.Equal("1st letter must be C.", ex.Message);
    }

    [Fact]
    public void ValidateHardMode_MissingYellowLetter_ThrowsHardModeLetterRequired()
    {
        var ex = Assert.Throws<ValidationException>(() =>
            _sut.ValidateHardMode("GHOST", new[] { "CRANE" }, "LEMON"));

        Assert.Equal("HARD_MODE_LETTER_REQUIRED", ex.ErrorCode);
        Assert.Equal("Guess must contain N.", ex.Message);
    }

    [Fact]
    public void ValidateHardMode_AllCluesRespected_Succeeds()
    {
        _sut.ValidateHardMode("CRATE", new[] { "CRANE" }, "CRATE");
    }
}
