using TaskManagement.Domain.Entities;

namespace TaskManagement.UnitTests.Domain;

public class RefreshTokenTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 12, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void New_token_is_active_until_it_expires()
    {
        var token = RefreshToken.Create(Guid.NewGuid(), "hash", Now, TimeSpan.FromDays(7));

        Assert.True(token.IsActive(Now));
        Assert.True(token.IsActive(Now.AddDays(7).AddSeconds(-1)));
        Assert.False(token.IsActive(Now.AddDays(7)));   // expiry instant counts as expired
        Assert.True(token.IsExpired(Now.AddDays(8)));
    }

    [Fact]
    public void Revoke_deactivates_and_is_idempotent_keeping_the_first_reason()
    {
        var token = RefreshToken.Create(Guid.NewGuid(), "hash", Now, TimeSpan.FromDays(7));

        token.Revoke(Now, "Rotated", "next-hash");
        token.Revoke(Now.AddHours(1), "Logout");

        Assert.True(token.IsRevoked);
        Assert.False(token.IsActive(Now));
        Assert.Equal("Rotated", token.RevokedReason);
        Assert.Equal("next-hash", token.ReplacedByTokenHash);
        Assert.Equal(Now, token.RevokedAtUtc);
    }

    [Fact]
    public void Create_requires_a_hash_and_a_user()
    {
        Assert.Throws<ArgumentException>(() => RefreshToken.Create(Guid.NewGuid(), " ", Now, TimeSpan.FromDays(1)));
        Assert.Throws<ArgumentException>(() => RefreshToken.Create(Guid.Empty, "hash", Now, TimeSpan.FromDays(1)));
    }
}