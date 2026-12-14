import { useQuery } from "@tanstack/react-query";
import { tasksApi } from "@/api/tasks";
import { useAuth } from "@/context/AuthContext";

// Loads a single task by id.
export function useTask(id: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["tasks", "detail", user?.id, id],
    queryFn: () => tasksApi.get(id),
  });
}