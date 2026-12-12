using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using TaskManagement.Application.Abstractions;
using TaskManagement.Application.Auth;
using TaskManagement.Application.Common;
using TaskManagement.Domain.Entities;

namespace TaskManagement.UnitTests.Auth;

public class AuthServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 12, 10, 0, 0, TimeSpan.Zero);

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly IRefreshTokenRepository _refreshTokens = Substitute.For<IRefreshTokenRepository>();
    private readonly IUnitOfWork _uow = Substitute.For<IUnitOfWork>();
    private readonly IPasswordHasher _hasher = Substitute.For<IPasswordHasher>();
    private readonly ITokenService _tokens = Substitute.For<ITokenService>();
    private readonly FakeTimeProvider _clock = new(Now);
    private readonly AuthService _sut;

    public AuthServiceTests()
    {
        _tokens.RefreshTokenLifetime.Returns(TimeSpan.FromDays(7));
        _tokens.CreateAccessToken(Arg.Any<User>()).Returns(new AccessTokenResult("access", Now.AddMinutes(15)));
        _tokens.GenerateRefreshTokenValue().Returns("raw-new");
        _tokens.HashRefreshToken(Arg.Any<string>()).Returns(ci => "hash:" + ci.Arg<string>());
        _hasher.Hash(Arg.Any<string>()).Returns(ci => "hashed:" + ci.Arg<string>());

        _sut = new AuthService(_users, _refreshTokens, _uow, _hasher, _tokens, _clock,
            new RegisterRequestValidator(), new LoginRequestValidator(), new RefreshTokenRequestValidator());
    }

    private static User NewUser() => User.Create("Ada Lovelace", "ada@example.com", "hashed:Passw0rd1", Now);

    // ── Register ─────────────────────────────────────────

    [Fact]
    public async Task Register_normalizes_email_hashes_password_and_issues_tokens()
    {
        _users.EmailExistsAsync("john@example.com", Arg.Any<CancellationToken>()).Returns(false);

        var result = await _sut.RegisterAsync(new RegisterRequest("John", "John@Example.com", "Passw0rd1"), default);

        _users.Received(1).Add(Arg.Is<User>(u => u.Email == "john@example.com" && u.PasswordHash == "hashed:Passw0rd1"));
        _refreshTokens.Received(1).Add(Arg.Is<RefreshToken>(t => t.TokenHash == "hash:raw-new"));
        await _uow.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        Assert.Equal("access", result.AccessToken);
        Assert.Equal("raw-new", result.RefreshToken);   // raw goes to the client, only the hash is stored
    }

    [Fact]
    public async Task Register_with_existing_email_throws_Conflict_and_saves_nothing()
    {
        _users.EmailExistsAsync("john@example.com", Arg.Any<CancellationToken>()).Returns(true);

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.RegisterAsync(new RegisterRequest("John", "john@example.com", "Passw0rd1"), default));

        await _uow.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Register_with_weak_password_fails_validation()
    {
        await Assert.ThrowsAsync<FluentValidation.ValidationException>(() =>
            _sut.RegisterAsync(new RegisterRequest("John", "john@example.com", "weak"), default));
    }

    // ── Login ────────────────────────────────────────────

    [Fact]
    public async Task Login_with_unknown_email_and_wrong_password_give_the_same_error()
    {
        var user = NewUser();
        _users.GetByEmailAsync("ada@example.com", Arg.Any<CancellationToken>()).Returns(user);
        _users.GetByEmailAsync("nobody@example.com", Arg.Any<CancellationToken>()).Returns((User?)null);
        _hasher.Verify(Arg.Any<string>(), "wrong").Returns(false);

        var wrongPassword = await Assert.ThrowsAsync<AuthenticationFailedException>(() =>
            _sut.LoginAsync(new LoginRequest("ada@example.com", "wrong"), default));
        var unknownUser = await Assert.ThrowsAsync<AuthenticationFailedException>(() =>
            _sut.LoginAsync(new LoginRequest("nobody@example.com", "whatever"), default));

        Assert.Equal(wrongPassword.Message, unknownUser.Message);   // no account enumeration
    }

    [Fact]
    public async Task Login_with_correct_password_returns_tokens()
    {
        var user = NewUser();
        _users.GetByEmailAsync("ada@example.com", Arg.Any<CancellationToken>()).Returns(user);
        _hasher.Verify(user.PasswordHash, "Passw0rd1").Returns(true);

        var result = await _sut.LoginAsync(new LoginRequest("ADA@example.com", "Passw0rd1"), default);

        Assert.Equal(user.Id, result.User.Id);
        await _uow.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // ── Refresh ──────────────────────────────────────────

    [Fact]
    public async Task Refresh_rotates_the_token_and_links_old_to_new()
    {
        var user = NewUser();
        var old = RefreshToken.Create(user.Id, "hash:old", Now.AddHours(-1), TimeSpan.FromDays(7));
        _refreshTokens.GetByHashAsync("hash:old", Arg.Any<CancellationToken>()).Returns(old);
        _users.GetByIdAsync(user.Id, Arg.Any<CancellationToken>()).Returns(user);

        var result = await _sut.RefreshAsync(new RefreshTokenRequest("old"), default);

        Assert.True(old.IsRevoked);
        Assert.Equal("Rotated", old.RevokedReason);
        Assert.Equal("hash:raw-new", old.ReplacedByTokenHash);
        _refreshTokens.Received(1).Add(Arg.Is<RefreshToken>(t => t.TokenHash == "hash:raw-new"));
        Assert.Equal("raw-new", result.RefreshToken);
    }

    [Fact]
    public async Task Refresh_with_already_revoked_token_revokes_all_active_tokens_and_fails()
    {
        var userId = Guid.NewGuid();
        var reused = RefreshToken.Create(userId, "hash:old", Now.AddHours(-2), TimeSpan.FromDays(7));
        reused.Revoke(Now.AddHours(-1), "Rotated");
        var sibling = RefreshToken.Create(userId, "hash:sibling", Now.AddHours(-1), TimeSpan.FromDays(7));

        _refreshTokens.GetByHashAsync("hash:old", Arg.Any<CancellationToken>()).Returns(reused);
        _refreshTokens.GetActiveForUserAsync(userId, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(new List<RefreshToken> { sibling });

        await Assert.ThrowsAsync<AuthenticationFailedException>(() =>
            _sut.RefreshAsync(new RefreshTokenRequest("old"), default));

        Assert.True(sibling.IsRevoked);
        await _uow.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());   // persisted before throwing
    }

    [Fact]
    public async Task Refresh_with_expired_token_fails()
    {
        var user = NewUser();
        var expired = RefreshToken.Create(user.Id, "hash:old", Now.AddDays(-10), TimeSpan.FromDays(7));
        _refreshTokens.GetByHashAsync("hash:old", Arg.Any<CancellationToken>()).Returns(expired);

        await Assert.ThrowsAsync<AuthenticationFailedException>(() =>
            _sut.RefreshAsync(new RefreshTokenRequest("old"), default));
    }

    [Fact]
    public async Task Refresh_with_unknown_token_fails()
    {
        _refreshTokens.GetByHashAsync(Arg.Any<string>(), Arg.Any<CancellationToken>()).Returns((RefreshToken?)null);

        await Assert.ThrowsAsync<AuthenticationFailedException>(() =>
            _sut.RefreshAsync(new RefreshTokenRequest("nope"), default));
    }

    // ── Logout ───────────────────────────────────────────

    [Fact]
    public async Task Logout_revokes_the_token()
    {
        var token = RefreshToken.Create(Guid.NewGuid(), "hash:abc", Now, TimeSpan.FromDays(7));
        _refreshTokens.GetByHashAsync("hash:abc", Arg.Any<CancellationToken>()).Returns(token);

        await _sut.LogoutAsync(new RefreshTokenRequest("abc"), default);

        Assert.True(token.IsRevoked);
        Assert.Equal("Logout", token.RevokedReason);
    }

    [Fact]
    public async Task Logout_with_unknown_token_succeeds_silently()
    {
        _refreshTokens.GetByHashAsync(Arg.Any<string>(), Arg.Any<CancellationToken>()).Returns((RefreshToken?)null);

        await _sut.LogoutAsync(new RefreshTokenRequest("nope"), default);   // must not throw

        await _uow.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }
}