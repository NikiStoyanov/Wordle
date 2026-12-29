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
}
