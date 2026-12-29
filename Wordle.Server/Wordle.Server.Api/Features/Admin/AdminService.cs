namespace Wordle.Server.Api.Features.Admin;

using Microsoft.EntityFrameworkCore;
using Common;
using Data;
using Data.Entities;
using Features.Game;

public class AdminService
{
    private readonly WordleDbContext _context;
    private readonly DailyChallengeService _dailyChallengeService;

    public AdminService(WordleDbContext context, DailyChallengeService dailyChallengeService)
    {
        _context = context;
        _dailyChallengeService = dailyChallengeService;
    }

    public async Task<AdminDashboardDto> GetDashboardAsync(string language = "en")
    {
        var cleanLang = NormalizeLanguage(language);

        var totalUsers = await _context.Users.IgnoreQueryFilters().CountAsync();
        var activeUsers = await _context.Users.CountAsync();
        var adminUsers = await _context.Users.CountAsync(u => u.Role == UserRole.Admin);

        var wordsQuery = _context.Words.Where(w => w.Language == cleanLang);
        var totalWords = await wordsQuery.CountAsync();
        var activeWords = await wordsQuery.CountAsync(w => w.IsActive);
        var candidateWords = await wordsQuery.CountAsync(w => w.IsActive && w.IsAnswerCandidate);

        var groupedBreakdown = await wordsQuery
            .Where(w => w.Length >= StatsCalculator.MinWordLength && w.Length <= StatsCalculator.MaxWordLength)
            .GroupBy(w => w.Length)
            .Select(g => new WordLengthBreakdownDto
            {
                Length = g.Key,
                TotalWords = g.Count(),
                ActiveWords = g.Count(w => w.IsActive),
                AnswerCandidates = g.Count(w => w.IsActive && w.IsAnswerCandidate)
            })
            .ToDictionaryAsync(b => b.Length);

        var breakdown = Enumerable
            .Range(StatsCalculator.MinWordLength, StatsCalculator.MaxWordLength - StatsCalculator.MinWordLength + 1)
            .Select(len => groupedBreakdown.TryGetValue(len, out var item)
                ? item
                : new WordLengthBreakdownDto { Length = len })
            .ToList();

        var totalAttempts = await _context.UserDailyAttempts.IgnoreQueryFilters().CountAsync();
        var totalPractice = await _context.PracticeGames.CountAsync();
        var totalMatches = await _context.MultiplayerMatches.IgnoreQueryFilters().CountAsync();
        var activeMatches = await _context.MultiplayerMatches.IgnoreQueryFilters()
            .CountAsync(m => m.Status == MatchStatus.Waiting || m.Status == MatchStatus.InProgress);

        return new AdminDashboardDto
        {
            TotalUsers = totalUsers,
            ActiveUsers = activeUsers,
            DeletedUsers = totalUsers - activeUsers,
            AdminUsers = adminUsers,
            TotalWords = totalWords,
            ActiveWords = activeWords,
            AnswerCandidateWords = candidateWords,
            TotalDailyAttempts = totalAttempts,
            TotalPracticeGames = totalPractice,
            ActiveMultiplayerMatches = activeMatches,
            TotalMultiplayerMatches = totalMatches,
            WordsByLength = breakdown
        };
    }

    public async Task<PagedResultDto<AdminUserDto>> GetUsersAsync(
        string? search = null,
        bool includeDeleted = false,
        int page = 1,
        int pageSize = 20)
    {
        var (safePage, safeSize) = NormalizePagination(page, pageSize, maxSize: 100);
        IQueryable<User> query = includeDeleted
            ? _context.Users.IgnoreQueryFilters()
            : _context.Users;

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(u => u.Username.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync();
        var items = await query
            .OrderBy(u => u.Id)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(u => new AdminUserDto
            {
                Id = u.Id,
                Username = u.Username,
                Role = u.Role,
                IsDeleted = u.IsDeleted,
                TotalGamesPlayed = u.TotalGamesPlayed,
                TotalGamesWon = u.TotalGamesWon,
                MaxStreak = u.MaxStreak
            })
            .ToListAsync();

        return new PagedResultDto<AdminUserDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = safePage,
            PageSize = safeSize
        };
    }

