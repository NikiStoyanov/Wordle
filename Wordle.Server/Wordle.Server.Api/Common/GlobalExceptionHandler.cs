namespace Wordle.Server.Api.Common;

using System.Net;
using Microsoft.AspNetCore.Diagnostics;

public class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;
    private readonly IHostEnvironment _environment;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, IHostEnvironment environment)
    {
        _logger = logger;
        _environment = environment;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (statusCode, errorCode, message) = exception switch
        {
            ValidationException ex => (HttpStatusCode.BadRequest, ex.ErrorCode, ex.Message),
            ConflictException ex => (HttpStatusCode.Conflict, ex.ErrorCode, ex.Message),
            NotFoundException ex => (HttpStatusCode.NotFound, ex.ErrorCode, ex.Message),
            AuthenticationException ex => (HttpStatusCode.Unauthorized, ex.ErrorCode, ex.Message),
            ArgumentOutOfRangeException ex => (HttpStatusCode.BadRequest, "OUT_OF_RANGE", ex.Message),
            ArgumentException ex => (HttpStatusCode.BadRequest, "VALIDATION_ERROR", ex.Message),
            InvalidOperationException ex => (HttpStatusCode.Conflict, "CONFLICT", ex.Message),
            KeyNotFoundException ex => (HttpStatusCode.NotFound, "NOT_FOUND", ex.Message),
            UnauthorizedAccessException ex => (HttpStatusCode.Unauthorized, "UNAUTHORIZED", ex.Message),
            _ => (HttpStatusCode.InternalServerError, "INTERNAL_ERROR", "An unexpected error occurred.")
        };

        if (statusCode == HttpStatusCode.InternalServerError)
        {
            _logger.LogError(exception, "Unhandled exception occurred for {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        }

        httpContext.Response.StatusCode = (int)statusCode;
        httpContext.Response.ContentType = "application/json";

        object payload = _environment.IsDevelopment() && statusCode == HttpStatusCode.InternalServerError
            ? new { errorCode, message, details = exception.Message }
            : new { errorCode, message };

        await httpContext.Response.WriteAsJsonAsync(payload, cancellationToken);
        return true;
    }
}
