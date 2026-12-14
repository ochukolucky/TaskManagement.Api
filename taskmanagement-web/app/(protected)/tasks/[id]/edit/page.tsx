"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { tasksApi } from "@/api/tasks";
import { TaskForm } from "@/components/TaskForm";
import { useTask } from "@/hooks/useTask";
import { localInputToUtcIso, utcIsoToLocalInput } from "@/lib/dates";
import { toApiError } from "@/lib/problem";
import { allowedNextStatuses } from "@/lib/taskRules";
import type { UpdateTaskRequest } from "@/types/api";

export default function EditTaskPage() {
  const { id } = useParams<{ id: string }>(); // the [id] part of the URL
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: task, isLoading, isError, error, refetch } = useTask(id);
  const [conflict, setConflict] = useState(false); // true after the API answered 409

  const updateTask = useMutation({
    mutationFn: (args: { id: string; body: UpdateTaskRequest }) =>
      tasksApi.update(args.id, args.body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const notFound = isError && toApiError(error).status === 404;

  // Fetch the newest version. The form is keyed by rowVersion, so it rebuilds itself with the new values.
  async function loadLatest() {
    await refetch();
    setConflict(false);
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">Edit task</h1>

      {isLoading && (
        <p role="status" className="text-gray-400">
          Loading task...
        </p>
      )}

      {notFound && (
        <p className="text-gray-400">
          This task was not found.{" "}
          <Link href="/tasks" className="text-blue-400 underline">
            Back to tasks
          </Link>
        </p>
      )}

      {isError && !notFound && (
        <div role="alert" className="space-y-2 rounded bg-red-900/40 p-4 text-red-200">
          <p>{toApiError(error).detail}</p>
          <button onClick={() => refetch()} className="rounded bg-red-600 px-3 py-1 text-white">
            Try again
          </button>
        </div>
      )}

      {task && !isError && (
        <>
          {conflict && (
            <div
              role="alert"
              className="space-y-2 rounded border border-amber-500/50 bg-amber-500/10 p-4 text-amber-200"
            >
              <p className="font-medium">This task was changed somewhere else while you were editing.</p>
              <p className="text-sm">
                Your changes were not saved. Load the latest version, then make your changes again.
              </p>
              <button
                onClick={loadLatest}
                className="rounded bg-amber-600 px-3 py-1 text-sm text-white hover:bg-amber-700"
              >
                Load latest version
              </button>
            </div>
          )}

          <TaskForm
            key={task.rowVersion}
            mode="edit"
            defaultValues={{
              title: task.title,
              description: task.description ?? "",
              dueDate: utcIsoToLocalInput(task.dueDateUtc),
              priority: task.priority,
              status: task.status,
            }}
            statusOptions={[task.status, ...allowedNextStatuses[task.status]]}
            submitLabel="Save changes"
            onCancel={() => router.push("/tasks")}
            onSubmit={async (values) => {
              // Untouched date -> send the original text back exactly, so seconds are never altered.
              const dateUnchanged = values.dueDate === utcIsoToLocalInput(task.dueDateUtc);

              try {
                await updateTask.mutateAsync({
                  id: task.id,
                  body: {
                    title: values.title.trim(),
                    description: values.description.trim() || null,
                    dueDateUtc: dateUnchanged ? task.dueDateUtc : localInputToUtcIso(values.dueDate),
                    priority: values.priority,
                    status: values.status,
                    rowVersion: task.rowVersion, // proves which version the user was editing
                  },
                });
              } catch (e) {
                if (toApiError(e).status === 409) {
                  setConflict(true); // show the banner; do not leave the page, do not lose the typing
                  return;
                }
                throw e; // other errors are shown by the form itself
              }

              router.push("/tasks");
            }}
          />
        </>
      )}
    </main>
  );
}