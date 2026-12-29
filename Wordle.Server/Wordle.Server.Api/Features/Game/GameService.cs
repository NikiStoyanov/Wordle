namespace Wordle.Server.Api.Features.Game;

using Microsoft.EntityFrameworkCore;
using Common;
using Data;
using Data.Entities;

public class GameService
{
    public GuessResultDto EvaluateGuess(string guess, string targetWord)
    {
        if (string.IsNullOrEmpty(guess) || string.IsNullOrEmpty(targetWord) || guess.Length != targetWord.Length)
        {
            throw new ValidationException("WORD_LENGTH_MISMATCH", "Guess length does not match the target word length.");
        }

        var guessUpper = guess.ToUpperInvariant();
        var targetUpper = targetWord.ToUpperInvariant();
        var length = targetUpper.Length;

        var result = new GuessResultDto
        {
            IsWon = guessUpper == targetUpper,
            Evaluations = new LetterEvaluationDto[length]
        };

        var letterCounts = new Dictionary<char, int>();
        foreach (var c in targetUpper)
        {
            if (!letterCounts.TryAdd(c, 1))
            {
                letterCounts[c]++;
            }
        }

        for (int i = 0; i < length; i++)
        {
            if (guessUpper[i] == targetUpper[i])
            {
                result.Evaluations[i] = new LetterEvaluationDto(guessUpper[i], LetterState.Correct);
                letterCounts[guessUpper[i]]--;
            }
        }

        for (int i = 0; i < length; i++)
        {
            if (result.Evaluations[i] != null)
            {
                continue;
            }

            var currentLetter = guessUpper[i];
            if (letterCounts.TryGetValue(currentLetter, out var remaining) && remaining > 0)
            {
                result.Evaluations[i] = new LetterEvaluationDto(currentLetter, LetterState.Present);
                letterCounts[currentLetter]--;
            }
            else
            {
                result.Evaluations[i] = new LetterEvaluationDto(currentLetter, LetterState.Absent);
            }
        }

        return result;
    }

    public void ValidateHardMode(string newGuess, IEnumerable<string> previousGuesses, string targetWord)
    {
        var priorList = previousGuesses?.Where(g => !string.IsNullOrWhiteSpace(g)).ToList() ?? new List<string>();
        if (priorList.Count == 0)
        {
            return;
        }

        var guessUpper = newGuess.Trim().ToUpperInvariant();
        var requiredPositions = new Dictionary<int, char>();
        var requiredMinCounts = new Dictionary<char, int>();

        foreach (var prev in priorList)
        {
            var eval = EvaluateGuess(prev.Trim().ToUpperInvariant(), targetWord);
            var revealedCountsInGuess = new Dictionary<char, int>();

            for (int i = 0; i < eval.Evaluations.Length; i++)
            {
                var item = eval.Evaluations[i];
                if (item.State == LetterState.Correct)
                {
                    requiredPositions[i] = item.Letter;
                }

                if (item.State == LetterState.Correct || item.State == LetterState.Present)
                {
                    revealedCountsInGuess[item.Letter] = revealedCountsInGuess.GetValueOrDefault(item.Letter) + 1;
                }
            }

            foreach (var (letter, count) in revealedCountsInGuess)
            {
                if (count > requiredMinCounts.GetValueOrDefault(letter))
                {
                    requiredMinCounts[letter] = count;
                }
            }
        }

        foreach (var (index, expectedLetter) in requiredPositions.OrderBy(kv => kv.Key))
        {
            if (index < guessUpper.Length && guessUpper[index] != expectedLetter)
            {
                throw new ValidationException(
                    "HARD_MODE_POSITION_REQUIRED",
                    $"{FormatOrdinal(index + 1)} letter must be {expectedLetter}.");
            }
        }

        var newGuessCounts = new Dictionary<char, int>();
        foreach (var c in guessUpper)
        {
            newGuessCounts[c] = newGuessCounts.GetValueOrDefault(c) + 1;
        }

        foreach (var (letter, minCount) in requiredMinCounts)
        {
            if (newGuessCounts.GetValueOrDefault(letter) < minCount)
            {
                var msg = minCount == 1
                    ? $"Guess must contain {letter}."
                    : $"Guess must contain at least {minCount} {letter}'s.";
                throw new ValidationException("HARD_MODE_LETTER_REQUIRED", msg);
            }
        }
    }

    public static Task<bool> WordExistsAsync(WordleDbContext context, string text, string language = "en")
    {
        var cleanText = text.Trim().ToUpperInvariant();
        var cleanLang = string.IsNullOrWhiteSpace(language) ? "en" : language.Trim().ToLowerInvariant();
        return context.Words.AnyAsync(w => w.Text == cleanText && w.Language == cleanLang && w.IsActive);
    }

    public static async Task<Word?> GetRandomWordAsync(
        WordleDbContext context,
        int length,
        string language = "en",
        bool answerCandidatesOnly = true)
    {
        var cleanLang = string.IsNullOrWhiteSpace(language) ? "en" : language.Trim().ToLowerInvariant();
        var baseQuery = context.Words.Where(w => w.Length == length && w.Language == cleanLang && w.IsActive);

        if (answerCandidatesOnly)
        {
            var candidateQuery = baseQuery.Where(w => w.IsAnswerCandidate);
            var candidateCount = await candidateQuery.CountAsync();
            if (candidateCount > 0)
            {
                return await candidateQuery.OrderBy(w => w.Id).Skip(Random.Shared.Next(candidateCount)).FirstOrDefaultAsync();
            }
        }

        var count = await baseQuery.CountAsync();
        if (count == 0)
        {
            return null;
        }

        return await baseQuery.OrderBy(w => w.Id).Skip(Random.Shared.Next(count)).FirstOrDefaultAsync();
    }

    private static string FormatOrdinal(int number) => number switch
    {
        1 => "1st",
        2 => "2nd",
        3 => "3rd",
        _ => $"{number}th"
    };
}
