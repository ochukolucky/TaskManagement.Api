"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toApiError } from "@/lib/problem";
import { statusLabels } from "@/lib/taskRules";
import { createTaskSchema, taskFormSchema, type TaskFormValues } from "@/lib/validation";
import type { TaskStatus } from "@/types/api";

type Props = {
  mode: "create" | "edit";
  defaultValues: TaskFormValues;
  statusOptions?: TaskStatus[]; // edit mode only: the statuses this task may have
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => Promise<void>; // may throw: the form shows the error
  onCancel: () => void;
};

// The API's field names -> the form's field names.
const fieldMap: Record<string, keyof TaskFormValues> = {
  title: "title",
  description: "description",
  dueDateUtc: "dueDate",
  priority: "priority",
  status: "status",
};

const inputClasses = "w-full rounded border border-gray-500 bg-transparent px-3 py-2";

export function TaskForm({
  mode,
  defaultValues,
  statusOptions,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(mode === "create" ? createTaskSchema : taskFormSchema),
    defaultValues,
  });

  async function submit(values: TaskFormValues) {
    setServerError(null);
    try {
      await onSubmit(values);
    } catch (e) {
      const error = toApiError(e);

      // Show each field message the API sent under the matching input.
      let shownOnField = false;
      for (const [apiField, formField] of Object.entries(fieldMap)) {
        const messages = error.fieldErrors[apiField];
        if (messages?.length) {
          setError(formField, { message: messages[0] });
          shownOnField = true;
        }
      }
      if (!shownOnField) setServerError(error.detail);
    }
  }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      {serverError && (
        <div role="alert" className="rounded bg-red-900/40 p-3 text-sm text-red-200">
          {serverError}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="title" className="block text-sm font-medium">
          Title
        </label>
        <input id="title" type="text" className={inputClasses} {...register("title")} />
        {errors.title && <p className="text-sm text-red-400">{errors.title.message}</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="description" className="block text-sm font-medium">
          Description <span className="text-gray-400">(optional)</span>
        </label>
        <textarea id="description" rows={4} className={inputClasses} {...register("description")} />
        {errors.description && <p className="text-sm text-red-400">{errors.description.message}</p>}
      </div>

      <div className={`grid gap-4 ${mode === "edit" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <div className="space-y-1">
          <label htmlFor="dueDate" className="block text-sm font-medium">
            Due date and time
          </label>
          <input
            id="dueDate"
            type="datetime-local"
            className={`${inputClasses} [color-scheme:dark]`}
            {...register("dueDate")}
          />
          {errors.dueDate && <p className="text-sm text-red-400">{errors.dueDate.message}</p>}
          <p className="text-xs text-gray-400">Your local time ({timeZone}).</p>
        </div>

        <div className="space-y-1">
          <label htmlFor="priority" className="block text-sm font-medium">
            Priority
          </label>
          <select
            id="priority"
            className={`${inputClasses} [color-scheme:dark]`}
            {...register("priority")}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
          {errors.priority && <p className="text-sm text-red-400">{errors.priority.message}</p>}
        </div>

        {mode === "edit" && (
          <div className="space-y-1">
            <label htmlFor="status" className="block text-sm font-medium">
              Status
            </label>
            <select
              id="status"
              className={`${inputClasses} [color-scheme:dark]`}
              {...register("status")}
            >
              {(statusOptions ?? []).map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
            {errors.status && <p className="text-sm text-red-400">{errors.status.message}</p>}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-gray-500 px-4 py-2 hover:bg-gray-800"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}