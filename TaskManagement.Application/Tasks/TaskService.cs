using FluentValidation;
using TaskManagement.Application.Abstractions;
using TaskManagement.Application.Common;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Application.Tasks;

public sealed class TaskService(
    ITaskRepository tasks,
    ITaskQueries queries,
    IUnitOfWork uow,
    ICurrentUser currentUser,
    TimeProvider clock,
    IValidator<CreateTaskRequest> createValidator,
    IValidator<UpdateTaskRequest> updateValidator,
    IValidator<TaskListQuery> listValidator) : ITaskService
{
    public async Task<TaskResponse> CreateAsync(CreateTaskRequest request, CancellationToken ct)
    {
        await createValidator.ValidateAndThrowAsync(request, ct);

        var task = TaskItem.Create(currentUser.UserId, request.Title, request.Description,
            request.DueDateUtc, request.Priority, clock.GetUtcNow());

        tasks.Add(task);
        await uow.SaveChangesAsync(ct);
        return task.ToResponse();          // RowVersion is populated by SQL Server on save
    }

    public async Task<TaskResponse> GetByIdAsync(Guid id, CancellationToken ct) =>
        await queries.GetByIdAsync(currentUser.UserId, id, ct)
            ?? throw new NotFoundException(nameof(TaskItem), id);

    public async Task<TaskResponse> UpdateAsync(Guid id, UpdateTaskRequest request, CancellationToken ct)
    {
        await updateValidator.ValidateAndThrowAsync(request, ct);

        // Ownership is part of the query: someone else's task is indistinguishable from a missing one → 404.
        var task = await tasks.GetOwnedAsync(currentUser.UserId, id, ct)
            ?? throw new NotFoundException(nameof(TaskItem), id);

        var now = clock.GetUtcNow();
        tasks.SetExpectedRowVersion(task, request.RowVersion);   // what the client last saw
        task.Update(request.Title, request.Description, request.DueDateUtc, request.Priority, now);
        task.TransitionTo(request.Status, now);

        await uow.SaveChangesAsync(ct);    // stale RowVersion → ConcurrencyConflictException → 409
        return task.ToResponse();
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var task = await tasks.GetOwnedAsync(currentUser.UserId, id, ct)
            ?? throw new NotFoundException(nameof(TaskItem), id);

        tasks.Remove(task);
        await uow.SaveChangesAsync(ct);
    }

    public async Task<PagedResult<TaskResponse>> ListAsync(TaskListQuery query, CancellationToken ct)
    {
        await listValidator.ValidateAndThrowAsync(query, ct);
        return await queries.SearchAsync(currentUser.UserId, query, ct);
    }

    public Task<TaskSummaryResponse> GetSummaryAsync(CancellationToken ct) =>
        queries.GetSummaryAsync(currentUser.UserId, clock.GetUtcNow(), ct);
}