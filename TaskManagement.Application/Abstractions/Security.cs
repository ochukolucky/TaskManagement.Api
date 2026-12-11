using TaskManagement.Domain.Entities;

namespace TaskManagement.Application.Abstractions;

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string passwordHash, string password);
}

public sealed record AccessTokenResult(string Token, DateTimeOffset ExpiresAtUtc);

public interface ITokenService
{
    AccessTokenResult CreateAccessToken(User user);
    string GenerateRefreshTokenValue();               // cryptographically random, raw value sent to client
    string HashRefreshToken(string rawToken);         // what we store (SHA-256)
    TimeSpan RefreshTokenLifetime { get; }
}

/// Implemented in the API layer from verified JWT claims. Never from request bodies.
public interface ICurrentUser
{
    Guid UserId { get; }   // throws if not authenticated
}