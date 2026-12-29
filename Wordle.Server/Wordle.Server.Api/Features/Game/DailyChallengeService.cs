namespace Wordle.Server.Api.Features.Game;

using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Common;
using Data;
using Data.Entities;

public class DailyChallengeService
{
    public const int MinWordLength = StatsCalculator.MinWordLength;
    public const int MaxWordLength = StatsCalculator.MaxWordLength;
    public const int MaxAttempts = StatsCalculator.MaxAttempts;

    private readonly WordleDbContext _context;
    private readonly GameService _gameService;

    public DailyChallengeService(WordleDbContext context, GameService gameService)
    {
        _context = context;
        _gameService = gameService;
    }

    public async Task<DailyChallengeStatusDto> GetTodayChallengeStatusAsync(
        int userId,
        int length = 5,
        string language = "en")
    {
        ValidateLength(length);
        var cleanLanguage = NormalizeLanguage(language);

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        var today = DateTime.UtcNow.Date;
        var challenge = await GetOrCreateTodayChallengeAsync(today, length, cleanLanguage);
        var userAttempt = await _context.UserDailyAttempts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.DailyChallengeId == challenge.Id);

        var isSolved = userAttempt?.IsSolved == true;
        var isGameOver = isSolved || (userAttempt != null && userAttempt.AttemptsCount >= MaxAttempts);

        var previousGuesses = new List<PreviousGuessDto>();
        if (!string.IsNullOrEmpty(userAttempt?.GuessesState))
        {
            var words = JsonSerializer.Deserialize<List<string>>(userAttempt.GuessesState) ?? new();
            foreach (var word in words)
            {
                var eval = _gameService.EvaluateGuess(word, challenge.Word.Text);
                previousGuesses.Add(new PreviousGuessDto { Guess = word, Evaluations = eval.Evaluations });
            }
        }

        var wordStats = await _context.UserWordStats
            .FirstOrDefaultAsync(s => s.UserId == user.Id && s.WordLength == length && s.Language == cleanLanguage);
        var attemptsForLength = await GetAttemptsByUserAndLengthAsync(user.Id, length, cleanLanguage);
        var stats = StatsCalculator.BuildUserStatsDto(length, cleanLanguage, wordStats, attemptsForLength, today);

