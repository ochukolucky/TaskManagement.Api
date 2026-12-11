using TaskManagement.Application.Common;
using TaskManagement.Application.Tasks;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Application.Abstractions;

public interface IUnitOfWork
{
    /// Must translate DbUpdateConcurrencyException into ConcurrencyConflictException.
    Task SaveChangesAsync(CancellationToken ct);
}

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, CancellationToken ct);
    Task<User?> GetByEmailAsync(string normalizedEmail, CancellationToken ct);
    Task<bool> EmailExistsAsync(string normalizedEmail, CancellationToken ct);
    void Add(User user);
}

public interface IRefreshTokenRepository
{
    Task<RefreshToken?> GetByHashAsync(string tokenHash, CancellationToken ct);
    Task<IReadOnlyList<RefreshToken>> GetActiveForUserAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken ct);
    void Add(RefreshToken token);
}

/// Write side: tracked entities, always scoped by owner.
public interface ITaskRepository
{
    Task<TaskItem?> GetOwnedAsync(Guid userId, Guid taskId, CancellationToken ct);
    void SetExpectedRowVersion(TaskItem task, byte[] rowVersion);
    void Add(TaskItem task);
    void Remove(TaskItem task);
}

/// Read side: AsNoTracking + SQL-side filter/sort/page/aggregate + direct DTO projection.
public interface ITaskQueries
{
    Task<TaskResponse?> GetByIdAsync(Guid userId, Guid taskId, CancellationToken ct);
    Task<PagedResult<TaskResponse>> SearchAsync(Guid userId, TaskListQuery query, CancellationToken ct);
    Task<TaskSummaryResponse> GetSummaryAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken ct);
}