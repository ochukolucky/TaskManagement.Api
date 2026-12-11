using Microsoft.EntityFrameworkCore;
using TaskManagement.Application.Abstractions;
using TaskManagement.Application.Common;
using TaskManagement.Application.Tasks;
using TaskManagement.Domain.Entities;
using TaskManagement.Domain.Enums;

namespace TaskManagement.Infrastructure.Persistence.Queries;

public sealed class TaskQueries(AppDbContext db) : ITaskQueries
{
    public Task<TaskResponse?> GetByIdAsync(Guid userId, Guid taskId, CancellationToken ct) =>
        db.Tasks.AsNoTracking()
            .Where(t => t.Id == taskId && t.UserId == userId)
            .Select(TaskMappings.Projection)
            .FirstOrDefaultAsync(ct);

    public async Task<PagedResult<TaskResponse>> SearchAsync(Guid userId, TaskListQuery query, CancellationToken ct)
    {
        IQueryable<TaskItem> q = db.Tasks.AsNoTracking().Where(t => t.UserId == userId);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(t => t.Title.Contains(term));   // SQL Server's default CI collation = case-insensitive
        }
        if (query.Status is { } status) q = q.Where(t => t.Status == status);
        if (query.Priority is { } priority) q = q.Where(t => t.Priority == priority);

        var totalCount = await q.CountAsync(ct);

        var items = await ApplySort(q, query)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(TaskMappings.Projection)
            .ToListAsync(ct);

        return new PagedResult<TaskResponse>(items, query.Page, query.PageSize, totalCount);
    }

    public async Task<TaskSummaryResponse> GetSummaryAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken ct)
    {
        // One round trip: a single aggregate query, no rows loaded into memory.
        var summary = await db.Tasks.AsNoTracking()
            .Where(t => t.UserId == userId)
            .GroupBy(_ => 1)
            .Select(g => new TaskSummaryResponse(
                g.Count(),
                g.Count(t => t.Status == TaskItemStatus.Pending),
                g.Count(t => t.Status == TaskItemStatus.InProgress),
                g.Count(t => t.Status == TaskItemStatus.Completed),
                g.Count(t => t.Status != TaskItemStatus.Completed && t.DueDateUtc < nowUtc)))
            .FirstOrDefaultAsync(ct);

        return summary ?? new TaskSummaryResponse(0, 0, 0, 0, 0);   // user with no tasks
    }

    private static IOrderedQueryable<TaskItem> ApplySort(IQueryable<TaskItem> q, TaskListQuery query)
    {
        var asc = query.SortOrder == SortDirection.Asc;

        IOrderedQueryable<TaskItem> ordered = query.SortBy switch
        {
            TaskSortBy.Priority => asc ? q.OrderBy(t => t.Priority) : q.OrderByDescending(t => t.Priority),
            TaskSortBy.CreatedAt => asc ? q.OrderBy(t => t.CreatedAtUtc) : q.OrderByDescending(t => t.CreatedAtUtc),
            _ => asc ? q.OrderBy(t => t.DueDateUtc) : q.OrderByDescending(t => t.DueDateUtc),
        };

        return ordered.ThenBy(t => t.Id);   // deterministic tie-breaker, otherwise pages can repeat or skip rows
    }
}