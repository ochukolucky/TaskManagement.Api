"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useDeleteTask } from "@/hooks/useDeleteTask";
import { useTask } from "@/hooks/useTask";
import { formatDateTime, isOverdue } from "@/lib/format";
import { toApiError } from "@/lib/problem";

export default function TaskDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: task, isLoading, isError, error, refetch } = useTask(id);
  const deleteTask = useDeleteTask();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // While a delete is running, the task briefly disappears from the server: don't flash "not found".
  const notFound =
    isError && toApiError(error).status === 404 && !deleteTask.isPending && !deleteTask.isSuccess;
  const otherError = isError && toApiError(error).status !== 404;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <Link href="/tasks" className="text-sm text-blue-400 hover:underline">
        ← Back to tasks
      </Link>

      {isLoading && (
        <div role="status" aria-label="Loading task" className="animate-pulse space-y-4 rounded border border-gray-700 p-6">
          <div className="h-6 w-64 rounded bg-gray-700" />
          <div className="h-4 w-full rounded bg-gray-700" />
          <div className="h-4 w-2/3 rounded bg-gray-700" />
        </div>
      )}

      {notFound && <p className="text-gray-400">This task was not found.</p>}

      {otherError && (
        <div role="alert" className="space-y-2 rounded bg-red-900/40 p-4 text-red-200">
          <p>{toApiError(error).detail}</p>
          <button onClick={() => refetch()} className="rounded bg-red-600 px-3 py-1 text-white">
            Try again
          </button>
        </div>
      )}

      {task && !isError && (
        <article className="space-y-6 rounded border border-gray-700 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="min-w-0 break-words text-2xl font-bold">{task.title}</h1>
            <div className="flex items-center gap-2">
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-sm text-gray-400">Description</h2>
            <p className="whitespace-pre-wrap break-words">
              {task.description ?? <span className="text-gray-500">No description.</span>}
            </p>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-gray-400">Due</dt>
              <dd>
                {formatDateTime(task.dueDateUtc)}
                {isOverdue(task) && (
                  <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-xs font-medium text-red-300">
                    Overdue
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400">Created</dt>
              <dd>{formatDateTime(task.createdAtUtc)}</dd>
            </div>
            <div>
              <dt className="text-gray-400">Last updated</dt>
              <dd>{formatDateTime(task.updatedAtUtc)}</dd>
            </div>
          </dl>

          <div className="flex gap-3">
            <Link
              href={`/tasks/${task.id}/edit`}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            >
              Edit
            </Link>
            <button
              onClick={() => setConfirmingDelete(true)}
              className="rounded border border-red-500/60 px-4 py-2 text-sm text-red-300 hover:bg-red-950"
            >
              Delete
            </button>
          </div>
        </article>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete this task?"
        message={`"${task?.title ?? ""}" will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete"
        busy={deleteTask.isPending}
        error={deleteTask.isError ? toApiError(deleteTask.error).detail : null}
        onConfirm={() => deleteTask.mutate(id, { onSuccess: () => router.replace("/tasks") })}
        onDismiss={() => {
          setConfirmingDelete(false);
          deleteTask.reset();
        }}
      />
    </main>
  );
}