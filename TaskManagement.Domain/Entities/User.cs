using TaskManagement.Domain.Exceptions;

namespace TaskManagement.Domain.Entities;

public class User
{
    public const int FullNameMaxLength = 150;
    public const int EmailMaxLength = 256;

    private User() { }

    public Guid Id { get; private set; }
    public string FullName { get; private set; } = default!;
    public string Email { get; private set; } = default!;   // stored normalized (lowercase)
    public string PasswordHash { get; private set; } = default!;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    public static User Create(string fullName, string email, string passwordHash, DateTimeOffset nowUtc)
    {
        var errors = new Dictionary<string, string[]>();

        var name = fullName?.Trim() ?? string.Empty;
        if (name.Length == 0 || name.Length > FullNameMaxLength)
            errors[nameof(FullName)] = new[] { $"Full name is required and cannot exceed {FullNameMaxLength} characters." };

        var normalizedEmail = string.IsNullOrWhiteSpace(email) ? string.Empty : NormalizeEmail(email);
        if (normalizedEmail.Length == 0 || normalizedEmail.Length > EmailMaxLength)
            errors[nameof(Email)] = new[] { "A valid email is required." };

        if (string.IsNullOrWhiteSpace(passwordHash))
            errors[nameof(PasswordHash)] = new[] { "Password hash is required." };

        if (errors.Count > 0) throw new DomainValidationException(errors);

        return new User
        {
            Id = Guid.NewGuid(),
            FullName = name,
            Email = normalizedEmail,
            PasswordHash = passwordHash,
            CreatedAtUtc = nowUtc
        };
    }
}