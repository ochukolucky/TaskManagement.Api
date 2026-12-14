"use client";

import { useEffect, useRef } from "react";

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean; // true while the request is running
  error?: string | null;
  onConfirm: () => void;
  onDismiss: () => void; // Cancel button, Esc key, or any other way of closing it
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  busy = false,
  error = null,
  onConfirm,
  onDismiss,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Open or close the native <dialog> to match the `open` prop.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-dialog-title"
      onClose={onDismiss}
      onCancel={(event) => {
        if (busy) event.preventDefault(); // Esc is ignored while deleting
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-gray-600 bg-neutral-900 p-0 text-white backdrop:bg-black/60"
    >
      <div className="space-y-4 p-6">
        <h2 id="confirm-dialog-title" className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-sm text-gray-300">{message}</p>

        {error && (
          <p role="alert" className="rounded bg-red-900/40 p-3 text-sm text-red-200">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="rounded border border-gray-500 px-4 py-2 text-sm hover:bg-gray-800 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-60"
          >
            {busy ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}