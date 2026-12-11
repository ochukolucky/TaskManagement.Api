using Microsoft.EntityFrameworkCore;
using TaskManagement.Application.Abstractions;
using TaskManagement.Domain.Entities;
using TaskManagement.Domain.Enums;

namespace TaskManagement.Infrastructure.Persistence.Seed;

public sealed class DbSeeder(AppDbContext db, IPasswordHasher hasher, TimeProvider clock)
{
    public const string DemoEmail = "demo@taskmanagement.local";
    public const string DemoPassword = "Demo@12345";

    public async Task SeedAsync(CancellationToken ct = default)
    {
        if (await db.Users.AnyAsync(u => u.Email == DemoEmail, ct)) return;   // idempotent

        var now = clock.GetUtcNow();
        var user = User.Create("Demo User", DemoEmail, hasher.Hash(DemoPassword), now);
        db.Users.Add(user);

        var samples = new (string Title, int DueInDays, TaskPriority Priority, TaskItemStatus Status)[]
        {
            ("Prepare sprint report",     -3, TaskPriority.High,   TaskItemStatus.Pending),     // overdue
            ("Fix login redirect bug",    -1, TaskPriority.High,   TaskItemStatus.InProgress),  // overdue
            ("Review pull requests",       1, TaskPriority.Medium, TaskItemStatus.InProgress),
            ("Team meeting notes",         2, TaskPriority.Low,    TaskItemStatus.Pending),
            ("Update API documentation",   5, TaskPriority.Medium, TaskItemStatus.Pending),
            ("Deploy staging build",       7, TaskPriority.High,   TaskItemStatus.Pending),
            ("Quarterly planning meeting", 10, TaskPriority.Medium, TaskItemStatus.Pending),
            ("Archive old tickets",       -5, TaskPriority.Low,    TaskItemStatus.Completed),
            ("Set up CI pipeline",        -2, TaskPriority.High,   TaskItemStatus.Completed),
        };

        foreach (var s in samples)
        {
            // Backdate creation so past due dates are valid "at creation time" under the domain rule.
            var createdAt = now.AddDays(Math.Min(s.DueInDays, 0) - 7);
            var task = TaskItem.Create(user.Id, s.Title, null, now.AddDays(s.DueInDays), s.Priority, createdAt);

            if (s.Status >= TaskItemStatus.InProgress) task.TransitionTo(TaskItemStatus.InProgress, now);
            if (s.Status == TaskItemStatus.Completed) task.TransitionTo(TaskItemStatus.Completed, now);

            db.Tasks.Add(task);
        }

        await db.SaveChangesAsync(ct);
    }
}