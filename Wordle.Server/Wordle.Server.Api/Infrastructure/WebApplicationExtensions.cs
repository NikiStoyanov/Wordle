namespace Wordle.Server.Api.Infrastructure;

using Microsoft.Extensions.Options;
using Scalar.AspNetCore;
using Data;
using Features.Multiplayer;

public static class WebApplicationExtensions
{
    public static WebApplication StartBackgroundSeeding(this WebApplication app)
    {
        app.Lifetime.ApplicationStarted.Register(() =>
        {
            _ = Task.Run(() => app.SeedWordleDatabaseAsync());
        });

        return app;
    }

    public static async Task SeedWordleDatabaseAsync(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var services = scope.ServiceProvider;
        var logger = services.GetRequiredService<ILogger<Program>>();

        try
        {
            var context = services.GetRequiredService<WordleDbContext>();
            var dictSettings = services.GetRequiredService<IOptions<DictionariesSettings>>().Value;
            var dictionariesPath = Path.Combine(app.Environment.ContentRootPath, dictSettings.FolderName);

            await DbSeeder.SeedWordsAsync(context, dictionariesPath, logger, dictSettings);
            foreach (var lang in dictSettings.Languages.Keys)
            {
                await DbSeeder.SeedDailyChallengesAsync(context, DateTime.UtcNow.Date, logger, lang);
            }

            await DbSeeder.SeedAdminUserAsync(
                context,
                app.Configuration["AdminSeed:Username"],
                app.Configuration["AdminSeed:Password"],
                app.Environment.IsDevelopment(),
                logger);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error while seeding the database!");
        }
    }

    public static WebApplication UseWordlePipeline(this WebApplication app)
    {
        var corsSettings = app.Services.GetRequiredService<IOptions<CorsSettings>>().Value;
        var endpoints = app.Services.GetRequiredService<IOptions<EndpointsSettings>>().Value;

        app.UseExceptionHandler();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
            app.MapScalarApiReference();
        }

        app.UseHttpsRedirection();
        app.UseCors(corsSettings.PolicyName);
        app.UseRateLimiter();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapGet(endpoints.HealthPath, () => Results.Ok(new { status = "ok" }));
        app.MapControllers();
        app.MapHub<MultiplayerHub>(endpoints.MultiplayerHubPath);

        return app;
    }
}
