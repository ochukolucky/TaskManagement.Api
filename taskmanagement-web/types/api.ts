// The shapes of data exchanged with the API.
// Field names match the API's JSON exactly (camelCase).

export type TaskStatus = "Pending" | "InProgress" | "Completed";
export type TaskPriority = "Low" | "Medium" | "High";
export type TaskSortBy = "dueDate" | "priority" | "createdAt";
export type SortOrder = "asc" | "desc";

export interface UserResponse {
  id: string;
  fullName: string;
  email: string;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  user: UserResponse;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TaskResponse {
  id: string;
  title: string;
  description: string | null;
  dueDateUtc: string; // ISO-8601 text exactly as the API sent it
  priority: TaskPriority;
  status: TaskStatus;
  createdAtUtc: string;
  updatedAtUtc: string;
  rowVersion: string; // base64 text; send it back unchanged when updating
}

export interface CreateTaskRequest {
  title: string;
  description?: string | null;
  dueDateUtc: string;
  priority: TaskPriority;
}

export interface UpdateTaskRequest extends CreateTaskRequest {
  status: TaskStatus;
  rowVersion: string;
}

export interface TaskListParams {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  sortBy?: TaskSortBy;
  sortOrder?: SortOrder;
  page?: number;
  pageSize?: number;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface TaskSummary {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  overdue: number;
}

/** The error format the API returns (RFC 9457 ProblemDetails). */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  errors?: Record<string, string[]>; // field name -> list of messages
}