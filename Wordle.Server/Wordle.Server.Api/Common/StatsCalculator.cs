namespace Wordle.Server.Api.Common;

using Data.Entities;
using Features.Game;

public static class StatsCalculator
{
    public const int MinWordLength = 3;
    public const int MaxWordLength = 8;
    public const int MaxAttempts = 6;

    public static int CalculateEffectiveStreak(UserWordStats? stats, DateTime todayUtc)
    {
        if (stats == null || stats.CurrentStreak <= 0 || stats.LastWonDateUtc == null)
        {
            return 0;
        }

        var lastWon = stats.LastWonDateUtc.Value.Date;
        var today = todayUtc.Date;
        var yesterday = today.AddDays(-1);

        return (lastWon == today || lastWon == yesterday) ? stats.CurrentStreak : 0;
    }

    public static UserStatsDto BuildUserStatsDto(
        int length,
        string language,
        UserWordStats? stats,
        IEnumerable<UserDailyAttempt> attemptsForLength,
        DateTime todayUtc)
    {
        var attemptsList = attemptsForLength as IList<UserDailyAttempt> ?? attemptsForLength.ToList();
        var distribution = new Dictionary<int, int>();
        for (int i = 1; i <= MaxAttempts; i++)
        {
            distribution[i] = attemptsList.Count(a => a.IsSolved && a.AttemptsCount == i);
        }

        var totalPlayed = stats?.TotalGamesPlayed ?? 0;
        var totalWon = stats?.TotalGamesWon ?? 0;
        var winPercentage = totalPlayed > 0
            ? Math.Round((double)totalWon / totalPlayed * 100, 1)
            : 0;

        return new UserStatsDto
        {
            WordLength = length,
            Language = language,
            CurrentStreak = CalculateEffectiveStreak(stats, todayUtc),
            MaxStreak = stats?.MaxStreak ?? 0,
            TotalGamesPlayed = totalPlayed,
            TotalGamesWon = totalWon,
            WinPercentage = winPercentage,
            GuessDistribution = distribution
        };
    }

    public static List<UserStatsDto> BuildAllLengthStats(
        IEnumerable<UserWordStats> userStats,
        IEnumerable<UserDailyAttempt> allAttempts,
        string language,
        DateTime todayUtc)
    {
        var statsByLength = userStats.ToDictionary(s => s.WordLength);
        var attemptsList = allAttempts.ToList();
        var result = new List<UserStatsDto>();

        for (int length = MinWordLength; length <= MaxWordLength; length++)
        {
            statsByLength.TryGetValue(length, out var stat);
            var attemptsForLength = attemptsList.Where(a =>
                a.DailyChallenge != null
                && a.DailyChallenge.Length == length
                && string.Equals(a.DailyChallenge.Language, language, StringComparison.OrdinalIgnoreCase));

            result.Add(BuildUserStatsDto(length, language, stat, attemptsForLength, todayUtc));
        }

        return result;
    }
}
