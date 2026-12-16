"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar, CalendarDays, CalendarOff, Sun } from "lucide-react";
import { addDaysIso, getTodayIso } from "@/lib/dates";
import { EASE_OUT } from "@/lib/motion";

export function DatePickerPopover({
  open,
  value,
  onChange,
  onClose,
  align = "right",
}: {
  open: boolean;
  value: string | null;
  onChange: (nextDate: string | null) => void;
  onClose: () => void;
  align?: "left" | "right";
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const today = getTodayIso();
  const tomorrow = addDaysIso(1);
  const nextWeek = addDaysIso(7);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={containerRef}
          role="dialog"
          aria-label="Choose due date"
          initial={{ opacity: 0, scale: 0.96, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -4 }}
          transition={{ duration: 0.14, ease: EASE_OUT }}
          className={`absolute top-full z-40 mt-1.5 w-[228px] rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-md)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onChange(today);
                onClose();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors hover:bg-[var(--bg-hover)] ${
                value === today
                  ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Sun className="h-3.5 w-3.5 text-[var(--today)]" aria-hidden="true" />
                Today
              </span>
              <span className="text-[11.5px] tabular-nums text-[var(--text-muted)]">
                {today.slice(5)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onChange(tomorrow);
                onClose();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors hover:bg-[var(--bg-hover)] ${
                value === tomorrow
                  ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                Tomorrow
              </span>
              <span className="text-[11.5px] tabular-nums text-[var(--text-muted)]">
                {tomorrow.slice(5)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onChange(nextWeek);
                onClose();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors hover:bg-[var(--bg-hover)] ${
                value === nextWeek
                  ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                Next week
              </span>
              <span className="text-[11.5px] tabular-nums text-[var(--text-muted)]">
                {nextWeek.slice(5)}
              </span>
            </button>
          </div>

          <div className="my-2 border-t border-[var(--border)]" />

          <div className="px-1">
            <label className="mb-1 block text-[11.5px] font-medium text-[var(--text-muted)]">
              Pick a date
            </label>
            <input
              type="date"
              aria-label="Custom due date"
              value={value ?? ""}
              onChange={(e) => {
                const next = e.target.value || null;
                onChange(next);
                if (next) onClose();
              }}
              className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-2 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--focus)] focus:outline-none"
            />
          </div>

          {value && (
            <>
              <div className="my-2 border-t border-[var(--border)]" />
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  onClose();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)]"
              >
                <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
                Clear due date
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
