"use client";

import { useState, type RefObject } from "react";
import { Calendar, Eye, Loader2, Plus } from "lucide-react";
import { DatePickerPopover } from "./DatePickerPopover";
import { formatDueDateLabel, getDueDateState } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function AddItemBar({
  inputRef,
  canEdit,
  onAdd,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  canEdit: boolean;
  onAdd: (text: string, dueDate: string | null) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canEdit) {
    return (
      <div className="mb-5 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13px] text-[var(--text-secondary)]">
        <Eye className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
        <span>You have view-only access to this list.</span>
      </div>
    );
  }

  const dueState = getDueDateState(dueDate, false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Enter a task before adding.");
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onAdd(trimmed, dueDate);
      setText("");
      setDueDate(null);
      inputRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add item.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-5">
      <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-1.5 pl-3 shadow-[var(--shadow-sm)] transition-colors focus-within:border-[var(--border-strong)]">
        <Plus
          className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
          aria-hidden="true"
        />

        <label htmlFor="add-task-input" className="sr-only">
          Add a new item
        </label>
        <input
          id="add-task-input"
          ref={inputRef}
          type="text"
          value={text}
          maxLength={500}
          disabled={submitting}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Add a task..."
          title="Add a task (press / to focus)"
          className="h-9 min-w-0 flex-1 bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />

        {/* Inline due date button + popover */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setDateOpen((v) => !v)}
            aria-label={
              dueDate
                ? `Due date: ${formatDueDateLabel(dueDate, false)}. Change due date`
                : "Set due date"
            }
            aria-expanded={dateOpen}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium transition-colors",
              dueDate
                ? dueState === "overdue"
                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                  : dueState === "today"
                    ? "bg-[var(--today-soft)] text-[var(--today)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            )}
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={dueDate ? "inline" : "hidden sm:inline"}>
              {dueDate ? formatDueDateLabel(dueDate, false) : "Due date"}
            </span>
          </button>

          <DatePickerPopover
            open={dateOpen}
            value={dueDate}
            onChange={setDueDate}
            onClose={() => setDateOpen(false)}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-[13px] font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {submitting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          )}
          Add
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-1.5 px-1 text-[12.5px] text-[var(--danger)]">
          {error}
        </p>
      )}
    </form>
  );
}
