import { useMutation, useQueryClient } from "@tanstack/react-query";
import { tasksApi } from "@/api/tasks";
import { toApiError } from "@/lib/problem";

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    // After a delete, the lists and the dashboard numbers are out of date: reload them.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    onError: (error) => {
      // Already deleted elsewhere? The list is stale too, so refresh it.
      if (toApiError(error).status === 404) {
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
      }
    },
  });
}