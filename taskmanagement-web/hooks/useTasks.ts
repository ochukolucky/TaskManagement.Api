import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { tasksApi } from "@/api/tasks";
import { useAuth } from "@/context/AuthContext";
import type { TaskListParams } from "@/types/api";

// Loads one page of the user's tasks. Whenever the params change (page, search, filters),
// React Query automatically loads the matching data.
export function useTasks(params: TaskListParams) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["tasks", "list", user?.id, params],
    queryFn: () => tasksApi.list(params),
    placeholderData: keepPreviousData, // keep the old rows on screen while the next page loads (no flicker)
  });
}