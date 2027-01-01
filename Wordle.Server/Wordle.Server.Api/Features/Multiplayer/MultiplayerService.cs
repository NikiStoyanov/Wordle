namespace Wordle.Server.Api.Features.Multiplayer;

using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Common;
using Data;
using Data.Entities;
using Features.Game;

public class MultiplayerService
{
    private const string RoomCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private readonly WordleDbContext _context;
    private readonly GameService _gameService;

    public MultiplayerService(WordleDbContext context, GameService gameService)
    {
        _context = context;
        _gameService = gameService;
    }

    public async Task<MatchStateDto> CreateRoomAsync(int hostId, CreateMatchDto dto)
    {
        if (dto.Length < StatsCalculator.MinWordLength || dto.Length > StatsCalculator.MaxWordLength)
        {
            throw new ValidationException(
                "INVALID_WORD_LENGTH",
                $"Word length must be between {StatsCalculator.MinWordLength} and {StatsCalculator.MaxWordLength} letters.");
        }

        var host = await _context.Users.FirstOrDefaultAsync(u => u.Id == hostId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        var cleanLanguage = string.IsNullOrWhiteSpace(dto.Language) ? "en" : dto.Language.Trim().ToLowerInvariant();
        var word = await GameService.GetRandomWordAsync(_context, dto.Length, cleanLanguage, answerCandidatesOnly: true)
            ?? throw new ValidationException("NO_WORDS_AVAILABLE", $"No {dto.Length}-letter words available for language '{cleanLanguage}'.");

        var roomCode = await GenerateUniqueRoomCodeAsync();

        var match = new MultiplayerMatch
        {
            RoomCode = roomCode,
            HostId = host.Id,
            Host = host,
            WordId = word.Id,
            Word = word,
            WordLength = dto.Length,
            Language = cleanLanguage,
            HardMode = dto.HardMode,
            Status = MatchStatus.Waiting,
            CreatedAt = DateTime.UtcNow
        };

        await _context.MultiplayerMatches.AddAsync(match);
        await _context.SaveChangesAsync();

        return BuildMatchState(match, hostId);
    }

    public async Task<MatchStateDto> JoinRoomAsync(int guestId, string roomCode)
    {
        var match = await GetMatchByRoomCodeAsync(roomCode)
            ?? throw new NotFoundException("ROOM_NOT_FOUND", "Multiplayer room not found.");

        if (match.HostId == guestId || match.GuestId == guestId)
        {
            return BuildMatchState(match, guestId);
        }

        if (match.Status != MatchStatus.Waiting || match.GuestId != null)
        {
            throw new ConflictException("ROOM_UNAVAILABLE", "This room is already full or has already ended.");
        }

        var guest = await _context.Users.FirstOrDefaultAsync(u => u.Id == guestId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        match.GuestId = guest.Id;
        match.Guest = guest;
        match.Status = MatchStatus.InProgress;
        match.StartedAtUtc = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return BuildMatchState(match, guestId);
    }

    public async Task<MatchStateDto> GetMatchStateAsync(int userId, string roomCode)
    {
        var match = await GetAuthorizedMatchAsync(userId, roomCode);
        return BuildMatchState(match, userId);
    }

    public async Task<MatchGuessResultDto> SubmitGuessAsync(int userId, string roomCode, SubmitMatchGuessDto dto)
    {
        var match = await GetAuthorizedMatchAsync(userId, roomCode);

        if (match.Status == MatchStatus.Waiting)
        {
            throw new ConflictException("MATCH_NOT_STARTED", "Waiting for an opponent to join the room.");
        }

        if (match.Status != MatchStatus.InProgress)
        {
            throw new ConflictException("MATCH_ALREADY_FINISHED", "This match has already ended.");
        }

        bool isHost = match.HostId == userId;
        bool alreadySolved = isHost ? match.HostSolved : match.GuestSolved;
        int currentAttempts = isHost ? match.HostAttemptsCount : match.GuestAttemptsCount;

        if (alreadySolved || currentAttempts >= StatsCalculator.MaxAttempts)
        {
            throw new ConflictException("PLAYER_FINISHED", "You have already completed your attempts in this match.");
        }

        var cleanGuess = dto.Guess?.Trim().ToUpperInvariant() ?? string.Empty;
        if (cleanGuess.Length != match.WordLength)
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", $"The word must be exactly {match.WordLength} letters long.");
        }

        if (!await GameService.WordExistsAsync(_context, cleanGuess, match.Language))
        {
            throw new ValidationException("WORD_NOT_IN_DICTIONARY", "The word does not exist in the dictionary.");
        }

        var guesses = DeserializeGuesses(isHost ? match.HostGuessesState : match.GuestGuessesState);
        if (match.HardMode)
        {
            _gameService.ValidateHardMode(cleanGuess, guesses, match.Word.Text);
        }

        var evaluation = _gameService.EvaluateGuess(cleanGuess, match.Word.Text);

        guesses.Add(cleanGuess);
        var serialized = JsonSerializer.Serialize(guesses);

        if (isHost)
        {
            match.HostGuessesState = serialized;
            match.HostAttemptsCount++;
            match.HostSolved = evaluation.IsWon;
        }
        else
        {
            match.GuestGuessesState = serialized;
            match.GuestAttemptsCount++;
            match.GuestSolved = evaluation.IsWon;
        }

        if (evaluation.IsWon)
        {
            match.WinnerId = userId;
            match.Status = MatchStatus.Finished;
            match.FinishedAtUtc = DateTime.UtcNow;
        }
        else if (match.HostAttemptsCount >= StatsCalculator.MaxAttempts &&
                 match.GuestAttemptsCount >= StatsCalculator.MaxAttempts &&
                 !match.HostSolved &&
                 !match.GuestSolved)
        {
            match.WinnerId = null;
            match.Status = MatchStatus.Finished;
            match.FinishedAtUtc = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();

        var attemptsUsed = isHost ? match.HostAttemptsCount : match.GuestAttemptsCount;
        var playerFinished = evaluation.IsWon || attemptsUsed >= StatsCalculator.MaxAttempts;

        return new MatchGuessResultDto
        {
            RoomCode = match.RoomCode,
            IsWon = evaluation.IsWon,
            PlayerFinished = playerFinished,
            Status = match.Status,
            WinnerId = match.WinnerId,
            IsDraw = match.Status == MatchStatus.Finished && match.WinnerId == null,
            Evaluations = evaluation.Evaluations,
            OpponentRowStates = evaluation.Evaluations.Select(e => e.State).ToArray(),
            AttemptsUsed = attemptsUsed,
            CorrectWord = match.Status == MatchStatus.Finished ? match.Word.Text : null
        };
    }

    public async Task<MatchStateDto> ForfeitMatchAsync(int userId, string roomCode)
    {
        var match = await GetAuthorizedMatchAsync(userId, roomCode);

        if (match.Status == MatchStatus.Waiting && match.HostId == userId)
        {
            match.Status = MatchStatus.Cancelled;
            match.FinishedAtUtc = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return BuildMatchState(match, userId);
        }

        if (match.Status == MatchStatus.InProgress)
        {
            match.WinnerId = match.HostId == userId ? match.GuestId : match.HostId;
            match.Status = MatchStatus.Finished;
            match.FinishedAtUtc = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        return BuildMatchState(match, userId);
    }

    public async Task<MatchStateDto> CreateOrJoinRematchAsync(int userId, string roomCode)
    {
        var oldMatch = await GetAuthorizedMatchAsync(userId, roomCode);
        if (oldMatch.Status != MatchStatus.Finished && oldMatch.Status != MatchStatus.Cancelled)
        {
            throw new ConflictException("MATCH_NOT_FINISHED", "Cannot start a rematch before the current match ends.");
        }

        if (!string.IsNullOrWhiteSpace(oldMatch.RematchRoomCode))
        {
            return await JoinRoomAsync(userId, oldMatch.RematchRoomCode);
        }

        var newMatch = await CreateRoomAsync(userId, new CreateMatchDto
        {
            Length = oldMatch.WordLength,
            Language = oldMatch.Language,
            HardMode = oldMatch.HardMode
        });

        oldMatch.RematchRoomCode = newMatch.RoomCode;
        await _context.SaveChangesAsync();

        return newMatch;
    }

    public async Task<List<MatchHistoryItemDto>> GetMatchHistoryAsync(int userId, int limit = 20)
    {
        var safeLimit = Math.Clamp(limit, 1, 50);
        var matches = await _context.MultiplayerMatches
            .Include(m => m.Host)
            .Include(m => m.Guest)
            .Include(m => m.Word)
            .Where(m =>
                (m.HostId == userId || m.GuestId == userId) &&
                (m.Status == MatchStatus.Finished || m.Status == MatchStatus.Cancelled))
            .OrderByDescending(m => m.FinishedAtUtc ?? m.CreatedAt)
            .Take(safeLimit)
            .ToListAsync();

        return matches.Select(m =>
        {
            var isHost = m.HostId == userId;
            var opponent = isHost ? (m.Guest?.Username ?? "—") : m.Host.Username;
            var result = m.Status == MatchStatus.Cancelled
                ? "Cancelled"
                : m.WinnerId == null
                    ? "Draw"
                    : m.WinnerId == userId
                        ? "Won"
                        : "Lost";

            return new MatchHistoryItemDto
            {
                RoomCode = m.RoomCode,
                WordLength = m.WordLength,
                Language = m.Language,
                HardMode = m.HardMode,
                Status = m.Status,
                OpponentUsername = opponent,
                Result = result,
                TargetWord = m.Status == MatchStatus.Finished ? m.Word.Text : null,
                MyAttempts = isHost ? m.HostAttemptsCount : m.GuestAttemptsCount,
                CreatedAtUtc = m.CreatedAt,
                FinishedAtUtc = m.FinishedAtUtc
            };
        }).ToList();
    }

    public async Task<List<LeaderboardEntryDto>> GetLeaderboardAsync(int limit = 15)
    {
        var safeLimit = Math.Clamp(limit, 1, 50);
        var finished = await _context.MultiplayerMatches
            .Include(m => m.Host)
            .Include(m => m.Guest)
            .Where(m => m.Status == MatchStatus.Finished && m.GuestId != null)
            .ToListAsync();

        var stats = new Dictionary<int, (string Username, int Played, int Wins, int Draws, int Losses)>();

        void Record(int uid, string username, bool won, bool draw)
        {
            if (!stats.TryGetValue(uid, out var cur))
            {
                cur = (username, 0, 0, 0, 0);
            }
            stats[uid] = (
                cur.Username,
                cur.Played + 1,
                cur.Wins + (won ? 1 : 0),
                cur.Draws + (draw ? 1 : 0),
                cur.Losses + (!won && !draw ? 1 : 0)
            );
        }

        foreach (var m in finished)
        {
            var isDraw = m.WinnerId == null;
            if (!m.Host.IsDeleted)
            {
                Record(m.HostId, m.Host.Username, m.WinnerId == m.HostId, isDraw);
            }
            if (m.Guest != null && !m.Guest.IsDeleted)
            {
                Record(m.Guest.Id, m.Guest.Username, m.WinnerId == m.Guest.Id, isDraw);
            }
        }

        return stats
            .Select(kv => new LeaderboardEntryDto
            {
                UserId = kv.Key,
                Username = kv.Value.Username,
                MatchesPlayed = kv.Value.Played,
                Wins = kv.Value.Wins,
                Draws = kv.Value.Draws,
                Losses = kv.Value.Losses,
                WinRate = kv.Value.Played > 0
                    ? Math.Round((double)kv.Value.Wins / kv.Value.Played * 100.0, 1)
                    : 0
            })
            .OrderByDescending(e => e.Wins)
            .ThenByDescending(e => e.WinRate)
            .ThenByDescending(e => e.MatchesPlayed)
            .Take(safeLimit)
            .Select((entry, idx) =>
            {
                entry.Rank = idx + 1;
                return entry;
            })
            .ToList();
    }

    private Task<MultiplayerMatch?> GetMatchByRoomCodeAsync(string roomCode)
    {
        var cleanCode = NormalizeRoomCode(roomCode);
        return _context.MultiplayerMatches
            .Include(m => m.Host)
            .Include(m => m.Guest)
            .Include(m => m.Word)
            .FirstOrDefaultAsync(m => m.RoomCode == cleanCode);
    }

    private async Task<MultiplayerMatch> GetAuthorizedMatchAsync(int userId, string roomCode)
    {
        var match = await GetMatchByRoomCodeAsync(roomCode)
            ?? throw new NotFoundException("ROOM_NOT_FOUND", "Multiplayer room not found.");

        if (match.HostId != userId && match.GuestId != userId)
        {
            throw new AuthenticationException("NOT_ROOM_PARTICIPANT", "You are not a participant in this room.");
        }

        return match;
    }

    private MatchStateDto BuildMatchState(MultiplayerMatch match, int viewerUserId)
    {
        bool isHost = match.HostId == viewerUserId;
        var myWords = DeserializeGuesses(isHost ? match.HostGuessesState : match.GuestGuessesState);
        var opponentWords = DeserializeGuesses(isHost ? match.GuestGuessesState : match.HostGuessesState);

        var myGuesses = myWords.Select(word => new PreviousGuessDto
        {
            Guess = word,
            Evaluations = _gameService.EvaluateGuess(word, match.Word.Text).Evaluations
        }).ToList();

        var opponentProgress = opponentWords
            .Select(word => _gameService.EvaluateGuess(word, match.Word.Text).Evaluations.Select(e => e.State).ToArray())
            .ToList();

        var mySolved = isHost ? match.HostSolved : match.GuestSolved;
        var myAttempts = isHost ? match.HostAttemptsCount : match.GuestAttemptsCount;
        var oppSolved = isHost ? match.GuestSolved : match.HostSolved;
        var oppAttempts = isHost ? match.GuestAttemptsCount : match.HostAttemptsCount;

        return new MatchStateDto
        {
            RoomCode = match.RoomCode,
            WordLength = match.WordLength,
            Language = match.Language,
            HardMode = match.HardMode,
            Status = match.Status,
            HostId = match.HostId,
            HostUsername = match.Host.Username,
            GuestId = match.GuestId,
            GuestUsername = match.Guest?.Username,
            WinnerId = match.WinnerId,
            IsDraw = match.Status == MatchStatus.Finished && match.WinnerId == null,
            IsCurrentUserHost = isHost,
            MySolved = mySolved,
            MyFinished = mySolved || myAttempts >= StatsCalculator.MaxAttempts,
            MyGuesses = myGuesses,
            OpponentProgress = opponentProgress,
            OpponentSolved = oppSolved,
            OpponentFinished = oppSolved || oppAttempts >= StatsCalculator.MaxAttempts,
            CorrectWord = match.Status == MatchStatus.Finished ? match.Word.Text : null,
            CreatedAtUtc = match.CreatedAt,
            StartedAtUtc = match.StartedAtUtc,
            FinishedAtUtc = match.FinishedAtUtc,
            RematchRoomCode = match.RematchRoomCode
        };
    }

    private async Task<string> GenerateUniqueRoomCodeAsync()
    {
        for (int attempt = 0; attempt < 10; attempt++)
        {
            var chars = new char[6];
            for (int i = 0; i < 6; i++)
            {
                chars[i] = RoomCodeAlphabet[RandomNumberGenerator.GetInt32(RoomCodeAlphabet.Length)];
            }
            var code = new string(chars);
            if (!await _context.MultiplayerMatches.AnyAsync(m => m.RoomCode == code))
            {
                return code;
            }
        }

        throw new InvalidOperationException("Failed to generate a unique room code.");
    }

    private static List<string> DeserializeGuesses(string? json) =>
        string.IsNullOrWhiteSpace(json) ? new List<string>() : JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();

    private static string NormalizeRoomCode(string roomCode) =>
        (roomCode ?? string.Empty).Trim().ToUpperInvariant();
}
