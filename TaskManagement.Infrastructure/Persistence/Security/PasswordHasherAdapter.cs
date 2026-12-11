using Microsoft.AspNetCore.Identity;
using TaskManagement.Application.Abstractions;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Infrastructure.Security;

public sealed class PasswordHasherAdapter : Application.Abstractions.IPasswordHasher
{
    private readonly PasswordHasher<User> _inner = new();   // PBKDF2 + per-hash salt + versioned format

    public string Hash(string password) => _inner.HashPassword(null!, password);

    public bool Verify(string passwordHash, string password) =>
        _inner.VerifyHashedPassword(null!, passwordHash, password) != PasswordVerificationResult.Failed;
}