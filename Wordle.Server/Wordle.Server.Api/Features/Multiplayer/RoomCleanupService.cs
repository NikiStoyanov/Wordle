namespace Wordle.Server.Api.Features.Multiplayer;

using Microsoft.EntityFrameworkCore;
using Data;
using Data.Entities;

public class RoomCleanupService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan WaitingRoomTtl = TimeSpan.FromHours(2);
    private static readonly TimeSpan PracticeGameTtl = TimeSpan.FromDays(7);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RoomCleanupService> _logger;

    public RoomCleanupService(IServiceScopeFactory scopeFactory, ILogger<RoomCleanupService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CleanupStaleRecordsAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "Error during stale room/practice cleanup.");
            }

            try
            {
                await Task.Delay(Interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    public async Task<int> CleanupStaleRecordsAsync(CancellationToken ct = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<WordleDbContext>();
        var now = DateTime.UtcNow;

        var waitingCutoff = now - WaitingRoomTtl;
        var cancelledRooms = await context.MultiplayerMatches
            .IgnoreQueryFilters()
            .Where(m => m.Status == MatchStatus.Waiting && m.CreatedAt < waitingCutoff)
            .ExecuteUpdateAsync(s => s
                .SetProperty(m => m.Status, MatchStatus.Cancelled)
                .SetProperty(m => m.FinishedAtUtc, now), ct);

        var practiceCutoff = now - PracticeGameTtl;
        var deletedPractice = await context.PracticeGames
            .Where(p => p.UpdatedAtUtc < practiceCutoff)
            .ExecuteDeleteAsync(ct);

        if (cancelledRooms > 0 || deletedPractice > 0)
        {
            _logger.LogInformation(
                "Cleanup completed: cancelled {Rooms} abandoned waiting room(s), removed {Practice} old practice game(s).",
                cancelledRooms,
                deletedPractice);
        }

        return cancelledRooms;
    }
}
