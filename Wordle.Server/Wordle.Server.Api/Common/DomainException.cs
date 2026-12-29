namespace Wordle.Server.Api.Common;

public abstract class DomainException : Exception
{
    public string ErrorCode { get; }

    protected DomainException(string errorCode, string message) : base(message)
    {
        ErrorCode = errorCode;
    }
}

public class ValidationException(string errorCode, string message) : DomainException(errorCode, message);
public class ConflictException(string errorCode, string message) : DomainException(errorCode, message);
public class NotFoundException(string errorCode, string message) : DomainException(errorCode, message);
public class AuthenticationException(string errorCode, string message) : DomainException(errorCode, message);
