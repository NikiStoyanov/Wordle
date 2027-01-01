namespace Wordle.Server.Api.Features.Auth;

using Microsoft.EntityFrameworkCore;
using Common;
using Common.Security;
using Data;
using Data.Entities;

public class AuthService
{
    private readonly WordleDbContext _context;
    private readonly TokenService _tokenService;

    public AuthService(WordleDbContext context, TokenService tokenService)
    {
        _context = context;
        _tokenService = tokenService;
    }

    public async Task<string> RegisterAsync(RegisterDto dto)
    {
        var cleanUsername = dto.Username?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanUsername) || cleanUsername.Length < 3)
        {
            throw new ValidationException("INVALID_USERNAME", "Username must be at least 3 characters long.");
        }

        if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 6)
        {
            throw new ValidationException("INVALID_PASSWORD", "Password must be at least 6 characters long.");
        }

        var existingUser = await _context.Users.FirstOrDefaultAsync(u => u.Username == cleanUsername);
        if (existingUser != null)
        {
            throw new ConflictException("USERNAME_TAKEN", "User with this name already exists.");
        }

        var newUser = new User
        {
            Username = cleanUsername,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password)
        };

        await _context.Users.AddAsync(newUser);
        await _context.SaveChangesAsync();

        return _tokenService.GenerateJwtToken(newUser);
    }

    public async Task<string> LoginAsync(LoginDto dto)
    {
        var cleanUsername = dto.Username?.Trim() ?? string.Empty;
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Username == cleanUsername);
        if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
        {
            throw new AuthenticationException("INVALID_CREDENTIALS", "Invalid username or password.");
        }

        return _tokenService.GenerateJwtToken(user);
    }

    public async Task<UserDto> GetCurrentUserAsync(int userId, string? language = null)
    {
        var user = await FindUserByIdAsync(userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        var statsLanguage = NormalizeLanguage(language ?? user.PreferredLanguage);
        return await MapToDtoAsync(user, statsLanguage);
    }

    public async Task<string> UpdatePreferredLanguageAsync(int userId, UpdateLanguageDto dto)
    {
        var cleanLanguage = NormalizeLanguage(dto.Language);
        if (!DbSeeder.SupportedLanguages.Contains(cleanLanguage))
        {
            throw new ValidationException("UNSUPPORTED_LANGUAGE", "Supported languages are 'en' and 'bg'.");
        }

        var user = await FindUserByIdAsync(userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        user.PreferredLanguage = cleanLanguage;
        await _context.SaveChangesAsync();

        return user.PreferredLanguage;
    }

    public async Task<string> UpdateUsernameAsync(int userId, UpdateUsernameDto dto)
    {
        var cleanUsername = dto.Username.Trim();
        var user = await FindUserByIdAsync(userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        if (!string.Equals(user.Username, cleanUsername, StringComparison.OrdinalIgnoreCase))
        {
            var existing = await _context.Users.FirstOrDefaultAsync(u => u.Username == cleanUsername);
            if (existing != null && existing.Id != userId)
            {
                throw new ConflictException("USERNAME_TAKEN", "Username is already taken.");
            }
        }

        user.Username = cleanUsername;
        await _context.SaveChangesAsync();

        return _tokenService.GenerateJwtToken(user);
    }

    public async Task ChangePasswordAsync(int userId, ChangePasswordDto dto)
    {
        var user = await FindUserByIdAsync(userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
        {
            throw new ValidationException("INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
        }

        if (string.IsNullOrWhiteSpace(dto.NewPassword) || dto.NewPassword.Length < 6)
        {
            throw new ValidationException("INVALID_PASSWORD", "New password must be at least 6 characters long.");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        await _context.SaveChangesAsync();
    }

    public async Task DeleteAccountAsync(int userId, DeleteAccountDto dto)
    {
        var user = await FindUserByIdAsync(userId)
            ?? throw new NotFoundException("USER_NOT_FOUND", "User not found.");

        if (!BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
        {
            throw new ValidationException("INVALID_CURRENT_PASSWORD", "Password is incorrect.");
        }

        user.IsDeleted = true;
        user.Username = $"deleted_{user.Id}_{Guid.NewGuid():N}"[..36];

        await _context.SaveChangesAsync();
    }

    private Task<User?> FindUserByIdAsync(int userId) =>
        _context.Users.FirstOrDefaultAsync(u => u.Id == userId);

    private static string NormalizeLanguage(string? language) =>
        string.IsNullOrWhiteSpace(language) ? "en" : language.Trim().ToLowerInvariant();

    private async Task<UserDto> MapToDtoAsync(User user, string statsLanguage)
    {
        var today = DateTime.UtcNow.Date;
        var allStats = await _context.UserWordStats
            .Where(s => s.UserId == user.Id && s.Language == statsLanguage)
            .OrderBy(s => s.WordLength)
            .ToListAsync();
        var allAttempts = await _context.UserDailyAttempts
            .Include(a => a.DailyChallenge)
            .Where(a => a.UserId == user.Id && a.DailyChallenge.Language == statsLanguage)
            .ToListAsync();
        var statsByLength = StatsCalculator.BuildAllLengthStats(allStats, allAttempts, statsLanguage, today);

        var bestActiveStreak = statsByLength.Count > 0 ? statsByLength.Max(s => s.CurrentStreak) : 0;
        var maxStreak = statsByLength.Count > 0 ? statsByLength.Max(s => s.MaxStreak) : 0;
        var totalPlayed = statsByLength.Sum(s => s.TotalGamesPlayed);
        var totalWon = statsByLength.Sum(s => s.TotalGamesWon);

        return new UserDto
        {
            Id = user.Id,
            Username = user.Username,
            Role = user.Role,
            PreferredLanguage = user.PreferredLanguage,
            CurrentStreak = bestActiveStreak,
            MaxStreak = maxStreak,
            TotalGamesPlayed = totalPlayed,
            TotalGamesWon = totalWon,
            StatsByLength = statsByLength
        };
    }
}
