using TaskManagement.Domain.Entities;
using TaskManagement.Domain.Enums;
using TaskManagement.Domain.Exceptions;

namespace TaskManagement.UnitTests.Domain;

public class TaskItemTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 12, 10, 0, 0, TimeSpan.Zero);

    private static TaskItem NewTask(DateTimeOffset? due = null, DateTimeOffset? createdAt = null) =>
        TaskItem.Create(Guid.NewGuid(), "Write report", "Quarterly numbers", due ?? Now.AddDays(2),
            TaskPriority.Medium, createdAt ?? Now);

    [Fact]
    public void Create_with_valid_data_starts_Pending_and_trims_text()
    {
        var task = TaskItem.Create(Guid.NewGuid(), "  Write report  ", "  notes  ", Now.AddDays(1), TaskPriority.High, Now);

        Assert.Equal("Write report", task.Title);
        Assert.Equal("notes", task.Description);
        Assert.Equal(TaskItemStatus.Pending, task.Status);
        Assert.Equal(Now, task.CreatedAtUtc);
        Assert.Equal(Now, task.UpdatedAtUtc);
    }

    [Fact]
    public void Create_with_past_due_date_throws_with_DueDateUtc_error()
    {
        var ex = Assert.Throws<DomainValidationException>(() =>
            TaskItem.Create(Guid.NewGuid(), "Late", null, Now.AddMinutes(-1), TaskPriority.Low, Now));

        Assert.Contains("DueDateUtc", ex.Errors.Keys);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_with_blank_title_throws(string title)
    {
        var ex = Assert.Throws<DomainValidationException>(() =>
            TaskItem.Create(Guid.NewGuid(), title, null, Now.AddDays(1), TaskPriority.Low, Now));

        Assert.Contains("Title", ex.Errors.Keys);
    }

    [Fact]
    public void Create_with_title_over_200_chars_throws()
    {
        var ex = Assert.Throws<DomainValidationException>(() =>
            TaskItem.Create(Guid.NewGuid(), new string('x', 201), null, Now.AddDays(1), TaskPriority.Low, Now));

        Assert.Contains("Title", ex.Errors.Keys);
    }

    [Fact]
    public void Create_with_description_over_2000_chars_throws()
    {
        var ex = Assert.Throws<DomainValidationException>(() =>
            TaskItem.Create(Guid.NewGuid(), "ok", new string('x', 2001), Now.AddDays(1), TaskPriority.Low, Now));

        Assert.Contains("Description", ex.Errors.Keys);
    }

    [Fact]
    public void Create_with_empty_user_id_throws()
    {
        var ex = Assert.Throws<DomainValidationException>(() =>
            TaskItem.Create(Guid.Empty, "ok", null, Now.AddDays(1), TaskPriority.Low, Now));

        Assert.Contains("UserId", ex.Errors.Keys);
    }

    [Fact]
    public void Create_collects_all_errors_not_just_the_first()
    {
        var ex = Assert.Throws<DomainValidationException>(() =>
            TaskItem.Create(Guid.Empty, "", null, Now.AddDays(-1), TaskPriority.Low, Now));

        Assert.True(ex.Errors.Count >= 3);
    }

    [Fact]
    public void Create_normalizes_due_date_to_UTC_offset()
    {
        var dueInKl = Now.AddDays(1).ToOffset(TimeSpan.FromHours(8));

        var task = TaskItem.Create(Guid.NewGuid(), "tz", null, dueInKl, TaskPriority.Low, Now);

        Assert.Equal(TimeSpan.Zero, task.DueDateUtc.Offset);
        Assert.Equal(dueInKl.UtcDateTime, task.DueDateUtc.UtcDateTime);
    }

    [Fact]
    public void Update_of_overdue_task_without_moving_due_date_succeeds()
    {
        // Regression: editing the title of an already-overdue task must not trip the past-date rule.
        var created = Now.AddDays(-10);
        var due = Now.AddDays(-5);
        var task = NewTask(due, created);

        task.Update("Renamed", null, due, TaskPriority.High, Now);

        Assert.Equal("Renamed", task.Title);
        Assert.Equal(TaskPriority.High, task.Priority);
        Assert.Equal(Now, task.UpdatedAtUtc);
    }

    [Fact]
    public void Update_moving_due_date_into_the_past_throws_and_leaves_task_unchanged()
    {
        var task = NewTask();
        var originalTitle = task.Title;

        var ex = Assert.Throws<DomainValidationException>(() =>
            task.Update("New title", null, Now.AddDays(-1), TaskPriority.Low, Now));

        Assert.Contains("DueDateUtc", ex.Errors.Keys);
        Assert.Equal(originalTitle, task.Title);   // nothing is half-applied
    }

    [Theory]
    [InlineData(TaskItemStatus.Pending, TaskItemStatus.InProgress)]
    [InlineData(TaskItemStatus.InProgress, TaskItemStatus.Completed)]
    [InlineData(TaskItemStatus.Completed, TaskItemStatus.InProgress)]
    public void Allowed_transitions_succeed(TaskItemStatus from, TaskItemStatus to)
    {
        var task = TaskInStatus(from);

        task.TransitionTo(to, Now.AddHours(1));

        Assert.Equal(to, task.Status);
        Assert.Equal(Now.AddHours(1), task.UpdatedAtUtc);
    }

    [Theory]
    [InlineData(TaskItemStatus.Pending, TaskItemStatus.Completed)]
    [InlineData(TaskItemStatus.InProgress, TaskItemStatus.Pending)]
    [InlineData(TaskItemStatus.Completed, TaskItemStatus.Pending)]
    public void Disallowed_transitions_throw_and_keep_status(TaskItemStatus from, TaskItemStatus to)
    {
        var task = TaskInStatus(from);

        var ex = Assert.Throws<DomainValidationException>(() => task.TransitionTo(to, Now));

        Assert.Contains("Status", ex.Errors.Keys);
        Assert.Equal(from, task.Status);
        Assert.False(task.CanTransitionTo(to));
    }

    [Fact]
    public void Transition_to_same_status_is_a_noop()
    {
        var task = NewTask();

        task.TransitionTo(TaskItemStatus.Pending, Now.AddHours(5));

        Assert.Equal(Now, task.UpdatedAtUtc);
    }

    [Theory]
    [InlineData(TaskItemStatus.Pending, -1, true)]       // past due, not done
    [InlineData(TaskItemStatus.InProgress, -1, true)]
    [InlineData(TaskItemStatus.Completed, -1, false)]    // done tasks are never overdue
    [InlineData(TaskItemStatus.Pending, 1, false)]       // future
    [InlineData(TaskItemStatus.Pending, 0, false)]       // due exactly now: strictly-less-than
    public void IsOverdue_follows_the_spec(TaskItemStatus status, int dueOffsetDays, bool expected)
    {
        var created = Now.AddDays(-30);
        var task = NewTask(Now.AddDays(dueOffsetDays), created);
        MoveTo(task, status, created);

        Assert.Equal(expected, task.IsOverdue(Now));
    }

    private static TaskItem TaskInStatus(TaskItemStatus status)
    {
        var task = NewTask();
        MoveTo(task, status, Now);
        return task;
    }

    private static void MoveTo(TaskItem task, TaskItemStatus status, DateTimeOffset at)
    {
        if (status >= TaskItemStatus.InProgress) task.TransitionTo(TaskItemStatus.InProgress, at);
        if (status == TaskItemStatus.Completed) task.TransitionTo(TaskItemStatus.Completed, at);
    }
}