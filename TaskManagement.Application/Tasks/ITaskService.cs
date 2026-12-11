using TaskManagement.Application.Common;

namespace TaskManagement.Application.Tasks;

public interface ITaskService
{
    Task<TaskResponse> CreateAsync(CreateTaskRequest request, CancellationToken ct);
    Task<TaskResponse> GetByIdAsync(Guid id, CancellationToken ct);
    Task<TaskResponse> UpdateAsync(Guid id, UpdateTaskRequest request, CancellationToken ct);
    Task DeleteAsync(Guid id, CancellationToken ct);
    Task<PagedResult<TaskResponse>> ListAsync(TaskListQuery query, CancellationToken ct);
    Task<TaskSummaryResponse> GetSummaryAsync(CancellationToken ct);
}