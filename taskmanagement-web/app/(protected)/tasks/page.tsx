"use client";

import { useState } from "react";
import Link from "next/link";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import {
  defaultFilters,
  TaskFilters,
  toSortParams,
  type TaskFilterValues,
} from "@/components/TaskFilters";
import { useDebounce } from "@/hooks/useDebounce";
import { useDeleteTask } from "@/hooks/useDeleteTask";
import { useTasks } from "@/hooks/useTasks";
import { formatDateTime, isOverdue } from "@/lib/format";
import { toApiError } from "@/lib/problem";
import type { TaskResponse } from "@/types/api";

// Temporary: 5 per page so the demo data has 2 pages. We will set this back to 10 later.
const PAGE_SIZE = 5;

// A grey, pulsing placeholder row shown while the list is loading.
function TaskRowSkeleton() {
  return (
    <div className="flex animate-pulse items-center justify-between gap-3 p-4" aria-hidden="true">
      <div className="space-y-2">
        <div className="h-4 w-48 rounded bg-gray-700" />
        <div className="h-3 w-36 rounded bg-gray-700" />
      </div>
      <div className="flex gap-2">
        <div className="h-5 w-20 rounded-full bg-gray-700" />
        <div className="h-5 w-14 rounded-full bg-gray-700" />
      </div>
    </div>
  );
}

export default function TasksPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<TaskFilterValues>(defaultFilters);
  const [taskToDelete, setTaskToDelete] = useState<TaskResponse | null>(null);
  const debouncedSearch = useDebounce(search.trim(), 400);
  const deleteTask = useDeleteTask();

  const { sortBy, sortOrder } = toSortParams(filters.sort);
  const hasCriteria = debouncedSearch !== "" || filters.status !== "" || filters.priority !== "";

  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useTasks({
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch,
    status: filters.status || undefined,
    priority: filters.priority || undefined,
    sortBy,
    sortOrder,
  });

  function confirmDelete() {
    if (!taskToDelete) return;
    // If this was the only row on a later page, go back one page afterwards.
    const wasOnlyRowOnPage = data?.items.length === 1 && page > 1;

    deleteTask.mutate(taskToDelete.id, {
      onSuccess: () => {
        if (wasOnlyRowOnPage) setPage(page - 1);
        setTaskToDelete(null);
      },
    });
  }

  function dismissDelete() {
    setTaskToDelete(null);
    deleteTask.reset();
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Tasks</h1>
        <Link href="/tasks/new" className="rounded bg-blue-600 px-4 py-2 text-sm text-white">
          New task
        </Link>
      </div>

      <div>
        <label htmlFor="search" className="sr-only">
          Search tasks by title
        </label>
        <input
          id="search"
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1); // a new search always starts from the first page
          }}
          placeholder="Search tasks by title..."
          className="w-full rounded border border-gray-500 bg-transparent px-3 py-2"
        />
      </div>

      <TaskFilters
        values={filters}
        onChange={(values) => {
          setFilters(values);
          setPage(1); // changing a filter or the sort also starts from the first page
        }}
      />

      {isLoading && (
        <div
          role="status"
          aria-label="Loading tasks"
          className="divide-y divide-gray-700 rounded border border-gray-700"
        >
          {Array.from({ length: 5 }).map((_, index) => (
            <TaskRowSkeleton key={index} />
          ))}
        </div>
      )}

      {isError && (
        <div role="alert" className="space-y-2 rounded bg-red-900/40 p-4 text-red-200">
          <p>{toApiError(error).detail}</p>
          <button onClick={() => refetch()} className="rounded bg-red-600 px-3 py-1 text-white">
            Try again
          </button>
        </div>
      )}

      {data && !isError && data.items.length === 0 && (
        <p className="text-gray-400">
          {hasCriteria ? "No tasks match your search or filters." : "You have no tasks yet."}
        </p>
      )}

      {data && !isError && data.items.length > 0 && (
        <>
          <ul
            className={`divide-y divide-gray-700 rounded border border-gray-700 transition-opacity ${
              isPlaceholderData ? "opacity-60" : ""
            }`}
          >
            {data.items.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <Link href={`/tasks/${task.id}`} className="block truncate font-medium hover:underline">
                    {task.title}
                  </Link>
                  <p className="text-sm text-gray-400">
                    Due {formatDateTime(task.dueDateUtc)}
                    {isOverdue(task) && (
                      <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-xs font-medium text-red-300">
                        Overdue
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                  <Link
                    href={`/tasks/${task.id}/edit`}
                    aria-label={`Edit ${task.title}`}
                    className="rounded border border-gray-500 px-2 py-1 text-xs hover:bg-gray-800"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => setTaskToDelete(task)}
                    aria-label={`Delete ${task.title}`}
                    className="rounded border border-red-500/60 px-2 py-1 text-xs text-red-300 hover:bg-red-950"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <p className="text-sm text-gray-400">
            Showing {(data.page - 1) * data.pageSize + 1}–
            {(data.page - 1) * data.pageSize + data.items.length} of {data.totalCount} tasks
          </p>

          <Pagination
            page={page}
            totalPages={data.totalPages}
            onPageChange={setPage}
            disabled={isPlaceholderData}
          />
        </>
      )}

      <ConfirmDialog
        open={taskToDelete !== null}
        title="Delete this task?"
        message={`"${taskToDelete?.title ?? ""}" will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete"
        busy={deleteTask.isPending}
        error={deleteTask.isError ? toApiError(deleteTask.error).detail : null}
        onConfirm={confirmDelete}
        onDismiss={dismissDelete}
      />
    </main>
  );
}