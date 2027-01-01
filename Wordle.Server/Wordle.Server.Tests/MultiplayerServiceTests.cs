namespace Wordle.Server.Tests;

using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Game;
using Wordle.Server.Api.Features.Multiplayer;

public class MultiplayerServiceTests
{
    [Fact]
    public async Task CreateJoinGuessAndUnauthorized_WorkEndToEnd()
    {
        await using var context = TestHelpers.CreateDbContext();
        var host = new User { Username = "host", PasswordHash = "hash" };
        var guest = new User { Username = "guest", PasswordHash = "hash" };
        var intruder = new User { Username = "intruder", PasswordHash = "hash" };
        var word = new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true };
        var guessWord = new Word { Text = "CRATE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false };
        context.Users.AddRange(host, guest, intruder);
        context.Words.AddRange(word, guessWord);
        await context.SaveChangesAsync();

        var sut = new MultiplayerService(context, new GameService());

        var created = await sut.CreateRoomAsync(host.Id, new CreateMatchDto { Length = 5 });
        Assert.Equal(6, created.RoomCode.Length);
        Assert.Equal(MatchStatus.Waiting, created.Status);
        Assert.Null(created.CorrectWord);

        var joined = await sut.JoinRoomAsync(guest.Id, created.RoomCode.ToLowerInvariant());
        Assert.Equal(MatchStatus.InProgress, joined.Status);
        Assert.Equal(guest.Id, joined.GuestId);

        await Assert.ThrowsAsync<AuthenticationException>(() =>
            sut.GetMatchStateAsync(intruder.Id, created.RoomCode));

        await sut.SubmitGuessAsync(host.Id, created.RoomCode, new SubmitMatchGuessDto { Guess = "CRATE" });
        var guestView = await sut.GetMatchStateAsync(guest.Id, created.RoomCode);
        Assert.Empty(guestView.MyGuesses);
        Assert.Single(guestView.OpponentProgress);
        Assert.Equal(LetterState.Correct, guestView.OpponentProgress[0][0]);
        Assert.Equal(LetterState.Absent, guestView.OpponentProgress[0][3]);

        var winningGuess = await sut.SubmitGuessAsync(guest.Id, created.RoomCode, new SubmitMatchGuessDto { Guess = "CRANE" });
        Assert.True(winningGuess.IsWon);
        Assert.Equal(MatchStatus.Finished, winningGuess.Status);
        Assert.Equal(guest.Id, winningGuess.WinnerId);
        Assert.Equal("CRANE", winningGuess.CorrectWord);
    }

    [Fact]
    public async Task HardMode_RejectsGuessMissingRevealedHint_AndCarriesOverToRematch()
    {
        await using var context = TestHelpers.CreateDbContext();
        var host = new User { Username = "host", PasswordHash = "hash" };
        var guest = new User { Username = "guest", PasswordHash = "hash" };
        context.Users.AddRange(host, guest);
        context.Words.AddRange(
            new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "CRATE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false },
            new Word { Text = "SLUMP", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false }
        );
        await context.SaveChangesAsync();

        var sut = new MultiplayerService(context, new GameService());

        var room = await sut.CreateRoomAsync(host.Id, new CreateMatchDto { Length = 5, HardMode = true });
        Assert.True(room.HardMode);
        await sut.JoinRoomAsync(guest.Id, room.RoomCode);

        // First guess reveals C, R, A, E in positions 0, 1, 2, 4
        await sut.SubmitGuessAsync(host.Id, room.RoomCode, new SubmitMatchGuessDto { Guess = "CRATE" });

        // Second guess ignores revealed positions -> rejected by Hard Mode
        var ex = await Assert.ThrowsAsync<ValidationException>(() =>
            sut.SubmitGuessAsync(host.Id, room.RoomCode, new SubmitMatchGuessDto { Guess = "SLUMP" }));
        Assert.Equal("HARD_MODE_POSITION_REQUIRED", ex.ErrorCode);

        // Finish match and verify rematch preserves HardMode = true
        await sut.SubmitGuessAsync(host.Id, room.RoomCode, new SubmitMatchGuessDto { Guess = "CRANE" });
        var rematch = await sut.CreateOrJoinRematchAsync(host.Id, room.RoomCode);
        Assert.True(rematch.HardMode);
    }

    [Fact]
    public async Task HistoryAndLeaderboard_ReturnAccurateResultsAndRankings()
    {
        await using var context = TestHelpers.CreateDbContext();
        var alice = new User { Username = "alice", PasswordHash = "hash" };
        var bob = new User { Username = "bob", PasswordHash = "hash" };
        context.Users.AddRange(alice, bob);
        context.Words.Add(new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true });
        await context.SaveChangesAsync();

        var sut = new MultiplayerService(context, new GameService());

        var room = await sut.CreateRoomAsync(alice.Id, new CreateMatchDto { Length = 5, Language = "en" });
        await sut.JoinRoomAsync(bob.Id, room.RoomCode);
        await sut.SubmitGuessAsync(alice.Id, room.RoomCode, new SubmitMatchGuessDto { Guess = "CRANE" });

        var aliceHistory = await sut.GetMatchHistoryAsync(alice.Id);
        Assert.Single(aliceHistory);
        Assert.Equal("Won", aliceHistory[0].Result);
        Assert.Equal("bob", aliceHistory[0].OpponentUsername);
        Assert.Equal("CRANE", aliceHistory[0].TargetWord);

        var bobHistory = await sut.GetMatchHistoryAsync(bob.Id);
        Assert.Single(bobHistory);
        Assert.Equal("Lost", bobHistory[0].Result);

        var leaderboard = await sut.GetLeaderboardAsync();
        Assert.Equal(2, leaderboard.Count);
        Assert.Equal("alice", leaderboard[0].Username);
        Assert.Equal(1, leaderboard[0].Rank);
        Assert.Equal(1, leaderboard[0].Wins);
        Assert.Equal(100.0, leaderboard[0].WinRate);
        Assert.Equal("bob", leaderboard[1].Username);
        Assert.Equal(0, leaderboard[1].Wins);
        Assert.Equal(1, leaderboard[1].Losses);
    }
}
