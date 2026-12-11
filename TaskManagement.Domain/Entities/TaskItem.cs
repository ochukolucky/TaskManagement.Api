using System.Globalization;
using TaskManagement.Domain.Enums;

namespace TaskManagement.Domain.Entities
{
    public class TaskItem
    {
        public const int TitleMaxLength = 2000;

        // Note: Dictionary keys must be unique. To support reopening, 
        // Completed can transition back to Progress.
        private static readonly IReadOnlyDictionary<TaskItemStatus, TaskItemStatus[]>
            AllowedTransactions = new Dictionary<TaskItemStatus, TaskItemStatus[]>
            {
                { TaskItemStatus.Pending, new[] { TaskItemStatus.Progress } },
                { TaskItemStatus.Progress, new[] { TaskItemStatus.Completed } },
                { TaskItemStatus.Completed, new[] { TaskItemStatus.Progress } } // Reopen from Completed to Progress
            };

        private TaskItem() { } // EF Core constructor

        public Guid Id { get; private set; }

        public Guid UserId { get; private set; }

        public string Title { get; private set; } = default!;

        public string? Description { get; private set; } // Made nullable to match string? in Create

        public DateTimeOffset DueDateUtc { get; private set; }

        public TaskPriority Priority { get; private set; }

        public TaskItemStatus Status { get; private set; }

        public byte[] RowVersion { get; private set; } = Array.Empty<byte>();

        public DateTimeOffset CreatedAtUtc { get; private set; } = DateTimeOffset.UtcNow;

        public DateTimeOffset UpdatedAtUtc { get; private set; } = DateTimeOffset.UtcNow;

        public static TaskItem Create(Guid userId, string title, string? description, DateTimeOffset dueDateUtc, TaskPriority priority, DateTimeOffset nowUtc)
        {
            var errors = new Dictionary<string, string[]>();

            var normalizedTitle = NormalizeTitle(title, errors);
            var normalizedDescription = NormalizeDescription(description, errors);
            var normalizedDueDateUtc = NormalizeDueDateUtc(dueDateUtc, nowUtc, errors);

            if (userId == Guid.Empty)
            {
                errors.Add(nameof(UserId), new[] { "User ID cannot be empty." });
            }

            // Throw a domain exception if validation fails (e.g., FluentValidation or Custom ValidationException)
            if (errors.Any())
            {
                throw new ArgumentException("Task creation failed due to validation errors.", nameof(title));
            }

            return new TaskItem
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Title = normalizedTitle,
                Description = normalizedDescription,
                DueDateUtc = normalizedDueDateUtc,
                Priority = priority,
                Status = TaskItemStatus.Pending,
                CreatedAtUtc = nowUtc,
                UpdatedAtUtc = nowUtc
            };
        }

        // Helper method to transition status safely based on your state machine rules
        public void TransitionTo(TaskItemStatus newStatus, DateTimeOffset nowUtc)
        {
            if (!AllowedTransactions.ContainsKey(Status) || !AllowedTransactions[Status].Contains(newStatus))
            {
                throw new InvalidOperationException($"Transition from {Status} to {newStatus} is not allowed.");
            }

            Status = newStatus;
            UpdatedAtUtc = nowUtc;
        }

        #region Normalization Helpers

        private static string NormalizeTitle(string title, Dictionary<string, string[]> errors)
        {
            if (string.IsNullOrWhiteSpace(title))
            {
                errors.Add(nameof(Title), new[] { "Title is required and cannot be empty." });
                return string.Empty;
            }

            var trimmed = title.Trim();

            if (trimmed.Length > TitleMaxLength)
            {
                errors.Add(nameof(Title), new[] { $"Title cannot exceed {TitleMaxLength} characters." });
            }

            // Apply Title Case normalization (lowercase first to handle ALL CAPS)
            return CultureInfo.CurrentCulture.TextInfo.ToTitleCase(trimmed.ToLowerInvariant());
        }

        private static string? NormalizeDescription(string? description, Dictionary<string, string[]> errors)
        {
            if (string.IsNullOrWhiteSpace(description))
            {
                return null;
            }

            return description.Trim();
        }

        private static DateTimeOffset NormalizeDueDateUtc(DateTimeOffset dueDateUtc, DateTimeOffset nowUtc, Dictionary<string, string[]> errors)
        {
            if (dueDateUtc < nowUtc)
            {
                errors.Add(nameof(DueDateUtc), new[] { "Due date cannot be in the past." });
            }

            return dueDateUtc;
        }

        public void Update(string title, string? description, DateTimeOffset dueDateUtc, TaskPriority priority, DateTimeOffset nowUtc)
        {
            var errors = new Dictionary<string, string[]>();
            var normalizedTitle = NormalizeTitle(title, errors);
            var normalizedDescription = NormalizeDescription(description, errors);
            var normalizedDueDateUtc = NormalizeDueDateUtc(dueDateUtc, nowUtc, errors);
            // Throw a domain exception if validation fails
            if (errors.Any())
            {
                throw new ArgumentException("Task update failed due to validation errors.", nameof(title));
            }
            Title = normalizedTitle;
            Description = normalizedDescription;
            if (dueDateUtc != DueDateUtc && dueDateUtc < nowUtc)
            {
                errors["dueDateUtc"] = new[] { "New Date cannot be moved into past" };
            }
            DueDateUtc = normalizedDueDateUtc;
            Priority = priority;
            UpdatedAtUtc = nowUtc;
        }

        public bool CanTransitionTo(TaskItemStatus newStatus)
        {
            return AllowedTransactions.ContainsKey(Status) && AllowedTransactions[Status].Contains(newStatus);
        }



        #endregion
    }

}