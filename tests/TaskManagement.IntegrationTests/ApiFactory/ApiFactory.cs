using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using TaskManagement.Infrastructure.Persistence;

namespace TaskManagement.IntegrationTests;

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    private readonly string _connectionString =
        Environment.GetEnvironmentVariable("TEST_DB_CONNECTION")?.Replace("{db}", $"TM_Tests_{Guid.NewGuid():N}")
        ?? $"Server=(localdb)\\MSSQLLocalDB;Database=TM_Tests_{Guid.NewGuid():N};Trusted_Connection=True;TrustServerCertificate=True";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");   // Program.cs only migrates/seeds in Development

        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = _connectionString,
            ["Jwt:Issuer"] = "TaskManagement.Tests",
            ["Jwt:Audience"] = "TaskManagement.Tests.Client",
            ["Jwt:SigningKey"] = "integration-tests-signing-key-at-least-32-chars-long!",
            ["Jwt:AccessTokenMinutes"] = "15",
            ["Jwt:RefreshTokenDays"] = "7"
        }));
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);
        using var scope = host.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.Migrate();   // uses YOUR migrations
        return host;
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();   // stop the host first so it releases its connections
        DropDatabase();              // then delete the throwaway database
        GC.SuppressFinalize(this);
    }

    private void DropDatabase()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(_connectionString).Options;
        using var db = new AppDbContext(options);
        db.Database.EnsureDeleted();
    }
}