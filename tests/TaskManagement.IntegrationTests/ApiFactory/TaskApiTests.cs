using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using TaskManagement.Application.Common;
using TaskManagement.Application.Tasks;
using TaskManagement.Domain.Entities;
using TaskManagement.Domain.Enums;
using TaskManagement.Infrastructure.Persistence;

namespace TaskManagement.IntegrationTests;

public sealed class TaskApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static HttpClient As(HttpClient c) => c;

    // ── Isolation ────────────────────────────────────────

    [Fact]
    public async Task User_cannot_read_update_or_delete_another_users_task()
    {
        var (alice, _) = await factory.NewUserAsync();
        var (bob, _) = await factory.NewUserAsync();
        var task = await alice.CreateTaskAsync("Alice private task");
        var url = $"/api/tasks/{task.Id}";

        var get = await bob.GetAsync(url);
        var put = await bob.PutAsJsonAsync(url,
            new UpdateTaskRequest("Hacked", null, task.DueDateUtc, task.Priority, task.Status, task.RowVersion), TestApi.Json);
        var delete = await bob.DeleteAsync(url);

        Assert.Equal(HttpStatusCode.NotFound, get.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, put.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);

        // Indistinguishable from a task that never existed: no existence leak
        var missing = await bob.GetAsync($"/api/tasks/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);

        // Alice's task is untouched, and Bob's list/summary are empty
        var still = await alice.GetFromJsonAsync<TaskResponse>(url, TestApi.Json);
        Assert.Equal("Alice private task", still!.Title);

        var bobList = await bob.GetFromJsonAsync<PagedResult<TaskResponse>>("/api/tasks", TestApi.Json);
        Assert.Empty(bobList!.Items);
        var bobSummary = await bob.GetFromJsonAsync<TaskSummaryResponse>("/api/tasks/summary", TestApi.Json);
        Assert.Equal(0, bobSummary!.Total);
    }

    // ── Concurrency ──────────────────────────────────────

    [Fact]
    public async Task Stale_RowVersion_update_returns_409_problem_details()
    {
        var (client, _) = await factory.NewUserAsync();
        var created = await client.CreateTaskAsync("Concurrent");
        var url = $"/api/tasks/{created.Id}";
        var update = new UpdateTaskRequest("Edit one", null, created.DueDateUtc, created.Priority, created.Status, created.RowVersion);

        var first = await client.PutAsJsonAsync(url, update, TestApi.Json);
        var second = await client.PutAsJsonAsync(url, update with { Title = "Edit two (stale)" }, TestApi.Json);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        var problem = await second.ReadProblemAsync();
        Assert.Equal(409, problem.GetProperty("status").GetInt32());
        Assert.True(problem.TryGetProperty("traceId", out _));

        var current = await client.GetFromJsonAsync<TaskResponse>(url, TestApi.Json);
        Assert.Equal("Edit one", current!.Title);   // the stale write did NOT overwrite
    }

    [Fact]
    public async Task Update_with_fresh_RowVersion_from_previous_response_succeeds()
    {
        var (client, _) = await factory.NewUserAsync();
        var created = await client.CreateTaskAsync("Chain");
        var url = $"/api/tasks/{created.Id}";

        var r1 = await client.PutAsJsonAsync(url,
            new UpdateTaskRequest("v1", null, created.DueDateUtc, created.Priority, created.Status, created.RowVersion), TestApi.Json);
        var v1 = (await r1.Content.ReadFromJsonAsync<TaskResponse>(TestApi.Json))!;
        var r2 = await client.PutAsJsonAsync(url,
            new UpdateTaskRequest("v2", null, v1.DueDateUtc, v1.Priority, v1.Status, v1.RowVersion), TestApi.Json);

        Assert.Equal(HttpStatusCode.OK, r2.StatusCode);
    }

    // ── Validation / ProblemDetails ──────────────────────

    [Fact]
    public async Task Create_with_past_due_date_returns_400_with_field_error_and_traceId()
    {
        var (client, _) = await factory.NewUserAsync();

        var res = await client.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("Late", null, DateTimeOffset.UtcNow.AddDays(-1), TaskPriority.Low), TestApi.Json);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var problem = await res.ReadProblemAsync();
        Assert.True(problem.GetProperty("errors").TryGetProperty("dueDateUtc", out _));
        Assert.True(problem.TryGetProperty("traceId", out _));
    }

    [Fact]
    public async Task Create_with_empty_title_returns_400_with_title_error()
    {
        var (client, _) = await factory.NewUserAsync();

        var res = await client.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("", null, DateTimeOffset.UtcNow.AddDays(1), TaskPriority.Low), TestApi.Json);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.True((await res.ReadProblemAsync()).GetProperty("errors").TryGetProperty("title", out _));
    }

    [Fact]
    public async Task Invalid_status_transition_returns_400_with_status_error()
    {
        var (client, _) = await factory.NewUserAsync();
        var created = await client.CreateTaskAsync("Jump");   // Pending

        var res = await client.PutAsJsonAsync($"/api/tasks/{created.Id}",
            new UpdateTaskRequest(created.Title, null, created.DueDateUtc, created.Priority,
                TaskItemStatus.Completed, created.RowVersion), TestApi.Json);   // Pending → Completed not allowed

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.True((await res.ReadProblemAsync()).GetProperty("errors").TryGetProperty("status", out _));
    }

    [Fact]
    public async Task Invalid_page_size_returns_400()
    {
        var (client, _) = await factory.NewUserAsync();

        var res = await client.GetAsync("/api/tasks?pageSize=1000");

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ── Search / filter / sort / paging (SQL-side) ───────

    [Fact]
    public async Task Paging_returns_correct_slice_and_metadata()
    {
        var (client, _) = await factory.NewUserAsync();
        for (var i = 1; i <= 12; i++) await client.CreateTaskAsync($"Task {i:00}", dueInDays: i);

        var page3 = await client.GetFromJsonAsync<PagedResult<TaskResponse>>(
            "/api/tasks?page=3&pageSize=5&sortBy=dueDate&sortOrder=asc", TestApi.Json);

        Assert.Equal(12, page3!.TotalCount);
        Assert.Equal(3, page3.TotalPages);
        Assert.Equal(3, page3.Page);
        Assert.Equal(5, page3.PageSize);
        Assert.Equal(2, page3.Items.Count);
        Assert.Equal(new[] { "Task 11", "Task 12" }, page3.Items.Select(t => t.Title));
    }

    [Fact]
    public async Task Search_is_case_insensitive_and_scoped_to_title()
    {
        var (client, _) = await factory.NewUserAsync();
        await client.CreateTaskAsync("Weekly MEETING");
        await client.CreateTaskAsync("meeting notes");
        await client.CreateTaskAsync("Buy groceries");

        var result = await client.GetFromJsonAsync<PagedResult<TaskResponse>>("/api/tasks?search=Meeting", TestApi.Json);

        Assert.Equal(2, result!.TotalCount);
        Assert.All(result.Items, t => Assert.Contains("meeting", t.Title, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Status_and_priority_filters_combine()
    {
        var (client, _) = await factory.NewUserAsync();
        var high = await client.CreateTaskAsync("High one", priority: TaskPriority.High);
        await client.CreateTaskAsync("Low one", priority: TaskPriority.Low);
        await client.PutAsJsonAsync($"/api/tasks/{high.Id}",
            new UpdateTaskRequest(high.Title, null, high.DueDateUtc, high.Priority, TaskItemStatus.InProgress, high.RowVersion), TestApi.Json);

        var inProgress = await client.GetFromJsonAsync<PagedResult<TaskResponse>>("/api/tasks?status=InProgress", TestApi.Json);
        var inProgressHigh = await client.GetFromJsonAsync<PagedResult<TaskResponse>>("/api/tasks?status=InProgress&priority=High", TestApi.Json);
        var pendingHigh = await client.GetFromJsonAsync<PagedResult<TaskResponse>>("/api/tasks?status=Pending&priority=High", TestApi.Json);

        Assert.Equal(1, inProgress!.TotalCount);
        Assert.Equal(1, inProgressHigh!.TotalCount);
        Assert.Equal(0, pendingHigh!.TotalCount);
    }

    [Fact]
    public async Task Sorting_by_priority_descending_puts_High_first()
    {
        var (client, _) = await factory.NewUserAsync();
        await client.CreateTaskAsync("L", priority: TaskPriority.Low);
        await client.CreateTaskAsync("H", priority: TaskPriority.High);
        await client.CreateTaskAsync("M", priority: TaskPriority.Medium);

        var result = await client.GetFromJsonAsync<PagedResult<TaskResponse>>(
            "/api/tasks?sortBy=priority&sortOrder=desc", TestApi.Json);

        Assert.Equal(new[] { "H", "M", "L" }, result!.Items.Select(t => t.Title));
    }

    // ── Dashboard + overdue (seeded directly: the API refuses past due dates on create) ─────

    [Fact]
    public async Task Summary_counts_by_status_and_overdue_using_sql_aggregation()
    {
        var (client, auth) = await factory.NewUserAsync();
        await client.CreateTaskAsync("Future pending");   // via API

        var past = DateTimeOffset.UtcNow.AddDays(-10);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            // Created 10 days ago with a due date 7 days ago → valid then, overdue now
            db.Tasks.Add(TaskItem.Create(auth.User.Id, "Old pending", null, past.AddDays(3), TaskPriority.High, past));

            var done = TaskItem.Create(auth.User.Id, "Old completed", null, past.AddDays(3), TaskPriority.Low, past);
            done.TransitionTo(TaskItemStatus.InProgress, past);
            done.TransitionTo(TaskItemStatus.Completed, past);
            db.Tasks.Add(done);

            await db.SaveChangesAsync();
        }

        var summary = await client.GetFromJsonAsync<TaskSummaryResponse>("/api/tasks/summary", TestApi.Json);

        Assert.Equal(3, summary!.Total);
        Assert.Equal(2, summary.Pending);
        Assert.Equal(0, summary.InProgress);
        Assert.Equal(1, summary.Completed);
        Assert.Equal(1, summary.Overdue);   // completed tasks are excluded from overdue
    }

    [Fact]
    public async Task Editing_an_overdue_task_without_changing_its_due_date_succeeds()
    {
        // Regression for the Update() bug found in code review.
        var (client, auth) = await factory.NewUserAsync();
        var past = DateTimeOffset.UtcNow.AddDays(-10);
        Guid id;

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var task = TaskItem.Create(auth.User.Id, "Overdue thing", null, past.AddDays(3), TaskPriority.Medium, past);
            db.Tasks.Add(task);
            await db.SaveChangesAsync();
            id = task.Id;
        }

        var current = (await client.GetFromJsonAsync<TaskResponse>($"/api/tasks/{id}", TestApi.Json))!;
        var res = await client.PutAsJsonAsync($"/api/tasks/{id}",
            new UpdateTaskRequest("Renamed overdue", null, current.DueDateUtc, current.Priority, current.Status, current.RowVersion),
            TestApi.Json);

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }
}