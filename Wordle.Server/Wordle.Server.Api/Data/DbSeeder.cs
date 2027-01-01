namespace Wordle.Server.Api.Data;

using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Entities;
using Infrastructure;

public static class DbSeeder
{
    public const int MinWordLength = 3;
    public const int MaxWordLength = 8;

    public static readonly string[] SupportedLanguages = new[] { "en", "bg" };

    public static async Task SeedWordsAsync(
        WordleDbContext context,
        string dictionariesPath,
        ILogger logger,
        DictionariesSettings? settings = null)
    {
        await context.Database.MigrateAsync();

        var languages = settings?.Languages is { Count: > 0 }
            ? settings.Languages
            : new DictionariesSettings().Languages;

        foreach (var (lang, cfg) in languages)
        {
            var wordFiles = cfg.WordFiles.Where(f => !string.IsNullOrWhiteSpace(f)).ToArray();
            if (wordFiles.Length == 0) continue;

            await SeedLanguageWordsAsync(
                context,
                dictionariesPath,
                lang.Trim().ToLowerInvariant(),
                wordFiles,
                cfg.AnswersFile,
                logger);
        }
    }

    public static async Task SeedLanguageWordsAsync(
        WordleDbContext context,
        string dictionariesPath,
        string language,
        string[] fileNames,
        string answersFileName,
        ILogger logger)
    {
        var answersFilePath = Path.Combine(dictionariesPath, answersFileName);
        var answerCandidates = await LoadWordSetAsync(answersFilePath, logger);

        if (await context.Words.AnyAsync(w => w.Language == language))
        {
            if (answerCandidates.Count > 0 && !await context.Words.AnyAsync(w => w.Language == language && !w.IsAnswerCandidate))
            {
                await using var tx = await context.Database.BeginTransactionAsync();
                await context.Words
                    .Where(w => w.Language == language && w.IsAnswerCandidate)
                    .ExecuteUpdateAsync(s => s.SetProperty(w => w.IsAnswerCandidate, false));

                foreach (var batch in answerCandidates.Chunk(500))
                {
                    await context.Words
                        .Where(w => w.Language == language && batch.Contains(w.Text))
                        .ExecuteUpdateAsync(s => s.SetProperty(w => w.IsAnswerCandidate, true));
                }

                await tx.CommitAsync();
                logger.LogInformation("Updated IsAnswerCandidate flags for existing '{Language}' words.", language);
            }
            else
            {
                logger.LogInformation("Database already has words for '{Language}'. Skipping seeding.", language);
            }
            return;
        }

        var uniqueStrings = new HashSet<string>(StringComparer.Ordinal);
        foreach (var fileName in fileNames)
        {
            var filePath = Path.Combine(dictionariesPath, fileName);
            var loaded = await LoadWordSetAsync(filePath, logger);
            foreach (var word in loaded)
            {
                uniqueStrings.Add(word);
            }
        }

        foreach (var answerWord in answerCandidates)
        {
            uniqueStrings.Add(answerWord);
        }

        if (uniqueStrings.Count > 0)
        {
            var hasCuratedAnswers = answerCandidates.Count > 0;
            var wordsToAdd = uniqueStrings.Select(w => new Word
            {
                Text = w,
                Length = w.Length,
                Language = language,
                IsActive = true,
                IsAnswerCandidate = !hasCuratedAnswers || answerCandidates.Contains(w)
            }).ToList();

            if (context.Database.IsSqlServer() && context.Database.GetDbConnection() is SqlConnection sqlConnection)
            {
                await BulkInsertWordsAsync(sqlConnection, wordsToAdd);
            }
            else
            {
                const int batchSize = 5000;
                for (int i = 0; i < wordsToAdd.Count; i += batchSize)
                {
                    var batch = wordsToAdd.Skip(i).Take(batchSize);
                    await context.Words.AddRangeAsync(batch);
                    await context.SaveChangesAsync();
                }
            }

            logger.LogInformation(
                "Successfully seeded {TotalCount} unique words ({CandidateCount} answer candidates) for '{Language}'.",
                wordsToAdd.Count,
                wordsToAdd.Count(w => w.IsAnswerCandidate),
                language);
        }
    }

