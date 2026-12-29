namespace Wordle.Server.Tests;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Wordle.Server.Api.Common.Security;
using Wordle.Server.Api.Data;

internal static class TestHelpers
{
    public static WordleDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<WordleDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new WordleDbContext(options);
    }

    public static TokenService CreateTokenService()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "SuperSecretTestKeyForWordleTests_AtLeast32BytesLong!",
                ["Jwt:Issuer"] = "WordleServerTest",
                ["Jwt:Audience"] = "WordleClientsTest"
            })
            .Build();
        return new TokenService(config);
    }
}
