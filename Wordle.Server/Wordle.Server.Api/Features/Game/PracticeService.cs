namespace Wordle.Server.Api.Features.Game;

using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Common;
using Data;
using Data.Entities;

public class PracticeService
{
    private readonly WordleDbContext _context;
    private readonly GameService _gameService;

    public PracticeService(WordleDbContext context, GameService gameService)
    {
        _context = context;
        _gameService = gameService;
    }

    public async Task<PracticeGameStatusDto> StartPracticeAsync(int? userId, StartPracticeDto dto)
    {
        if (dto.Length < StatsCalculator.MinWordLength || dto.Length > StatsCalculator.MaxWordLength)
        {
            throw new ValidationException(
                "INVALID_WORD_LENGTH",
                $"Word length must be between {StatsCalculator.MinWordLength} and {StatsCalculator.MaxWordLength} letters.");
        }

        var cleanLanguage = string.IsNullOrWhiteSpace(dto.Language) ? "en" : dto.Language.Trim().ToLowerInvariant();
        var randomWord = await GameService.GetRandomWordAsync(_context, dto.Length, cleanLanguage, answerCandidatesOnly: true)
            ?? throw new ValidationException("NO_WORDS_AVAILABLE", $"No {dto.Length}-letter words available for language '{cleanLanguage}'.");

        var session = new PracticeGame
        {
            PublicId = Guid.NewGuid(),
            UserId = userId,
            WordId = randomWord.Id,
            Word = randomWord,
            WordLength = dto.Length,
            Language = cleanLanguage,
            HardMode = dto.HardMode,
            GuessesState = "[]",
            AttemptsCount = 0,
            IsSolved = false,
            IsGameOver = false,
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow
        };

        await _context.PracticeGames.AddAsync(session);
        await _context.SaveChangesAsync();

        return new PracticeGameStatusDto
        {
            SessionId = session.PublicId,
            WordLength = session.WordLength,
            Language = session.Language,
            HardMode = session.HardMode,
            IsSolved = false,
            IsGameOver = false,
            AttemptsUsed = 0,
            PreviousGuesses = new List<PreviousGuessDto>(),
            CorrectWord = null
        };
    }

    public async Task<PracticeGameStatusDto> GetPracticeStatusAsync(Guid sessionId)
    {
        var session = await _context.PracticeGames
            .Include(p => p.Word)
            .FirstOrDefaultAsync(p => p.PublicId == sessionId)
            ?? throw new NotFoundException("PRACTICE_SESSION_NOT_FOUND", "Practice session not found.");

        var words = JsonSerializer.Deserialize<List<string>>(session.GuessesState) ?? new List<string>();
        var previousGuesses = words
            .Select(word => new PreviousGuessDto
            {
                Guess = word,
                Evaluations = _gameService.EvaluateGuess(word, session.Word.Text).Evaluations
            })
            .ToList();

        return new PracticeGameStatusDto
        {
            SessionId = session.PublicId,
            WordLength = session.WordLength,
            Language = session.Language,
            HardMode = session.HardMode,
            IsSolved = session.IsSolved,
            IsGameOver = session.IsGameOver,
            AttemptsUsed = session.AttemptsCount,
            PreviousGuesses = previousGuesses,
            CorrectWord = session.IsGameOver ? session.Word.Text : null
        };
    }

    public async Task<PracticeGuessResultDto> SubmitGuessAsync(Guid sessionId, SubmitPracticeGuessDto dto)
    {
        var session = await _context.PracticeGames
            .Include(p => p.Word)
            .FirstOrDefaultAsync(p => p.PublicId == sessionId)
            ?? throw new NotFoundException("PRACTICE_SESSION_NOT_FOUND", "Practice session not found.");

        if (session.IsGameOver)
        {
            throw new ConflictException("PRACTICE_ALREADY_FINISHED", "This practice game is already finished.");
        }

        var cleanGuess = dto.Guess?.Trim().ToUpperInvariant() ?? string.Empty;
        if (cleanGuess.Length != session.WordLength)
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", $"The word must be exactly {session.WordLength} letters long.");
        }

        if (!await GameService.WordExistsAsync(_context, cleanGuess, session.Language))
        {
            throw new ValidationException("WORD_NOT_IN_DICTIONARY", "The word does not exist in the dictionary.");
        }

        var previousGuesses = JsonSerializer.Deserialize<List<string>>(session.GuessesState) ?? new List<string>();
        var enforceHardMode = dto.HardMode ?? session.HardMode;

        if (enforceHardMode && previousGuesses.Count > 0)
        {
            _gameService.ValidateHardMode(cleanGuess, previousGuesses, session.Word.Text);
        }

        var evaluation = _gameService.EvaluateGuess(cleanGuess, session.Word.Text);

        previousGuesses.Add(cleanGuess);
        session.GuessesState = JsonSerializer.Serialize(previousGuesses);
        session.AttemptsCount++;
        session.IsSolved = evaluation.IsWon;
        session.IsGameOver = evaluation.IsWon || session.AttemptsCount >= StatsCalculator.MaxAttempts;
        session.UpdatedAtUtc = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return new PracticeGuessResultDto
        {
            SessionId = session.PublicId,
            IsWon = evaluation.IsWon,
            IsGameOver = session.IsGameOver,
            WordLength = session.WordLength,
            Language = session.Language,
            Evaluations = evaluation.Evaluations,
            AttemptsUsed = session.AttemptsCount,
            CorrectWord = session.IsGameOver ? session.Word.Text : null
        };
    }
}
