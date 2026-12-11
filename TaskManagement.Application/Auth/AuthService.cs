using FluentValidation;
using TaskManagement.Application.Abstractions;
using TaskManagement.Application.Common;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Application.Auth;

public sealed class AuthService(
    IUserRepository users,
    IRefreshTokenRepository refreshTokens,
    IUnitOfWork uow,
    IPasswordHasher hasher,
    ITokenService tokens,
    TimeProvider clock,
    IValidator<RegisterRequest> registerValidator,
    IValidator<LoginRequest> loginValidator,
    IValidator<RefreshTokenRequest> refreshValidator) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct)
    {
        await registerValidator.ValidateAndThrowAsync(request, ct);

        var now = clock.GetUtcNow();
        var email = User.NormalizeEmail(request.Email);

        if (await users.EmailExistsAsync(email, ct))
            throw new ConflictException("An account with this email already exists.");

        var user = User.Create(request.FullName, email, hasher.Hash(request.Password), now);
        users.Add(user);

        var response = IssueTokens(user, now);
        await uow.SaveChangesAsync(ct);   // unique index on Email is the final guard against races
        return response;
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        await loginValidator.ValidateAndThrowAsync(request, ct);

        var user = await users.GetByEmailAsync(User.NormalizeEmail(request.Email), ct);

        // Same message for "no such user" and "wrong password": no account enumeration.
        if (user is null || !hasher.Verify(user.PasswordHash, request.Password))
            throw new AuthenticationFailedException("Invalid email or password.");

        var response = IssueTokens(user, clock.GetUtcNow());
        await uow.SaveChangesAsync(ct);
        return response;
    }

    public async Task<AuthResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken ct)
    {
        await refreshValidator.ValidateAndThrowAsync(request, ct);

        var now = clock.GetUtcNow();
        var existing = await refreshTokens.GetByHashAsync(tokens.HashRefreshToken(request.RefreshToken), ct)
            ?? throw new AuthenticationFailedException("Invalid refresh token.");

        if (existing.IsRevoked)
        {
            // A rotated/revoked token was presented again: likely stolen. Kill the whole session family.
            var active = await refreshTokens.GetActiveForUserAsync(existing.UserId, now, ct);
            foreach (var t in active) t.Revoke(now, "Reuse of revoked token detected");
            await uow.SaveChangesAsync(ct);   // persist BEFORE throwing
            throw new AuthenticationFailedException("Invalid refresh token.");
        }

        if (existing.IsExpired(now))
            throw new AuthenticationFailedException("Refresh token expired.");

        var user = await users.GetByIdAsync(existing.UserId, ct)
            ?? throw new AuthenticationFailedException("Invalid refresh token.");

        var response = IssueTokens(user, now);
        existing.Revoke(now, "Rotated", tokens.HashRefreshToken(response.RefreshToken));
        await uow.SaveChangesAsync(ct);
        return response;
    }

    public async Task LogoutAsync(RefreshTokenRequest request, CancellationToken ct)
    {
        await refreshValidator.ValidateAndThrowAsync(request, ct);

        var existing = await refreshTokens.GetByHashAsync(tokens.HashRefreshToken(request.RefreshToken), ct);
        if (existing is { IsRevoked: false })
        {
            existing.Revoke(clock.GetUtcNow(), "Logout");
            await uow.SaveChangesAsync(ct);
        }
        // Idempotent: unknown/already-revoked tokens still succeed, so nothing leaks.
    }

    private AuthResponse IssueTokens(User user, DateTimeOffset now)
    {
        var access = tokens.CreateAccessToken(user);
        var raw = tokens.GenerateRefreshTokenValue();
        var entity = RefreshToken.Create(user.Id, tokens.HashRefreshToken(raw), now, tokens.RefreshTokenLifetime);
        refreshTokens.Add(entity);

        return new AuthResponse(
            access.Token, access.ExpiresAtUtc,
            raw, entity.ExpiresAtUtc,
            new UserResponse(user.Id, user.FullName, user.Email));
    }
}