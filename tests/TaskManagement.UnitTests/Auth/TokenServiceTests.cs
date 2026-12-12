using System.IdentityModel.Tokens.Jwt;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using TaskManagement.Domain.Entities;
using TaskManagement.Infrastructure.Security;

namespace TaskManagement.UnitTests.Auth;

public class TokenServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 12, 10, 0, 0, TimeSpan.Zero);

    private static TokenService CreateSut() => new(
        Options.Create(new JwtOptions
        {
            Issuer = "test-issuer",
            Audience = "test-audience",
            SigningKey = "unit-test-signing-key-that-is-at-least-32-chars!",
            AccessTokenMinutes = 15,
            RefreshTokenDays = 7
        }),
        new FakeTimeProvider(Now));

    [Fact]
    public void Access_token_carries_user_id_and_expires_in_15_minutes()
    {
        var user = User.Create("Ada", "ada@example.com", "hash", Now);

        var result = CreateSut().CreateAccessToken(user);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(result.Token);

        Assert.Equal(user.Id.ToString(), jwt.Claims.First(c => c.Type == "sub").Value);
        Assert.Equal("test-issuer", jwt.Issuer);
        Assert.Equal(Now.AddMinutes(15), result.ExpiresAtUtc);
        Assert.Equal(Now.AddMinutes(15).UtcDateTime, jwt.ValidTo);
    }

    [Fact]
    public void Refresh_token_values_are_unique_and_long()
    {
        var sut = CreateSut();

        var a = sut.GenerateRefreshTokenValue();
        var b = sut.GenerateRefreshTokenValue();

        Assert.NotEqual(a, b);
        Assert.True(a.Length >= 80);
    }

    [Fact]
    public void Refresh_token_hash_is_deterministic_and_never_the_raw_value()
    {
        var sut = CreateSut();
        var raw = sut.GenerateRefreshTokenValue();

        var h1 = sut.HashRefreshToken(raw);
        var h2 = sut.HashRefreshToken(raw);

        Assert.Equal(h1, h2);
        Assert.NotEqual(raw, h1);
        Assert.Equal(64, h1.Length);   // SHA-256 as hex
    }

    [Fact]
    public void Refresh_lifetime_comes_from_options()
    {
        Assert.Equal(TimeSpan.FromDays(7), CreateSut().RefreshTokenLifetime);
    }
}