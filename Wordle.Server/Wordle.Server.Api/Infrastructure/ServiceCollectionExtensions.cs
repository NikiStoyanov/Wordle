namespace Wordle.Server.Api.Infrastructure;

using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Common;
using Common.Security;
using Data;
using Features.Admin;
using Features.Auth;
using Features.Game;
using Features.Multiplayer;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddWordleCors(this IServiceCollection services, IConfiguration configuration)
    {
        var corsSettings = configuration.GetSection(CorsSettings.SectionName).Get<CorsSettings>() ?? new CorsSettings();
        var corsOrigins = configuration.GetSection("AllowedOrigins").Get<string[]>()?
            .Where(o => !string.IsNullOrWhiteSpace(o))
            .ToArray() ?? Array.Empty<string>();

        services.AddCors(options =>
            options.AddPolicy(corsSettings.PolicyName, policy =>
                policy.WithOrigins(corsOrigins)
                      .AllowAnyHeader()
                      .AllowAnyMethod()
                      .AllowCredentials()
            )
        );

        return services;
    }

    public static IServiceCollection AddWordleServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<CorsSettings>(configuration.GetSection(CorsSettings.SectionName));
        services.Configure<EndpointsSettings>(configuration.GetSection(EndpointsSettings.SectionName));
        services.Configure<DictionariesSettings>(configuration.GetSection(DictionariesSettings.SectionName));
        services.Configure<CleanupSettings>(configuration.GetSection(CleanupSettings.SectionName));
        services.Configure<JwtSettings>(configuration.GetSection(JwtSettings.SectionName));

        services.AddDbContext<WordleDbContext>(options =>
            options.UseSqlServer(configuration.GetConnectionString("DefaultConnection")));

        services.AddScoped<TokenService>();
        services.AddScoped<AuthService>();
        services.AddScoped<GameService>();
        services.AddScoped<DailyChallengeService>();
        services.AddScoped<PracticeService>();
        services.AddScoped<MultiplayerService>();
        services.AddScoped<AdminService>();
        services.AddHostedService<RoomCleanupService>();

        services.AddSignalR();
        services.AddExceptionHandler<GlobalExceptionHandler>();
        services.AddProblemDetails();

        services.AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
            });

        services.AddOpenApi();

        return services;
    }

    public static IServiceCollection AddWordleAuth(this IServiceCollection services, IConfiguration configuration)
    {
        var jwt = configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>() ?? new JwtSettings();
        var endpoints = configuration.GetSection(EndpointsSettings.SectionName).Get<EndpointsSettings>() ?? new EndpointsSettings();

        if (string.IsNullOrWhiteSpace(jwt.Key) || Encoding.UTF8.GetByteCount(jwt.Key) < jwt.MinKeyBytes)
        {
            throw new InvalidOperationException($"Jwt:Key configuration must be set and at least {jwt.MinKeyBytes} bytes long.");
        }

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwt.Issuer,
                ValidAudience = jwt.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key))
            };

            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    var accessToken = context.Request.Query[endpoints.SignalRAccessTokenQueryKey];
                    var path = context.HttpContext.Request.Path;
                    if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments(endpoints.MultiplayerHubPath))
                    {
                        context.Token = accessToken;
                    }
                    return Task.CompletedTask;
                }
            };
        });

        return services;
    }

    public static IServiceCollection AddWordleRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var rateLimiting = configuration.GetSection(RateLimitingSettings.SectionName).Get<RateLimitingSettings>()
            ?? new RateLimitingSettings();

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.AddPolicy(rateLimiting.Auth.PolicyName, context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    factory: _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = rateLimiting.Auth.PermitLimit,
                        Window = TimeSpan.FromMinutes(rateLimiting.Auth.WindowMinutes),
                        QueueLimit = 0
                    }));

            options.AddPolicy(rateLimiting.Guess.PolicyName, context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    partitionKey: context.User?.Identity?.Name ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    factory: _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = rateLimiting.Guess.PermitLimit,
                        Window = TimeSpan.FromMinutes(rateLimiting.Guess.WindowMinutes),
                        QueueLimit = 0
                    }));
        });

        return services;
    }
}
