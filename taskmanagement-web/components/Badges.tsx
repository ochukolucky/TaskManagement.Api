import type { TaskPriority, TaskStatus } from "@/types/api";

const base = "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset";

// Full class names are written out so Tailwind can find them.
const statusStyles: Record<TaskStatus, { label: string; classes: string }> = {
  Pending: { label: "Pending", classes: "bg-amber-500/15 text-amber-300 ring-amber-500/40" },
  InProgress: { label: "In progress", classes: "bg-blue-500/15 text-blue-300 ring-blue-500/40" },
  Completed: { label: "Completed", classes: "bg-green-500/15 text-green-300 ring-green-500/40" },
};

const priorityStyles: Record<TaskPriority, string> = {
  Low: "bg-gray-500/15 text-gray-300 ring-gray-500/40",
  Medium: "bg-orange-500/15 text-orange-300 ring-orange-500/40",
  High: "bg-red-500/15 text-red-300 ring-red-500/40",
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const style = statusStyles[status];
  return <span className={`${base} ${style.classes}`}>{style.label}</span>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`${base} ${priorityStyles[priority]}`}>{priority}</span>;
}