    public async Task<AdminUserDto> UpdateUserRoleAsync(int currentAdminId, int targetUserId, UpdateUserRoleDto dto)
    {
        if (currentAdminId == targetUserId && dto.Role != UserRole.Admin)
        {
            throw new ValidationException("CANNOT_DEMOTE_SELF", "You cannot remove your own Admin role.");
        }

        var user = await _context.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == targetUserId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        if (user.IsDeleted)
        {
            throw new ConflictException("USER_DELETED", "Restore the deleted user before modifying their role.");
        }

        if (user.Role == UserRole.Admin && dto.Role != UserRole.Admin)
        {
            var adminCount = await _context.Users.CountAsync(u => u.Role == UserRole.Admin);
            if (adminCount <= 1)
            {
                throw new ValidationException("LAST_ADMIN", "Cannot demote the last remaining Admin.");
            }
        }

        user.Role = dto.Role;
        await _context.SaveChangesAsync();

        return MapUser(user);
    }

    public async Task SoftDeleteUserAsync(int currentAdminId, int targetUserId)
    {
        if (currentAdminId == targetUserId)
        {
            throw new ValidationException("CANNOT_DELETE_SELF", "You cannot delete your own account from the admin panel.");
        }

        var user = await _context.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == targetUserId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        if (user.IsDeleted)
        {
            return;
        }

        if (user.Role == UserRole.Admin)
        {
            var adminCount = await _context.Users.CountAsync(u => u.Role == UserRole.Admin);
            if (adminCount <= 1)
            {
                throw new ValidationException("LAST_ADMIN", "Cannot delete the last remaining Admin.");
            }
        }

        user.IsDeleted = true;
        await _context.SaveChangesAsync();
    }

