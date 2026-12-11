using Microsoft.EntityFrameworkCore;
using TaskManagement.Application.Abstractions;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Infrastructure.Persistence.Repositories;

public sealed class TaskRepository(AppDbContext db) : ITaskRepository
{
    public Task<TaskItem?> GetOwnedAsync(Guid userId, Guid taskId, CancellationToken ct) =>
        db.Tasks.FirstOrDefaultAsync(t => t.Id == taskId && t.UserId == userId, ct);

    public void SetExpectedRowVersion(TaskItem task, byte[] rowVersion) =>
        db.Entry(task).Property(t => t.RowVersion).OriginalValue = rowVersion;   // → UPDATE ... WHERE RowVersion = @client

    public void Add(TaskItem task) => db.Tasks.Add(task);

    public void Remove(TaskItem task) => db.Tasks.Remove(task);
}