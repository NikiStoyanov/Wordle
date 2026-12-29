namespace Wordle.Server.Tests;

using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Wordle.Server.Api.Common;
using Wordle.Server.Api.Data.Entities;
using Wordle.Server.Api.Features.Game;

public class InfrastructureIntegrationTests
{
    [Fact]
    public async Task GameService_WordHelpers_PrioritizeAnswerCandidatesAndCheckActive()
    {
        await using var context = TestHelpers.CreateDbContext();
        context.Words.AddRange(
            new Word { Text = "APPLE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true },
            new Word { Text = "XYLYL", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = false },
            new Word { Text = "INACT", Length = 5, Language = "en", IsActive = false, IsAnswerCandidate = true }
        );
        await context.SaveChangesAsync();

        Assert.True(await GameService.WordExistsAsync(context, "apple", "en"));
        Assert.True(await GameService.WordExistsAsync(context, "XYLYL", "en"));
        Assert.False(await GameService.WordExistsAsync(context, "INACT", "en"));

        var picked = await GameService.GetRandomWordAsync(context, 5, "en", answerCandidatesOnly: true);
        Assert.NotNull(picked);
        Assert.Equal("APPLE", picked!.Text);
    }

    [Theory]
    [InlineData(typeof(ValidationException), 400)]
    [InlineData(typeof(ConflictException), 409)]
    [InlineData(typeof(NotFoundException), 404)]
    [InlineData(typeof(AuthenticationException), 401)]
    public async Task GlobalExceptionHandler_MapsDomainExceptionsToExpectedHttpStatus(Type exType, int expectedStatus)
    {
        var envMock = new Mock<IHostEnvironment>();
        envMock.Setup(e => e.EnvironmentName).Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance, envMock.Object);

        var httpContext = new DefaultHttpContext();
        httpContext.Response.Body = new MemoryStream();

        var exception = (DomainException)Activator.CreateInstance(exType, "TEST_CODE", "Test failure")!;
        var handled = await handler.TryHandleAsync(httpContext, exception, CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(expectedStatus, httpContext.Response.StatusCode);

        httpContext.Response.Body.Position = 0;
        using var doc = await JsonDocument.ParseAsync(httpContext.Response.Body);
        Assert.Equal("TEST_CODE", doc.RootElement.GetProperty("errorCode").GetString());
        Assert.Equal("Test failure", doc.RootElement.GetProperty("message").GetString());
    }

    [Fact]
    public async Task GlobalExceptionHandler_InProduction_DoesNotLeakInternalExceptionDetails()
    {
        var envMock = new Mock<IHostEnvironment>();
        envMock.Setup(e => e.EnvironmentName).Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance, envMock.Object);

        var httpContext = new DefaultHttpContext();
        httpContext.Response.Body = new MemoryStream();

        await handler.TryHandleAsync(httpContext, new Exception("sensitive db connection string"), CancellationToken.None);

        Assert.Equal(500, httpContext.Response.StatusCode);
        httpContext.Response.Body.Position = 0;
        var json = await new StreamReader(httpContext.Response.Body).ReadToEndAsync();
        Assert.DoesNotContain("sensitive db connection string", json);
    }

    [Fact]
    public async Task GameController_GetTodayChallenge_RoutesGuestAndAuthenticatedProperly()
    {
        await using var context = TestHelpers.CreateDbContext();
        var user = new User { Username = "player", PasswordHash = "hash" };
        var word = new Word { Text = "CRANE", Length = 5, Language = "en", IsActive = true, IsAnswerCandidate = true };
        context.Users.Add(user);
        context.Words.Add(word);
        await context.SaveChangesAsync();

        var gameService = new GameService();
        var dailyService = new DailyChallengeService(context, gameService);
        var practiceService = new PracticeService(context, gameService);
        var controller = new GameController(dailyService, practiceService)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };

        var guestRes = await controller.GetTodayChallenge(5, "en") as OkObjectResult;
        Assert.NotNull(guestRes);

        controller.ControllerContext.HttpContext.User = new ClaimsPrincipal(
            new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()) }, "Test"));
        var authRes = await controller.GetTodayChallenge(5, "en") as OkObjectResult;
        Assert.NotNull(authRes);
    }
}
