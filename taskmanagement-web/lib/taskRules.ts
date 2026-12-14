import type { TaskStatus } from "@/types/api";

// The same state machine the API enforces. The API is still the final judge.
export const allowedNextStatuses: Record<TaskStatus, TaskStatus[]> = {
  Pending: ["InProgress"],
  InProgress: ["Completed"],
  Completed: ["InProgress"], // reopen
};

export const statusLabels: Record<TaskStatus, string> = {
  Pending: "Pending",
  InProgress: "In progress",
  Completed: "Completed",
};