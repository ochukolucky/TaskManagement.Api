// Shows an ISO date in the user's own time zone, e.g. "13 Dec 2026, 10:30 am".
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

// A task is overdue when it is not completed and its due date has passed.
export function isOverdue(task: { dueDateUtc: string; status: string }): boolean {
  return task.status !== "Completed" && new Date(task.dueDateUtc).getTime() < Date.now();
}