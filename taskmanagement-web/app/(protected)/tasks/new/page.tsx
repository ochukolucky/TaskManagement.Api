"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { tasksApi } from "@/api/tasks";
import { TaskForm } from "@/components/TaskForm";
import { localInputToUtcIso } from "@/lib/dates";

export default function NewTaskPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const createTask = useMutation({
    mutationFn: tasksApi.create,
    // The lists and the dashboard numbers are now out of date: mark them stale so they reload.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">New task</h1>

      <TaskForm
        mode="create"
         defaultValues={{
          title: "",
          description: "",
          dueDate: "",
          priority: "Medium",
          status: "Pending",
        }}
        submitLabel="Create task"
        onCancel={() => router.push("/tasks")}
        onSubmit={async (values) => {
          await createTask.mutateAsync({
            title: values.title.trim(),
            description: values.description.trim() || null,
            dueDateUtc: localInputToUtcIso(values.dueDate), // the user's local time -> UTC
            priority: values.priority,
          });
          router.push("/tasks");
        }}
      />
    </main>
  );
}