    public async Task<AdminUserDto> RestoreUserAsync(int targetUserId)
    {
        var user = await _context.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == targetUserId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        if (user.Username.StartsWith("deleted_", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("USER_ANONYMIZED", "Self-deleted anonymized accounts cannot be restored.");
        }

        user.IsDeleted = false;
        await _context.SaveChangesAsync();
        return MapUser(user);
    }

    public async Task<PagedResultDto<AdminWordDto>> GetWordsAsync(
        string? search = null,
        int? length = null,
        bool? activeOnly = null,
        bool? candidatesOnly = null,
        string language = "en",
        int page = 1,
        int pageSize = 25)
    {
        if (length.HasValue && (length.Value < StatsCalculator.MinWordLength || length.Value > StatsCalculator.MaxWordLength))
        {
            throw new ValidationException("INVALID_WORD_LENGTH", "Word length must be between 3 and 8 letters.");
        }

        var (safePage, safeSize) = NormalizePagination(page, pageSize, maxSize: 100);
        var cleanLang = NormalizeLanguage(language);
        var query = _context.Words.Where(w => w.Language == cleanLang);

        if (length.HasValue) query = query.Where(w => w.Length == length.Value);
        if (activeOnly == true) query = query.Where(w => w.IsActive);
        else if (activeOnly == false) query = query.Where(w => !w.IsActive);
        if (candidatesOnly == true) query = query.Where(w => w.IsAnswerCandidate);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToUpperInvariant();
            query = query.Where(w => w.Text.Contains(term));
        }

        var totalCount = await query.CountAsync();
        var items = await query
            .OrderBy(w => w.Length)
            .ThenBy(w => w.Text)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(w => new AdminWordDto
            {
                Id = w.Id,
                Text = w.Text,
                Length = w.Length,
                Language = w.Language,
                IsActive = w.IsActive,
                IsAnswerCandidate = w.IsAnswerCandidate
            })
            .ToListAsync();

        return new PagedResultDto<AdminWordDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = safePage,
            PageSize = safeSize
        };
    }

    public async Task<AdminWordDto> AddWordAsync(CreateWordDto dto)
    {
        var cleanText = dto.Text?.Trim().ToUpperInvariant() ?? string.Empty;
        var cleanLang = NormalizeLanguage(dto.Language);

        if (cleanText.Length < StatsCalculator.MinWordLength ||
            cleanText.Length > StatsCalculator.MaxWordLength ||
            !cleanText.All(char.IsLetter))
        {
            throw new ValidationException("INVALID_WORD", "Word must be 3 to 8 alphabetic letters.");
        }

        var existing = await _context.Words.FirstOrDefaultAsync(w => w.Text == cleanText && w.Language == cleanLang);
        if (existing != null)
        {
            throw new ConflictException("WORD_ALREADY_EXISTS", $"The word '{cleanText}' already exists.");
        }

        var word = new Word
        {
            Text = cleanText,
            Length = cleanText.Length,
            Language = cleanLang,
            IsActive = dto.IsActive,
            IsAnswerCandidate = dto.IsAnswerCandidate
        };

        await _context.Words.AddAsync(word);
        await _context.SaveChangesAsync();

        return MapWord(word);
    }

    public async Task<AdminWordDto> UpdateWordAsync(int wordId, UpdateWordDto dto)
    {
        var word = await _context.Words.FirstOrDefaultAsync(w => w.Id == wordId)
            ?? throw new NotFoundException("WORD_NOT_FOUND", "Word not found.");

        word.IsActive = dto.IsActive;
        word.IsAnswerCandidate = dto.IsAnswerCandidate;
        await _context.SaveChangesAsync();

        return MapWord(word);
    }

    public async Task DeleteWordAsync(int wordId)
    {
        var word = await _context.Words.FirstOrDefaultAsync(w => w.Id == wordId)
            ?? throw new NotFoundException("WORD_NOT_FOUND", "Word not found.");

        var isReferenced = await _context.DailyChallenges.AnyAsync(c => c.WordId == wordId)
            || await _context.PracticeGames.AnyAsync(p => p.WordId == wordId)
            || await _context.MultiplayerMatches.IgnoreQueryFilters().AnyAsync(m => m.WordId == wordId);

        if (isReferenced)
        {
            throw new ConflictException(
                "WORD_IN_USE",
                "This word is referenced by challenges or games. Disable IsActive instead.");
        }

        _context.Words.Remove(word);
        await _context.SaveChangesAsync();
    }

    public async Task<List<AdminDailyChallengeDto>> GetDailyChallengesAsync(DateTime date, string language = "en")
    {
        var targetDate = date.Date;
        var cleanLang = NormalizeLanguage(language);

        var challenges = await _context.DailyChallenges
            .Include(c => c.Word)
            .Where(c => c.Date == targetDate && c.Language == cleanLang)
            .OrderBy(c => c.Length)
            .ToListAsync();

        var challengeIds = challenges.Select(c => c.Id).ToList();
        var attemptStats = await _context.UserDailyAttempts
            .IgnoreQueryFilters()
            .Where(a => challengeIds.Contains(a.DailyChallengeId))
            .GroupBy(a => a.DailyChallengeId)
            .Select(g => new
            {
                ChallengeId = g.Key,
                AttemptsCount = g.Count(),
                SolvedCount = g.Count(a => a.IsSolved)
            })
            .ToDictionaryAsync(x => x.ChallengeId);

        return challenges.Select(c =>
        {
            attemptStats.TryGetValue(c.Id, out var stat);
            return new AdminDailyChallengeDto
            {
                Id = c.Id,
                Date = c.Date,
                Length = c.Length,
                Language = c.Language,
                WordId = c.WordId,
                WordText = c.Word.Text,
                AttemptsCount = stat?.AttemptsCount ?? 0,
                SolvedCount = stat?.SolvedCount ?? 0
            };
        }).ToList();
    }

    public async Task<AdminDailyChallengeDto> SetDailyChallengeAsync(SetDailyChallengeDto dto)
    {
        if (dto.Length < StatsCalculator.MinWordLength || dto.Length > StatsCalculator.MaxWordLength)
        {
            throw new ValidationException("INVALID_WORD_LENGTH", "Word length must be between 3 and 8 letters.");
        }

        var cleanText = dto.WordText?.Trim().ToUpperInvariant() ?? string.Empty;
        var cleanLang = NormalizeLanguage(dto.Language);

        if (cleanText.Length != dto.Length)
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", $"Word must be exactly {dto.Length} letters long.");
        }

        var word = await _context.Words.FirstOrDefaultAsync(w => w.Text == cleanText && w.Language == cleanLang);
        if (word == null || !word.IsActive)
        {
            throw new NotFoundException("WORD_NOT_FOUND", $"Active word '{cleanText}' was not found in the dictionary.");
        }

        var targetDate = dto.Date.Date;
        var existing = await _context.DailyChallenges
            .Include(c => c.Word)
            .FirstOrDefaultAsync(c => c.Date == targetDate && c.Length == dto.Length && c.Language == cleanLang);

        if (existing != null)
        {
            existing.WordId = word.Id;
            existing.Word = word;
        }
        else
        {
            await _context.DailyChallenges.AddAsync(new DailyChallenge
            {
                Date = targetDate,
                Length = dto.Length,
                Language = cleanLang,
                WordId = word.Id,
                Word = word
            });
        }

        await _context.SaveChangesAsync();

        var refreshed = await GetDailyChallengesAsync(targetDate, cleanLang);
        return refreshed.First(c => c.Length == dto.Length);
    }

    public async Task<List<AdminDailyChallengeDto>> GenerateDailyChallengesAsync(DateTime date, string language = "en")
    {
        var cleanLang = NormalizeLanguage(language);
        await _dailyChallengeService.EnsureDailyChallengesAsync(date.Date, cleanLang);
        return await GetDailyChallengesAsync(date.Date, cleanLang);
    }

    public async Task<PagedResultDto<AdminMatchDto>> GetMatchesAsync(MatchStatus? status = null, int page = 1, int pageSize = 20)
    {
        var (safePage, safeSize) = NormalizePagination(page, pageSize, maxSize: 100);
        var query = _context.MultiplayerMatches
            .IgnoreQueryFilters()
            .Include(m => m.Host)
            .Include(m => m.Guest)
            .Include(m => m.Word)
            .AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(m => m.Status == status.Value);
        }

        var totalCount = await query.CountAsync();
        var items = await query
            .OrderByDescending(m => m.CreatedAt)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(m => new AdminMatchDto
            {
                RoomCode = m.RoomCode,
                WordLength = m.WordLength,
                Language = m.Language,
                Status = m.Status,
                HostUsername = m.Host.Username,
                GuestUsername = m.Guest != null ? m.Guest.Username : null,
                TargetWord = m.Word.Text,
                WinnerId = m.WinnerId,
                CreatedAtUtc = m.CreatedAt,
                FinishedAtUtc = m.FinishedAtUtc
            })
            .ToListAsync();

        return new PagedResultDto<AdminMatchDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = safePage,
            PageSize = safeSize
        };
    }

    public async Task<AdminMatchDto> CancelMatchAsync(string roomCode)
    {
        var cleanCode = (roomCode ?? string.Empty).Trim().ToUpperInvariant();
        var match = await _context.MultiplayerMatches
            .IgnoreQueryFilters()
            .Include(m => m.Host)
            .Include(m => m.Guest)
            .Include(m => m.Word)
            .FirstOrDefaultAsync(m => m.RoomCode == cleanCode)
            ?? throw new NotFoundException("ROOM_NOT_FOUND", "Multiplayer room not found.");

        if (match.Status == MatchStatus.Finished || match.Status == MatchStatus.Cancelled)
        {
            throw new ConflictException("MATCH_ALREADY_FINISHED", "This match has already ended.");
        }

        match.Status = MatchStatus.Cancelled;
        match.FinishedAtUtc = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return new AdminMatchDto
        {
            RoomCode = match.RoomCode,
            WordLength = match.WordLength,
            Language = match.Language,
            Status = match.Status,
            HostUsername = match.Host?.Username ?? string.Empty,
            GuestUsername = match.Guest?.Username,
            TargetWord = match.Word?.Text ?? string.Empty,
            WinnerId = match.WinnerId,
            CreatedAtUtc = match.CreatedAt,
            FinishedAtUtc = match.FinishedAtUtc
        };
    }

    private static AdminUserDto MapUser(User user) => new()
    {
        Id = user.Id,
        Username = user.Username,
        Role = user.Role,
        IsDeleted = user.IsDeleted,
        TotalGamesPlayed = user.TotalGamesPlayed,
        TotalGamesWon = user.TotalGamesWon,
        MaxStreak = user.MaxStreak
    };

    private static AdminWordDto MapWord(Word word) => new()
    {
        Id = word.Id,
        Text = word.Text,
        Length = word.Length,
        Language = word.Language,
        IsActive = word.IsActive,
        IsAnswerCandidate = word.IsAnswerCandidate
    };

    private static (int Page, int PageSize) NormalizePagination(int page, int pageSize, int maxSize) =>
        (Math.Max(1, page), Math.Clamp(pageSize, 1, maxSize));

    private static string NormalizeLanguage(string? language) =>
        string.IsNullOrWhiteSpace(language) ? "en" : language.Trim().ToLowerInvariant();
}
