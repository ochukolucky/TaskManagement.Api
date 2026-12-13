import type { SortOrder, TaskPriority, TaskSortBy, TaskStatus } from "@/types/api";

// All the sort choices in one list: the value is "field:direction".
export const sortOptions = [
  { value: "dueDate:asc", label: "Due date: earliest first" },
  { value: "dueDate:desc", label: "Due date: latest first" },
  { value: "priority:desc", label: "Priority: high to low" },
  { value: "priority:asc", label: "Priority: low to high" },
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
] as const;

export type SortValue = (typeof sortOptions)[number]["value"];

export type TaskFilterValues = {
  status: TaskStatus | "";
  priority: TaskPriority | "";
  sort: SortValue;
};

export const defaultFilters: TaskFilterValues = { status: "", priority: "", sort: "dueDate:asc" };

// Splits "priority:desc" into the two values the API expects.
export function toSortParams(sort: SortValue): { sortBy: TaskSortBy; sortOrder: SortOrder } {
  const [sortBy, sortOrder] = sort.split(":") as [TaskSortBy, SortOrder];
  return { sortBy, sortOrder };
}

const selectClasses =
  "rounded border border-gray-500 bg-transparent px-3 py-2 text-sm [color-scheme:dark]";

type Props = {
  values: TaskFilterValues;
  onChange: (values: TaskFilterValues) => void;
};

export function TaskFilters({ values, onChange }: Props) {
  const isDefault =
    values.status === "" && values.priority === "" && values.sort === defaultFilters.sort;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <label htmlFor="status-filter" className="block text-xs text-gray-400">
          Status
        </label>
        <select
          id="status-filter"
          value={values.status}
          onChange={(event) => onChange({ ...values, status: event.target.value as TaskStatus | "" })}
          className={selectClasses}
        >
          <option value="">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="InProgress">In progress</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="priority-filter" className="block text-xs text-gray-400">
          Priority
        </label>
        <select
          id="priority-filter"
          value={values.priority}
          onChange={(event) =>
            onChange({ ...values, priority: event.target.value as TaskPriority | "" })
          }
          className={selectClasses}
        >
          <option value="">All priorities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="sort" className="block text-xs text-gray-400">
          Sort by
        </label>
        <select
          id="sort"
          value={values.sort}
          onChange={(event) => onChange({ ...values, sort: event.target.value as SortValue })}
          className={selectClasses}
        >
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {!isDefault && (
        <button
          onClick={() => onChange(defaultFilters)}
          className="rounded border border-gray-500 px-3 py-2 text-sm hover:bg-gray-800"
        >
          Reset filters
        </button>
      )}
    </div>
  );
}