        return new DailyChallengeStatusDto
        {
            Date = today,
            WordLength = length,
            Language = cleanLanguage,
            HasPlayed = userAttempt != null && userAttempt.AttemptsCount > 0,
            IsSolved = isSolved,
            IsGameOver = isGameOver,
            AttemptsUsed = userAttempt?.AttemptsCount ?? 0,
            PreviousGuesses = previousGuesses,
            CorrectWord = isGameOver ? challenge.Word.Text : null,
            Stats = stats,
            NextChallengeUtc = today.AddDays(1)
        };
    }

    public async Task<DailyChallengeStatusDto> GetGuestTodayChallengeStatusAsync(int length = 5, string language = "en")
    {
        ValidateLength(length);
        var cleanLanguage = NormalizeLanguage(language);
        var today = DateTime.UtcNow.Date;

        await GetOrCreateTodayChallengeAsync(today, length, cleanLanguage);

        return new DailyChallengeStatusDto
        {
            Date = today,
            WordLength = length,
            Language = cleanLanguage,
            HasPlayed = false,
            IsSolved = false,
            IsGameOver = false,
            AttemptsUsed = 0,
            PreviousGuesses = new List<PreviousGuessDto>(),
            CorrectWord = null,
            Stats = StatsCalculator.BuildUserStatsDto(length, cleanLanguage, null, Array.Empty<UserDailyAttempt>(), today),
            NextChallengeUtc = today.AddDays(1)
        };
    }

    public async Task<DailyChallengeResultDto> SubmitGuessAsync(
        int userId,
        string guessText,
        int? length = null,
        string language = "en",
        bool hardMode = false)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        var cleanLanguage = NormalizeLanguage(language);
        var cleanGuess = guessText?.Trim().ToUpperInvariant() ?? string.Empty;
        var targetLength = length ?? cleanGuess.Length;

        ValidateLength(targetLength);

        if (cleanGuess.Length != targetLength)
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", $"The word must be exactly {targetLength} letters long.");
        }

        if (!await GameService.WordExistsAsync(_context, cleanGuess, cleanLanguage))
        {
            throw new ValidationException("WORD_NOT_IN_DICTIONARY", "The word does not exist in the dictionary.");
        }

        var today = DateTime.UtcNow.Date;
        var challenge = await GetOrCreateTodayChallengeAsync(today, targetLength, cleanLanguage);
        var userAttempt = await _context.UserDailyAttempts
            .FirstOrDefaultAsync(a => a.UserId == userId && a.DailyChallengeId == challenge.Id);

        var previousGuesses = new List<string>();

        if (userAttempt != null)
        {
            if (userAttempt.IsSolved)
            {
                throw new ConflictException("CHALLENGE_ALREADY_SOLVED", "You have already solved today's challenge.");
            }
            if (userAttempt.AttemptsCount >= MaxAttempts)
            {
                throw new ConflictException("MAX_ATTEMPTS_EXCEEDED", "You have no more attempts left for today.");
            }
            if (!string.IsNullOrEmpty(userAttempt.GuessesState))
            {
                previousGuesses = JsonSerializer.Deserialize<List<string>>(userAttempt.GuessesState) ?? new List<string>();
            }
        }
        else
        {
            userAttempt = new UserDailyAttempt
            {
                UserId = userId,
                DailyChallengeId = challenge.Id,
                AttemptsCount = 0,
                IsSolved = false,
                GuessesState = "[]",
                UpdatedAtUtc = DateTime.UtcNow
            };
            await _context.UserDailyAttempts.AddAsync(userAttempt);
        }

        if (hardMode && previousGuesses.Count > 0)
        {
            _gameService.ValidateHardMode(cleanGuess, previousGuesses, challenge.Word.Text);
        }

        var evaluation = _gameService.EvaluateGuess(cleanGuess, challenge.Word.Text);

        previousGuesses.Add(cleanGuess);
        userAttempt.GuessesState = JsonSerializer.Serialize(previousGuesses);
        userAttempt.AttemptsCount++;
        userAttempt.IsSolved = evaluation.IsWon;
        userAttempt.UpdatedAtUtc = DateTime.UtcNow;

        var isGameOver = userAttempt.IsSolved || userAttempt.AttemptsCount >= MaxAttempts;
        var wordStats = await _context.UserWordStats
            .FirstOrDefaultAsync(s => s.UserId == userId && s.WordLength == targetLength && s.Language == cleanLanguage);

        if (isGameOver)
        {
            if (wordStats == null)
            {
                wordStats = new UserWordStats
                {
                    UserId = userId,
                    WordLength = targetLength,
                    Language = cleanLanguage
                };
                await _context.UserWordStats.AddAsync(wordStats);
            }

            var yesterday = today.AddDays(-1);
            wordStats.TotalGamesPlayed++;
            wordStats.LastPlayedDateUtc = today;
            user.TotalGamesPlayed++;

            if (evaluation.IsWon)
            {
                wordStats.TotalGamesWon++;
                wordStats.CurrentStreak = wordStats.LastWonDateUtc?.Date == yesterday
                    ? wordStats.CurrentStreak + 1
                    : 1;
                wordStats.LastWonDateUtc = today;

                if (wordStats.CurrentStreak > wordStats.MaxStreak)
                {
                    wordStats.MaxStreak = wordStats.CurrentStreak;
                }

                user.TotalGamesWon++;
                if (wordStats.MaxStreak > user.MaxStreak)
                {
                    user.MaxStreak = wordStats.MaxStreak;
                }
            }
            else
            {
                wordStats.CurrentStreak = 0;
            }
        }

        await _context.SaveChangesAsync();

        var attemptsForLength = await GetAttemptsByUserAndLengthAsync(userId, targetLength, cleanLanguage);
        var statsDto = StatsCalculator.BuildUserStatsDto(targetLength, cleanLanguage, wordStats, attemptsForLength, today);

        return new DailyChallengeResultDto
        {
            IsWon = evaluation.IsWon,
            IsGameOver = isGameOver,
            WordLength = targetLength,
            Language = cleanLanguage,
            Evaluations = evaluation.Evaluations,
            AttemptsUsed = userAttempt.AttemptsCount,
            CorrectWord = isGameOver ? challenge.Word.Text : null,
            Stats = statsDto
        };
    }

    public async Task<DailyChallengeResultDto> SubmitGuestGuessAsync(SubmitGuestGuessDto dto)
    {
        var cleanLanguage = NormalizeLanguage(dto.Language);
        var cleanGuess = dto.Guess?.Trim().ToUpperInvariant() ?? string.Empty;
        var targetLength = dto.Length ?? cleanGuess.Length;

        ValidateLength(targetLength);

        if (cleanGuess.Length != targetLength)
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", $"The word must be exactly {targetLength} letters long.");
        }

        var priorGuesses = (dto.PreviousGuesses ?? new List<string>())
            .Select(g => g?.Trim().ToUpperInvariant() ?? string.Empty)
            .Where(g => !string.IsNullOrEmpty(g))
            .ToList();

        if (priorGuesses.Count >= MaxAttempts)
        {
            throw new ConflictException("MAX_ATTEMPTS_EXCEEDED", "You have no more attempts left for today.");
        }

        if (priorGuesses.Any(g => g.Length != targetLength))
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", $"Previous guesses must be {targetLength} letters long.");
        }

        if (!await GameService.WordExistsAsync(_context, cleanGuess, cleanLanguage))
        {
            throw new ValidationException("WORD_NOT_IN_DICTIONARY", "The word does not exist in the dictionary.");
        }

        var today = DateTime.UtcNow.Date;
        var challenge = await GetOrCreateTodayChallengeAsync(today, targetLength, cleanLanguage);

        if (priorGuesses.Contains(challenge.Word.Text, StringComparer.OrdinalIgnoreCase))
        {
            throw new ConflictException("CHALLENGE_ALREADY_SOLVED", "You have already solved today's challenge.");
        }

        if (dto.HardMode && priorGuesses.Count > 0)
        {
            _gameService.ValidateHardMode(cleanGuess, priorGuesses, challenge.Word.Text);
        }

        var evaluation = _gameService.EvaluateGuess(cleanGuess, challenge.Word.Text);
        var attemptsUsed = priorGuesses.Count + 1;
        var isGameOver = evaluation.IsWon || attemptsUsed >= MaxAttempts;

        return new DailyChallengeResultDto
        {
            IsWon = evaluation.IsWon,
            IsGameOver = isGameOver,
            WordLength = targetLength,
            Language = cleanLanguage,
            Evaluations = evaluation.Evaluations,
            AttemptsUsed = attemptsUsed,
            CorrectWord = isGameOver ? challenge.Word.Text : null,
            Stats = null
        };
    }

    public async Task<UserStatsDto> GetUserStatsAsync(int userId, int length = 5, string language = "en")
    {
        ValidateLength(length);
        var cleanLanguage = NormalizeLanguage(language);

        _ = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        var today = DateTime.UtcNow.Date;
        var wordStats = await _context.UserWordStats
            .FirstOrDefaultAsync(s => s.UserId == userId && s.WordLength == length && s.Language == cleanLanguage);
        var attempts = await GetAttemptsByUserAndLengthAsync(userId, length, cleanLanguage);

        return StatsCalculator.BuildUserStatsDto(length, cleanLanguage, wordStats, attempts, today);
    }

    public async Task<List<UserStatsDto>> GetAllUserStatsAsync(int userId, string language = "en")
    {
        var cleanLanguage = NormalizeLanguage(language);

        _ = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        var today = DateTime.UtcNow.Date;
        var allStats = await _context.UserWordStats
            .Where(s => s.UserId == userId && s.Language == cleanLanguage)
            .OrderBy(s => s.WordLength)
            .ToListAsync();
        var allAttempts = await _context.UserDailyAttempts
            .Include(a => a.DailyChallenge)
            .Where(a => a.UserId == userId)
            .ToListAsync();

        return StatsCalculator.BuildAllLengthStats(allStats, allAttempts, cleanLanguage, today);
    }

    public async Task EnsureDailyChallengesAsync(DateTime date, string language = "en")
    {
        var cleanLanguage = NormalizeLanguage(language);
        for (int length = MinWordLength; length <= MaxWordLength; length++)
        {
            await GetOrCreateTodayChallengeAsync(date.Date, length, cleanLanguage);
        }
    }

    public async Task<DailyChallenge> GetOrCreateTodayChallengeAsync(DateTime date, int length, string language)
    {
        var targetDate = date.Date;
        var cleanLanguage = NormalizeLanguage(language);

        var existing = await _context.DailyChallenges
            .Include(c => c.Word)
            .FirstOrDefaultAsync(c => c.Date == targetDate && c.Length == length && c.Language == cleanLanguage);
        if (existing != null)
        {
            return existing;
        }

        var selectedWord = await GameService.GetRandomWordAsync(_context, length, cleanLanguage, answerCandidatesOnly: true)
            ?? throw new ValidationException("NO_WORDS_AVAILABLE", $"No {length}-letter words available for language '{cleanLanguage}'.");

        var challenge = new DailyChallenge
        {
            Date = targetDate,
            Length = length,
            Language = cleanLanguage,
            WordId = selectedWord.Id,
            Word = selectedWord
        };

        await _context.DailyChallenges.AddAsync(challenge);
        try
        {
            await _context.SaveChangesAsync();
            return challenge;
        }
        catch (DbUpdateException)
        {
            _context.Entry(challenge).State = EntityState.Detached;
            var concurrent = await _context.DailyChallenges
                .Include(c => c.Word)
                .FirstOrDefaultAsync(c => c.Date == targetDate && c.Length == length && c.Language == cleanLanguage);
            if (concurrent != null)
            {
                return concurrent;
            }
            throw;
        }
    }

    private Task<List<UserDailyAttempt>> GetAttemptsByUserAndLengthAsync(int userId, int length, string language) =>
        _context.UserDailyAttempts
            .Include(a => a.DailyChallenge)
            .Where(a => a.UserId == userId && a.DailyChallenge.Length == length && a.DailyChallenge.Language == language)
            .ToListAsync();

    private static void ValidateLength(int length)
    {
        if (length < MinWordLength || length > MaxWordLength)
        {
            throw new ValidationException(
                "INVALID_WORD_LENGTH",
                $"Word length must be between {MinWordLength} and {MaxWordLength} letters.");
        }
    }

    private static string NormalizeLanguage(string? language) =>
        string.IsNullOrWhiteSpace(language) ? "en" : language.Trim().ToLowerInvariant();
}
