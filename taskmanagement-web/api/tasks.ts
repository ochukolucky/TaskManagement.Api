import { api } from "@/api/client";
import type {
  CreateTaskRequest,
  PagedResult,
  TaskListParams,
  TaskResponse,
  TaskSummary,
  UpdateTaskRequest,
} from "@/types/api";

// I remove empty filters so we don't send things like "?search=&status=" to the server.
function cleanParams(params: TaskListParams) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ""),
  );
}

export const tasksApi = {
  list: async (params: TaskListParams = {}) =>
    (await api.get<PagedResult<TaskResponse>>("/tasks", { params: cleanParams(params) })).data,

  summary: async () => (await api.get<TaskSummary>("/tasks/summary")).data,

  get: async (id: string) => (await api.get<TaskResponse>(`/tasks/${id}`)).data,

  create: async (body: CreateTaskRequest) =>
    (await api.post<TaskResponse>("/tasks", body)).data,

  update: async (id: string, body: UpdateTaskRequest) =>
    (await api.put<TaskResponse>(`/tasks/${id}`, body)).data,

  remove: async (id: string) => {
    await api.delete(`/tasks/${id}`);
  },
};