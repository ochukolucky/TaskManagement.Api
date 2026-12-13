import { useQuery } from "@tanstack/react-query";
import { tasksApi } from "@/api/tasks";
import { useAuth } from "@/context/AuthContext";

// Loads the dashboard numbers. React Query remembers (caches) the result under the "key".
export function useTaskSummary() {
  const { user } = useAuth();

  return useQuery({
    // The key identifies this data. It includes the user's id so that two different
    // accounts on the same browser never see each other's cached numbers.
    queryKey: ["tasks", "summary", user?.id],
    queryFn: tasksApi.summary,
  });
}