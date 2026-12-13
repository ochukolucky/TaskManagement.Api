"use client";

import { useState } from "react";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { Pagination } from "@/components/Pagination";
import { useTasks } from "@/hooks/useTasks";
import { formatDateTime, isOverdue } from "@/lib/format";
import { toApiError } from "@/lib/problem";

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
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useTasks({
    page,
    pageSize: PAGE_SIZE,
  });

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">Tasks</h1>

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
        <p className="text-gray-400">You have no tasks yet.</p>
      )}

      {data && !isError && data.items.length > 0 && (
        <>
          {/* While the next page loads, the old rows stay on screen, slightly dimmed. */}
          <ul
            className={`divide-y divide-gray-700 rounded border border-gray-700 transition-opacity ${
              isPlaceholderData ? "opacity-60" : ""
            }`}
          >
            {data.items.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{task.title}</p>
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
    </main>
  );
}