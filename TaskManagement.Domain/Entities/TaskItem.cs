using TaskManagement.Domain.Enums;
using TaskManagement.Domain.Exceptions;

namespace TaskManagement.Domain.Entities;

public class TaskItem
{
    public const int TitleMaxLength = 200;
    public const int DescriptionMaxLength = 2000;

    private static readonly IReadOnlyDictionary<TaskItemStatus, TaskItemStatus[]> AllowedTransitions =
        new Dictionary<TaskItemStatus, TaskItemStatus[]>
        {
            { TaskItemStatus.Pending,    new[] { TaskItemStatus.InProgress } },
            { TaskItemStatus.InProgress, new[] { TaskItemStatus.Completed } },
            { TaskItemStatus.Completed,  new[] { TaskItemStatus.InProgress } } // reopen
        };

    private TaskItem() { } // EF Core

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string Title { get; private set; } = default!;
    public string? Description { get; private set; }
    public DateTimeOffset DueDateUtc { get; private set; }
    public TaskPriority Priority { get; private set; }
    public TaskItemStatus Status { get; private set; }
    public byte[] RowVersion { get; private set; } = Array.Empty<byte>();
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static TaskItem Create(Guid userId, string title, string? description,
        DateTimeOffset dueDateUtc, TaskPriority priority, DateTimeOffset nowUtc)
    {
        var errors = new Dictionary<string, string[]>();

        if (userId == Guid.Empty)
            errors[nameof(UserId)] = new[] { "User ID cannot be empty." };

        var normalizedTitle = ValidateTitle(title, errors);
        var normalizedDescription = ValidateDescription(description, errors);
        var due = dueDateUtc.ToUniversalTime();

        if (due < nowUtc)
            errors[nameof(DueDateUtc)] = new[] { "Due date cannot be in the past." };

        if (!Enum.IsDefined(priority))
            errors[nameof(Priority)] = new[] { "Invalid priority." };

        if (errors.Count > 0) throw new DomainValidationException(errors);

        return new TaskItem
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Title = normalizedTitle,
            Description = normalizedDescription,
            DueDateUtc = due,
            Priority = priority,
            Status = TaskItemStatus.Pending,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc
        };
    }

    public void Update(string title, string? description, DateTimeOffset dueDateUtc,
        TaskPriority priority, DateTimeOffset nowUtc)
    {
        var errors = new Dictionary<string, string[]>();

        var normalizedTitle = ValidateTitle(title, errors);
        var normalizedDescription = ValidateDescription(description, errors);
        var due = dueDateUtc.ToUniversalTime();

        // Only reject a past date if the user is actually moving the date
        if (due != DueDateUtc && due < nowUtc)
            errors[nameof(DueDateUtc)] = new[] { "Due date cannot be moved into the past." };

        if (!Enum.IsDefined(priority))
            errors[nameof(Priority)] = new[] { "Invalid priority." };

        if (errors.Count > 0) throw new DomainValidationException(errors);

        Title = normalizedTitle;
        Description = normalizedDescription;
        DueDateUtc = due;
        Priority = priority;
        UpdatedAtUtc = nowUtc;
    }

    public bool CanTransitionTo(TaskItemStatus newStatus) =>
        AllowedTransitions.TryGetValue(Status, out var allowed) && allowed.Contains(newStatus);

    public void TransitionTo(TaskItemStatus newStatus, DateTimeOffset nowUtc)
    {
        if (newStatus == Status) return; // no-op

        if (!CanTransitionTo(newStatus))
        {
            throw new DomainValidationException(new Dictionary<string, string[]>
            {
                [nameof(Status)] = new[] { $"Transition from {Status} to {newStatus} is not allowed." }
            });
        }

        Status = newStatus;
        UpdatedAtUtc = nowUtc;
    }

    public bool IsOverdue(DateTimeOffset nowUtc) =>
        Status != TaskItemStatus.Completed && DueDateUtc < nowUtc;

    private static string ValidateTitle(string? title, Dictionary<string, string[]> errors)
    {
        var trimmed = title?.Trim() ?? string.Empty;

        if (trimmed.Length == 0)
            errors[nameof(Title)] = new[] { "Title is required." };
        else if (trimmed.Length > TitleMaxLength)
            errors[nameof(Title)] = new[] { $"Title cannot exceed {TitleMaxLength} characters." };

        return trimmed;
    }

    private static string? ValidateDescription(string? description, Dictionary<string, string[]> errors)
    {
        if (string.IsNullOrWhiteSpace(description)) return null;

        var trimmed = description.Trim();
        if (trimmed.Length > DescriptionMaxLength)
            errors[nameof(Description)] = new[] { $"Description cannot exceed {DescriptionMaxLength} characters." };

        return trimmed;
    }
}