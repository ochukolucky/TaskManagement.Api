using TaskManagement.Domain.Enums;

namespace TaskManagement.Application.Tasks;

public sealed record CreateTaskRequest(
    string Title, string? Description, DateTimeOffset DueDateUtc, TaskPriority Priority);

public sealed record UpdateTaskRequest(
    string Title, string? Description, DateTimeOffset DueDateUtc,
    TaskPriority Priority, TaskItemStatus Status, byte[] RowVersion);   // RowVersion round-trips as base64 JSON

public sealed record TaskResponse(
    Guid Id, string Title, string? Description, DateTimeOffset DueDateUtc,
    TaskPriority Priority, TaskItemStatus Status,
    DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc, byte[] RowVersion);

public sealed record TaskSummaryResponse(int Total, int Pending, int InProgress, int Completed, int Overdue);

public enum TaskSortBy { DueDate, Priority, CreatedAt }
public enum SortDirection { Asc, Desc }

public sealed record TaskListQuery
{
    public string? Search { get; init; }
    public TaskItemStatus? Status { get; init; }
    public TaskPriority? Priority { get; init; }
    public TaskSortBy SortBy { get; init; } = TaskSortBy.DueDate;
    public SortDirection SortOrder { get; init; } = SortDirection.Asc;
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}