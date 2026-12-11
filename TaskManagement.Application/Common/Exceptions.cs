namespace TaskManagement.Application.Common;

public sealed class NotFoundException(string resource, object key)
    : Exception($"{resource} '{key}' was not found.");            // → 404

public sealed class ConflictException(string message)
    : Exception(message);                                          // → 409 (e.g. duplicate email)

public sealed class ConcurrencyConflictException(string message)
    : Exception(message);                                          // → 409 (stale RowVersion)

public sealed class AuthenticationFailedException(string message)
    : Exception(message);                                          // → 401