"use client";

import { StatCard, StatCardSkeleton } from "@/components/StatCard";
import { useTaskSummary } from "@/hooks/useTaskSummary";
import { toApiError } from "@/lib/problem";

const gridClasses = "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5";

export default function DashboardPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useTaskSummary();

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="rounded border border-gray-500 px-3 py-1 text-sm disabled:opacity-60"
        >
          {isFetching ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {isLoading && (
        <div role="status" aria-label="Loading summary" className={gridClasses}>
          {Array.from({ length: 5 }).map((_, index) => (
            <StatCardSkeleton key={index} />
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

      {data && !isError && (
        <>
          <div className={gridClasses}>
            <StatCard label="Total" value={data.total} tone="neutral" />
            <StatCard label="Pending" value={data.pending} tone="pending" />
            <StatCard label="In progress" value={data.inProgress} tone="progress" />
            <StatCard label="Completed" value={data.completed} tone="done" />
            <StatCard label="Overdue" value={data.overdue} tone="overdue" />
          </div>

          {data.total === 0 && (
            <p className="text-gray-400">You have no tasks yet. Your numbers will appear here once you add some.</p>
          )}
        </>
      )}
    </main>
  );
}