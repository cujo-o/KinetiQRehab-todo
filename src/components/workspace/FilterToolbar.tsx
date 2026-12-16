"use client";

import { AnimatePresence, motion } from "motion/react";
import { CheckCheck } from "lucide-react";
import { SPRING_SNAPPY } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type TaskFilter = "all" | "open" | "done";

export function FilterToolbar({
  filter,
  onChangeFilter,
  totalCount,
  openCount,
  completedCount,
  canEdit,
  clearing,
  onClearCompleted,
}: {
  filter: TaskFilter;
  onChangeFilter: (next: TaskFilter) => void;
  totalCount: number;
  openCount: number;
  completedCount: number;
  canEdit: boolean;
  clearing: boolean;
  onClearCompleted: () => void;
}) {
  const tabs: Array<{ id: TaskFilter; label: string; count: number }> = [
    { id: "all", label: "All", count: totalCount },
    { id: "open", label: "Open", count: openCount },
    { id: "done", label: "Done", count: completedCount },
  ];

  return (
    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
      <div
        role="tablist"
        aria-label="Filter items"
        className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5"
      >
        {tabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeFilter(tab.id)}
              className={cn(
                "relative inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] transition-colors",
                active
                  ? "font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="filter-active-pill"
                  transition={SPRING_SNAPPY}
                  className="pointer-events-none absolute inset-0 rounded-md bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
              <span
                className={cn(
                  "relative z-10 text-[11.5px] tabular-nums",
                  active
                    ? "text-[var(--text-secondary)]"
                    : "text-[var(--text-muted)]"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {canEdit && completedCount > 0 && (
          <motion.button
            key="clear-completed-btn"
            type="button"
            disabled={clearing}
            onClick={onClearCompleted}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.14 }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Clear completed ({completedCount})
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
