"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  Calendar,
  Check,
  GripVertical,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { DatePickerPopover } from "./DatePickerPopover";
import { formatDueDateLabel, getDueDateState } from "@/lib/dates";
import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { ItemDto } from "@/lib/lists/service";

export function TaskCheckbox({
  checked,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      whileTap={disabled ? undefined : { scale: 0.88 }}
      className={cn(
        "relative mt-0.5 inline-flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border transition-colors",
        checked
          ? "border-[var(--success)] bg-[var(--success)] text-white dark:text-[#0b1f12]"
          : "border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--text-primary)]",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <svg
        viewBox="0 0 14 14"
        fill="none"
        className="h-3 w-3"
        aria-hidden="true"
      >
        <motion.path
          d="M3 7.2L5.8 10L11 4.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{
            pathLength: checked ? 1 : 0,
            opacity: checked ? 1 : 0,
          }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        />
      </svg>
    </motion.button>
  );
}

export function TaskRowContent({
  item,
  canEdit,
  dragHandleProps,
  isOverlay = false,
  onToggle,
  onUpdate,
  onDelete,
}: {
  item: ItemDto;
  canEdit: boolean;
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
  isOverlay?: boolean;
  onToggle: (item: ItemDto) => void;
  onUpdate: (
    itemId: string,
    patch: { text?: string; dueDate?: string | null }
  ) => Promise<void>;
  onDelete: (item: ItemDto) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(item.text);
  const [draftDueDate, setDraftDueDate] = useState<string | null>(item.dueDate);
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const editInputRef = useRef<HTMLInputElement>(null);

  function startEditing() {
    if (!canEdit) return;
    setDraftText(item.text);
    setDraftDueDate(item.dueDate);
    setEditing(true);
  }

  useEffect(() => {
    if (editing) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editing]);

  const dueState = getDueDateState(item.dueDate, item.completed);
  const isOverdue = dueState === "overdue";

  async function saveEdit() {
    const trimmed = draftText.trim();
    if (!trimmed) {
      setDraftText(item.text);
      setDraftDueDate(item.dueDate);
      setEditing(false);
      return;
    }

    const textChanged = trimmed !== item.text;
    const dueChanged = draftDueDate !== item.dueDate;
    if (!textChanged && !dueChanged) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      await onUpdate(item.id, {
        ...(textChanged ? { text: trimmed } : {}),
        ...(dueChanged ? { dueDate: draftDueDate } : {}),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      data-testid={`task-row-${item.id}`}
      data-overdue={isOverdue ? "true" : "false"}
      data-completed={item.completed ? "true" : "false"}
      className={cn(
        "group relative flex items-start gap-2.5 rounded-xl border px-2.5 py-2.5 transition-colors",
        isOverlay
          ? "border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]"
          : isOverdue
            ? "border-[var(--danger-border)] bg-[var(--bg-surface)]"
            : item.completed
              ? "border-[var(--border)] bg-[var(--bg-subtle)]/50"
              : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
      )}
    >
      {/* Subtle overdue left bar */}
      {isOverdue && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[var(--danger)]"
        />
      )}

      {/* Drag handle */}
      {canEdit && (
        <button
          type="button"
          {...dragHandleProps}
          aria-label={`Reorder "${item.text}"`}
          title="Drag or press Space + Arrow keys to reorder"
          className="mt-0.5 inline-flex h-6 w-5 shrink-0 touch-none items-center justify-center rounded text-[var(--text-muted)] opacity-55 transition-opacity hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        >
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {/* Checkbox */}
      <TaskCheckbox
        checked={item.completed}
        disabled={!canEdit}
        label={
          item.completed
            ? `Mark "${item.text}" as not done`
            : `Mark "${item.text}" as done`
        }
        onToggle={() => onToggle(item)}
      />

      {/* Main body */}
      <div className="min-w-0 flex-1">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveEdit();
            }}
            className="space-y-2"
          >
            <label htmlFor={`edit-item-${item.id}`} className="sr-only">
              Edit task text
            </label>
            <input
              id={`edit-item-${item.id}`}
              ref={editInputRef}
              type="text"
              value={draftText}
              maxLength={500}
              disabled={saving}
              onChange={(e) => setDraftText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setDraftText(item.text);
                  setDraftDueDate(item.dueDate);
                  setEditing(false);
                }
              }}
              className="h-8 w-full rounded-lg border border-[var(--focus)] bg-[var(--bg-canvas)] px-2.5 text-[14px] text-[var(--text-primary)] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label
                  htmlFor={`edit-due-${item.id}`}
                  className="text-[12px] text-[var(--text-muted)]"
                >
                  Due:
                </label>
                <input
                  id={`edit-due-${item.id}`}
                  type="date"
                  value={draftDueDate ?? ""}
                  onChange={(e) => setDraftDueDate(e.target.value || null)}
                  className="h-7 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] px-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--focus)] focus:outline-none"
                />
                {draftDueDate && (
                  <button
                    type="button"
                    onClick={() => setDraftDueDate(null)}
                    className="text-[12px] text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftText(item.text);
                    setDraftDueDate(item.dueDate);
                    setEditing(false);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] px-2.5 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 text-[12px] font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Save
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <div className="min-w-0 flex-1">
              {canEdit ? (
                <button
                  type="button"
                  onClick={startEditing}
                  className={cn(
                    "block w-full break-words text-left text-[14.5px] leading-snug transition-colors",
                    item.completed
                      ? "text-[var(--text-muted)] line-through decoration-[var(--border-strong)]"
                      : "text-[var(--text-primary)]"
                  )}
                >
                  {item.text}
                </button>
              ) : (
                <span
                  className={cn(
                    "block break-words text-[14.5px] leading-snug",
                    item.completed
                      ? "text-[var(--text-muted)] line-through decoration-[var(--border-strong)]"
                      : "text-[var(--text-primary)]"
                  )}
                >
                  {item.text}
                </span>
              )}
            </div>

            {/* Right metadata & action buttons */}
            <div className="flex shrink-0 items-center gap-1">
              {item.dueDate && (
                <div className="relative">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      if (canEdit) setDatePopoverOpen((v) => !v);
                    }}
                    aria-label={`Due date ${formatDueDateLabel(item.dueDate, item.completed)}`}
                    className={cn(
                      "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium tabular-nums transition-colors",
                      item.completed
                        ? "bg-transparent text-[var(--text-muted)]"
                        : isOverdue
                          ? "bg-[var(--danger-soft)] text-[var(--danger)] ring-1 ring-[var(--danger-border)]"
                          : dueState === "today"
                            ? "bg-[var(--today-soft)] text-[var(--today)] ring-1 ring-[var(--today-border)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                      canEdit && "hover:brightness-95 dark:hover:brightness-110"
                    )}
                  >
                    {isOverdue ? (
                      <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{formatDueDateLabel(item.dueDate, item.completed)}</span>
                  </button>

                  {canEdit && (
                    <DatePickerPopover
                      open={datePopoverOpen}
                      value={item.dueDate}
                      onChange={(nextDue) => {
                        void onUpdate(item.id, { dueDate: nextDue });
                      }}
                      onClose={() => setDatePopoverOpen(false)}
                    />
                  )}
                </div>
              )}

              {canEdit && !isOverlay && (
                <div className="flex items-center gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  {!item.dueDate && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setDatePopoverOpen((v) => !v)}
                        aria-label={`Set due date for "${item.text}"`}
                        title="Set due date"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <DatePickerPopover
                        open={datePopoverOpen}
                        value={null}
                        onChange={(nextDue) => {
                          void onUpdate(item.id, { dueDate: nextDue });
                        }}
                        onClose={() => setDatePopoverOpen(false)}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={startEditing}
                    aria-label={`Edit "${item.text}"`}
                    title="Edit task"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    aria-label={`Delete "${item.text}"`}
                    title="Delete task"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function SortableTaskRow({
  item,
  canEdit,
  onToggle,
  onUpdate,
  onDelete,
}: {
  item: ItemDto;
  canEdit: boolean;
  onToggle: (item: ItemDto) => void;
  onUpdate: (
    itemId: string,
    patch: { text?: string; dueDate?: string | null }
  ) => Promise<void>;
  onDelete: (item: ItemDto) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !canEdit,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn("list-none", isDragging && "z-20 opacity-40")}
    >
      <motion.div
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: EASE_OUT }}
      >
        <TaskRowContent
          item={item}
          canEdit={canEdit}
          dragHandleProps={{ ...attributes, ...listeners }}
          onToggle={onToggle}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      </motion.div>
    </li>
  );
}
