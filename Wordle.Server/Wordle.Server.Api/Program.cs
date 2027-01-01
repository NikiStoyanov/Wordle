using Wordle.Server.Api.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddWordleCors(builder.Configuration)
    .AddWordleServices(builder.Configuration)
    .AddWordleRateLimiting(builder.Configuration)
    .AddWordleAuth(builder.Configuration);

var app = builder.Build();

app.UseWordlePipeline();
app.StartBackgroundSeeding();

app.Run();
