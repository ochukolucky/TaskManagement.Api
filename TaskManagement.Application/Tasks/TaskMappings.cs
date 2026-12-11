using System.Linq.Expressions;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Application.Tasks;

public static class TaskMappings
{
    // Single source of truth: EF translates this to a SQL SELECT; in-memory mapping reuses it.
    public static readonly Expression<Func<TaskItem, TaskResponse>> Projection = t =>
        new TaskResponse(t.Id, t.Title, t.Description, t.DueDateUtc, t.Priority, t.Status,
                         t.CreatedAtUtc, t.UpdatedAtUtc, t.RowVersion);

    private static readonly Func<TaskItem, TaskResponse> Compiled = Projection.Compile();

    public static TaskResponse ToResponse(this TaskItem task) => Compiled(task);
}