    public static async Task SeedDailyChallengesAsync(WordleDbContext context, DateTime date, ILogger logger, string language = "en")
    {
        var targetDate = date.Date;
        var cleanLanguage = string.IsNullOrWhiteSpace(language) ? "en" : language.Trim().ToLowerInvariant();

        for (int length = MinWordLength; length <= MaxWordLength; length++)
        {
            var exists = await context.DailyChallenges.AnyAsync(c =>
                c.Date == targetDate && c.Length == length && c.Language == cleanLanguage);

            if (!exists)
            {
                var candidateQuery = context.Words.Where(w =>
                    w.Length == length &&
                    w.Language == cleanLanguage &&
                    w.IsActive &&
                    w.IsAnswerCandidate);

                var count = await candidateQuery.CountAsync();
                Word? randomWord = null;

                if (count > 0)
                {
                    randomWord = await candidateQuery.OrderBy(w => w.Id).Skip(Random.Shared.Next(count)).FirstOrDefaultAsync();
                }
                else
                {
                    var fallbackQuery = context.Words.Where(w =>
                        w.Length == length &&
                        w.Language == cleanLanguage &&
                        w.IsActive);
                    var fallbackCount = await fallbackQuery.CountAsync();
                    if (fallbackCount > 0)
                    {
                        randomWord = await fallbackQuery.OrderBy(w => w.Id).Skip(Random.Shared.Next(fallbackCount)).FirstOrDefaultAsync();
                    }
                }

                if (randomWord != null)
                {
                    context.DailyChallenges.Add(new DailyChallenge
                    {
                        Date = targetDate,
                        Length = length,
                        Language = cleanLanguage,
                        WordId = randomWord.Id
                    });
                    logger.LogInformation(
                        "Created daily challenge for {Date:yyyy-MM-dd} ({Language}, {Length} letters): {Word}.",
                        targetDate,
                        cleanLanguage,
                        length,
                        randomWord.Text);
                }
            }
        }

        await context.SaveChangesAsync();
    }

    public static async Task SeedAdminUserAsync(
        WordleDbContext context,
        string? adminUsername,
        string? adminPassword,
        bool isDevelopment,
        ILogger logger)
    {
        if (await context.Users.IgnoreQueryFilters().AnyAsync(u => !u.IsDeleted && u.Role == UserRole.Admin))
        {
            return;
        }

        var username = string.IsNullOrWhiteSpace(adminUsername) ? (isDevelopment ? "admin" : null) : adminUsername.Trim();
        var password = string.IsNullOrWhiteSpace(adminPassword) ? (isDevelopment ? "Admin123!" : null) : adminPassword;

        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
        {
            return;
        }

        var existing = await context.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Username == username);
        if (existing != null)
        {
            if (!existing.IsDeleted)
            {
                existing.Role = UserRole.Admin;
                await context.SaveChangesAsync();
                logger.LogInformation("Promoted existing user '{Username}' to Admin.", username);
            }
            return;
        }

        var admin = new User
        {
            Username = username,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
            Role = UserRole.Admin
        };

        await context.Users.AddAsync(admin);
        await context.SaveChangesAsync();
        logger.LogInformation("Seeded initial Admin user '{Username}'.", username);
    }

    private static async Task<HashSet<string>> LoadWordSetAsync(string filePath, ILogger logger)
    {
        var set = new HashSet<string>(StringComparer.Ordinal);

        if (!File.Exists(filePath))
        {
            logger.LogWarning("Dictionary file was not found and will be skipped: {FilePath}.", filePath);
            return set;
        }

        var lines = await File.ReadAllLinesAsync(filePath);
        foreach (var line in lines)
        {
            var cleanWord = line.Trim().ToUpperInvariant();
            if (cleanWord.Length >= MinWordLength &&
                cleanWord.Length <= MaxWordLength &&
                cleanWord.All(char.IsLetter))
            {
                set.Add(cleanWord);
            }
        }

        logger.LogInformation("Loaded {ValidCount} valid 3-8 letter words from {FileName}.", set.Count, Path.GetFileName(filePath));
        return set;
    }

    private static async Task BulkInsertWordsAsync(SqlConnection connection, List<Word> words)
    {
        var table = new DataTable();
        table.Columns.Add("Text", typeof(string));
        table.Columns.Add("Length", typeof(int));
        table.Columns.Add("Language", typeof(string));
        table.Columns.Add("IsActive", typeof(bool));
        table.Columns.Add("IsAnswerCandidate", typeof(bool));

        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync();
        }

        try
        {
            using var bulkCopy = new SqlBulkCopy(connection)
            {
                DestinationTableName = "dbo.Words",
                BatchSize = 10000,
                BulkCopyTimeout = 300
            };

            bulkCopy.ColumnMappings.Add("Text", "Text");
            bulkCopy.ColumnMappings.Add("Length", "Length");
            bulkCopy.ColumnMappings.Add("Language", "Language");
            bulkCopy.ColumnMappings.Add("IsActive", "IsActive");
            bulkCopy.ColumnMappings.Add("IsAnswerCandidate", "IsAnswerCandidate");

            const int chunkSize = 10000;
            for (int i = 0; i < words.Count; i += chunkSize)
            {
                table.Clear();
                var end = Math.Min(i + chunkSize, words.Count);
                for (int j = i; j < end; j++)
                {
                    var w = words[j];
                    table.Rows.Add(w.Text, w.Length, w.Language, w.IsActive, w.IsAnswerCandidate);
                }

                await bulkCopy.WriteToServerAsync(table);
            }
        }
        finally
        {
            if (shouldClose && connection.State == ConnectionState.Open)
            {
                await connection.CloseAsync();
            }
        }
    }
}
