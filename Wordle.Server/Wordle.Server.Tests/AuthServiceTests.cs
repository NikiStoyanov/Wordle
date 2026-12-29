namespace Wordle.Server.Tests;

using Microsoft.EntityFrameworkCore;
using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Auth;

public class AuthServiceTests
{
    private static AuthService CreateSut(WordleDbContext context) =>
        new(context, TestHelpers.CreateTokenService());

    [Fact]
    public async Task RegisterAsync_ValidUsernameAndPassword_CreatesUserAndReturnsToken()
    {
        await using var context = TestHelpers.CreateDbContext();
        var token = await CreateSut(context).RegisterAsync(new RegisterDto
        {
            Username = "newuser",
            Password = "password123"
        });

        Assert.False(string.IsNullOrWhiteSpace(token));
        var saved = await context.Users.SingleAsync(u => u.Username == "newuser");
        Assert.True(BCrypt.Net.BCrypt.Verify("password123", saved.PasswordHash));
    }

    [Fact]
    public async Task RegisterAsync_ExistingUsername_ThrowsConflictException()
    {
        await using var context = TestHelpers.CreateDbContext();
        context.Users.Add(new User { Username = "existinguser", PasswordHash = "hash" });
        await context.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<ConflictException>(() =>
            CreateSut(context).RegisterAsync(new RegisterDto { Username = "existinguser", Password = "password123" }));

        Assert.Equal("USERNAME_TAKEN", ex.ErrorCode);
    }

    [Fact]
    public async Task LoginAsync_ValidAndInvalidCredentials()
    {
        await using var context = TestHelpers.CreateDbContext();
        var sut = CreateSut(context);
        await sut.RegisterAsync(new RegisterDto { Username = "player1", Password = "password123" });

        var token = await sut.LoginAsync(new LoginDto { Username = "player1", Password = "password123" });
        Assert.False(string.IsNullOrWhiteSpace(token));

        var ex = await Assert.ThrowsAsync<AuthenticationException>(() =>
            sut.LoginAsync(new LoginDto { Username = "player1", Password = "wrongpassword" }));
        Assert.Equal("INVALID_CREDENTIALS", ex.ErrorCode);
    }

    [Fact]
    public async Task UpdateUsernameAndChangePassword_WorkAndValidateCurrentPassword()
    {
        await using var context = TestHelpers.CreateDbContext();
        var user = new User
        {
            Username = "oldname",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("oldpassword123")
        };
        context.Users.Add(user);
        await context.SaveChangesAsync();

        var sut = CreateSut(context);
        var newToken = await sut.UpdateUsernameAsync(user.Id, new UpdateUsernameDto { Username = "newname" });
        Assert.False(string.IsNullOrWhiteSpace(newToken));
        Assert.Equal("newname", user.Username);

        var wrongPassEx = await Assert.ThrowsAsync<ValidationException>(() =>
            sut.ChangePasswordAsync(user.Id, new ChangePasswordDto
            {
                CurrentPassword = "wrongpassword",
                NewPassword = "newpassword456"
            }));
        Assert.Equal("INVALID_CURRENT_PASSWORD", wrongPassEx.ErrorCode);

        await sut.ChangePasswordAsync(user.Id, new ChangePasswordDto
        {
            CurrentPassword = "oldpassword123",
            NewPassword = "newpassword456"
        });
        Assert.True(BCrypt.Net.BCrypt.Verify("newpassword456", user.PasswordHash));
    }

    [Fact]
    public async Task DeleteAccountAsync_MarksDeletedAndAnonymizes()
    {
        await using var context = TestHelpers.CreateDbContext();
        var user = new User
        {
            Username = "alice",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("mysecretpass")
        };
        context.Users.Add(user);
        await context.SaveChangesAsync();

        await CreateSut(context).DeleteAccountAsync(user.Id, new DeleteAccountDto { Password = "mysecretpass" });

        Assert.True(user.IsDeleted);
        Assert.StartsWith($"deleted_{user.Id}_", user.Username);
    }

    [Fact]
    public async Task GetCurrentUserAsync_IncludesPerLengthStats3To8()
    {
        await using var context = TestHelpers.CreateDbContext();
        var today = DateTime.UtcNow.Date;
        var user = new User { Username = "testuser", PasswordHash = "hash" };
        context.Users.Add(user);
        await context.SaveChangesAsync();

        context.UserWordStats.AddRange(
            new UserWordStats { UserId = user.Id, WordLength = 5, Language = "en", CurrentStreak = 3, MaxStreak = 5, TotalGamesPlayed = 10, TotalGamesWon = 8, LastWonDateUtc = today },
            new UserWordStats { UserId = user.Id, WordLength = 6, Language = "en", CurrentStreak = 2, MaxStreak = 2, TotalGamesPlayed = 4, TotalGamesWon = 3, LastWonDateUtc = today.AddDays(-1) }
        );
        await context.SaveChangesAsync();

        var result = await CreateSut(context).GetCurrentUserAsync(user.Id);

        Assert.Equal(6, result.StatsByLength.Count);
        Assert.Equal(3, result.CurrentStreak);
        Assert.Equal(5, result.MaxStreak);
        Assert.Equal(14, result.TotalGamesPlayed);
        Assert.Equal(11, result.TotalGamesWon);
    }
}
