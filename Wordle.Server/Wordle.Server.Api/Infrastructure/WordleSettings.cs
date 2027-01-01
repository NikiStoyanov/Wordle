namespace Wordle.Server.Api.Infrastructure;

public class CorsSettings
{
    public const string SectionName = "Cors";
    public string PolicyName { get; set; } = "AllowWordleClient";
}

public class EndpointsSettings
{
    public const string SectionName = "Endpoints";
    public string HealthPath { get; set; } = "/health";
    public string MultiplayerHubPath { get; set; } = "/hubs/multiplayer";
    public string SignalRAccessTokenQueryKey { get; set; } = "access_token";
}

public class RateLimitPolicySettings
{
    public string PolicyName { get; set; } = string.Empty;
    public int PermitLimit { get; set; } = 60;
    public int WindowMinutes { get; set; } = 1;
}

public class RateLimitingSettings
{
    public const string SectionName = "RateLimiting";

    public RateLimitPolicySettings Auth { get; set; } = new()
    {
        PolicyName = "auth",
        PermitLimit = 20,
        WindowMinutes = 1
    };

    public RateLimitPolicySettings Guess { get; set; } = new()
    {
        PolicyName = "guess",
        PermitLimit = 90,
        WindowMinutes = 1
    };
}

public class LanguageDictionarySettings
{
    public string[] WordFiles { get; set; } = Array.Empty<string>();
    public string AnswersFile { get; set; } = string.Empty;
}

public class DictionariesSettings
{
    public const string SectionName = "Dictionaries";
    public string FolderName { get; set; } = "Dictionaries";
    public string DefaultLanguage { get; set; } = "en";
    public Dictionary<string, LanguageDictionarySettings> Languages { get; set; } = new()
    {
        ["en"] = new LanguageDictionarySettings { WordFiles = new[] { "english.txt" }, AnswersFile = "english-answers.txt" },
        ["bg"] = new LanguageDictionarySettings { WordFiles = new[] { "bulgarian.txt" }, AnswersFile = "bulgarian-answers.txt" }
    };
}

public class CleanupSettings
{
    public const string SectionName = "Cleanup";
    public int InitialDelayMinutes { get; set; } = 1;
    public int IntervalMinutes { get; set; } = 15;
    public int WaitingRoomTtlHours { get; set; } = 2;
    public int PracticeGameTtlDays { get; set; } = 7;
}

public class JwtSettings
{
    public const string SectionName = "Jwt";
    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = "WordleServer";
    public string Audience { get; set; } = "WordleClients";
    public int ExpiryDays { get; set; } = 7;
    public int MinKeyBytes { get; set; } = 32;
}
