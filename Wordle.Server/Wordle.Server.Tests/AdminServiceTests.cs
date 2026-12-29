namespace Wordle.Server.Tests;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Admin;
using Wordle.Server.Api.Features.Game;

public class AdminServiceTests
{
    private static AdminService CreateSut(WordleDbContext context) =>
        new(context, new DailyChallengeService(context, new GameService()));

    [Fact]
    public async Task UserRoleAndDeletionGuards_EnforceAdminSafetyRules()
    {
        await using var context = TestHelpers.CreateDbContext();
        var admin = new User { Username = "admin", PasswordHash = "hash", Role = UserRole.Admin };
        var player = new User { Username = "player1", PasswordHash = "hash", Role = UserRole.User };
        var anonymized = new User { Username = "deleted_99_abc", PasswordHash = "hash", IsDeleted = true };
        context.Users.AddRange(admin, player, anonymized);
        await context.SaveChangesAsync();

        var sut = CreateSut(context);

        var selfDemoteEx = await Assert.ThrowsAsync<ValidationException>(() =>
            sut.UpdateUserRoleAsync(admin.Id, admin.Id, new UpdateUserRoleDto { Role = UserRole.User }));
        Assert.Equal("CANNOT_DEMOTE_SELF", selfDemoteEx.ErrorCode);

        var selfDeleteEx = await Assert.ThrowsAsync<ValidationException>(() =>
            sut.SoftDeleteUserAsync(admin.Id, admin.Id));
        Assert.Equal("CANNOT_DELETE_SELF", selfDeleteEx.ErrorCode);

        var promoted = await sut.UpdateUserRoleAsync(admin.Id, player.Id, new UpdateUserRoleDto { Role = UserRole.Admin });
        Assert.Equal(UserRole.Admin, promoted.Role);

        var demoted = await sut.UpdateUserRoleAsync(admin.Id, player.Id, new UpdateUserRoleDto { Role = UserRole.User });
        Assert.Equal(UserRole.User, demoted.Role);

        await sut.SoftDeleteUserAsync(admin.Id, player.Id);
        Assert.True(player.IsDeleted);

        var restored = await sut.RestoreUserAsync(player.Id);
        Assert.False(restored.IsDeleted);

        var anonEx = await Assert.ThrowsAsync<ConflictException>(() => sut.RestoreUserAsync(anonymized.Id));
        Assert.Equal("USER_ANONYMIZED", anonEx.ErrorCode);
    }

    [Fact]
    public async Task WordManagement_ValidatesDuplicatesAndBlocksReferencedDeletion()
    {
        await using var context = TestHelpers.CreateDbContext();
        var sut = CreateSut(context);

        var invalidEx = await Assert.ThrowsAsync<ValidationException>(() =>
            sut.AddWordAsync(new CreateWordDto { Text = "A1", Language = "en" }));
        Assert.Equal("INVALID_WORD", invalidEx.ErrorCode);

        var added = await sut.AddWordAsync(new CreateWordDto { Text = " crane ", Language = "EN" });
        Assert.Equal("CRANE", added.Text);
        Assert.Equal(5, added.Length);

        var dupEx = await Assert.ThrowsAsync<ConflictException>(() =>
            sut.AddWordAsync(new CreateWordDto { Text = "crane", Language = "en" }));
        Assert.Equal("WORD_ALREADY_EXISTS", dupEx.ErrorCode);

        context.DailyChallenges.Add(new DailyChallenge
        {
            Date = DateTime.UtcNow.Date,
            Length = 5,
            Language = "en",
            WordId = added.Id
        });
        await context.SaveChangesAsync();

        var inUseEx = await Assert.ThrowsAsync<ConflictException>(() => sut.DeleteWordAsync(added.Id));
        Assert.Equal("WORD_IN_USE", inUseEx.ErrorCode);

        var unused = await sut.AddWordAsync(new CreateWordDto { Text = "SLATE", Language = "en" });
        await sut.DeleteWordAsync(unused.Id);
        Assert.Null(await context.Words.FirstOrDefaultAsync(w => w.Id == unused.Id));
    }

    [Fact]
    public async Task SetDailyChallengeAndCancelMatch_WorkAsExpected()
    {
        await using var context = TestHelpers.CreateDbContext();
        var host = new User { Username = "host", PasswordHash = "hash" };
        var w1 = new Word { Text = "APPLE", Length = 5, Language = "en", IsActive = true };
        var w2 = new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true };
        context.Users.Add(host);
        context.Words.AddRange(w1, w2);
        await context.SaveChangesAsync();

        var targetDate = new DateTime(2026, 12, 19);
        context.DailyChallenges.Add(new DailyChallenge { Date = targetDate, Length = 5, Language = "en", WordId = w1.Id });
        context.MultiplayerMatches.Add(new MultiplayerMatch
        {
            RoomCode = "ABC123",
            HostId = host.Id,
            WordId = w2.Id,
            WordLength = 5,
            Status = MatchStatus.Waiting
        });
        await context.SaveChangesAsync();

        var sut = CreateSut(context);
        var updated = await sut.SetDailyChallengeAsync(new SetDailyChallengeDto
        {
            Date = targetDate,
            Length = 5,
            Language = "en",
            WordText = "crane"
        });
        Assert.Equal("CRANE", updated.WordText);

        var cancelled = await sut.CancelMatchAsync("abc123");
        Assert.Equal(MatchStatus.Cancelled, cancelled.Status);
        Assert.NotNull(cancelled.FinishedAtUtc);

        var conflictEx = await Assert.ThrowsAsync<ConflictException>(() => sut.CancelMatchAsync("ABC123"));
        Assert.Equal("MATCH_ALREADY_FINISHED", conflictEx.ErrorCode);
    }

    [Fact]
    public async Task DashboardAndSeedAdminUser_WorkWithInMemoryDatabase()
    {
        await using var context = TestHelpers.CreateDbContext();

        await DbSeeder.SeedAdminUserAsync(context, null, null, isDevelopment: true, NullLogger.Instance);
        await DbSeeder.SeedAdminUserAsync(context, null, null, isDevelopment: true, NullLogger.Instance);

        var seededAdmin = await context.Users.SingleOrDefaultAsync(u => u.Username == "admin");
        Assert.NotNull(seededAdmin);
        Assert.Equal(UserRole.Admin, seededAdmin!.Role);

        context.Users.Add(new User { Username = "deleted_user", PasswordHash = "hash", IsDeleted = true });
        context.Words.AddRange(
            new Word { Text = "CAT", Length = 3, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false }
        );
        await context.SaveChangesAsync();

        var sut = CreateSut(context);
        var dashboard = await sut.GetDashboardAsync("en");

        Assert.Equal(2, dashboard.TotalUsers);
        Assert.Equal(1, dashboard.ActiveUsers);
        Assert.Equal(1, dashboard.DeletedUsers);
        Assert.Equal(1, dashboard.AdminUsers);
        Assert.Equal(2, dashboard.TotalWords);
        Assert.Equal(6, dashboard.WordsByLength.Count);

        var allUsers = await sut.GetUsersAsync(null, includeDeleted: true, page: 1, pageSize: 10);
        Assert.Equal(2, allUsers.TotalCount);
    }
}
