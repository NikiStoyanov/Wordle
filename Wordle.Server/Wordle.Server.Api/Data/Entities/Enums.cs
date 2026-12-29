namespace Wordle.Server.Api.Data.Entities;

public enum LetterState
{
    Absent = 0,
    Present = 1,
    Correct = 2
}

public enum MatchStatus
{
    Waiting = 0,
    InProgress = 1,
    Finished = 2,
    Cancelled = 3
}

public enum UserRole
{
    User = 0,
    Admin = 1
}
