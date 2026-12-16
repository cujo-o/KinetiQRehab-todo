"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Menu, Pencil, Share2, Trash2, Users, X } from "lucide-react";
import { SPRING_GENTLE } from "@/lib/motion";
import type { ListSummary } from "@/lib/lists/service";

export function ListHeader({
  list,
  onOpenMobileMenu,
  onRename,
  onOpenShare,
  onOpenDelete,
}: {
  list: ListSummary;
  onOpenMobileMenu: () => void;
  onRename: (nextName: string) => Promise<void>;
  onOpenShare: () => void;
  onOpenDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(list.name);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isOwner = list.role === "owner";

  function startEditing() {
    if (!isOwner) return;
    setDraftName(list.name);
    setEditing(true);
  }

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  async function commitRename() {
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === list.name) {
      setDraftName(list.name);
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      await onRename(trimmed);
      setEditing(false);
    } catch {
      setDraftName(list.name);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <header className="mb-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open lists menu"
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            {editing && isOwner ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void commitRename();
                }}
                className="flex items-center gap-1.5"
              >
                <label htmlFor="rename-list-input" className="sr-only">
                  Rename list
                </label>
                <input
                  id="rename-list-input"
                  ref={inputRef}
                  type="text"
                  value={draftName}
                  maxLength={100}
                  disabled={saving}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setDraftName(list.name);
                      setEditing(false);
                    }
                  }}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--focus)] bg-[var(--bg-canvas)] px-2.5 text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] focus:outline-none sm:text-[26px]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  aria-label="Save list name"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(list.name);
                    setEditing(false);
                  }}
                  aria-label="Cancel rename"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <h1
                onDoubleClick={startEditing}
                title={isOwner ? "Double-click to rename" : undefined}
                className="truncate text-[24px] font-semibold leading-tight tracking-[-0.03em] text-[var(--text-primary)] sm:text-[28px]"
              >
                {list.name}
              </h1>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[var(--text-secondary)]">
              <span className="tabular-nums">
                <strong className="font-medium text-[var(--text-primary)]">
                  {list.openCount}
                </strong>{" "}
                open
              </span>
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                ·
              </span>
              <span className="tabular-nums">{list.completedCount} done</span>

              {list.overdueCount > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    className="text-[var(--border-strong)]"
                  >
                    ·
                  </span>
                  <span className="font-medium tabular-nums text-[var(--danger)]">
                    {list.overdueCount} overdue
                  </span>
                </>
              )}

              {!isOwner && (
                <>
                  <span
                    aria-hidden="true"
                    className="text-[var(--border-strong)]"
                  >
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)]">
                    <Users className="h-3 w-3" aria-hidden="true" />
                    Shared by {list.ownerName}
                    {list.role === "viewer" ? " (view only)" : ""}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* List Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenShare}
            aria-label={isOwner ? "Share list" : "View shared list members"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
          >
            <Share2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            <span className="hidden sm:inline">Share</span>
            {list.shareCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--bg-subtle)] px-1 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                {list.shareCount}
              </span>
            )}
          </button>

          {isOwner && !editing && (
            <>
              <button
                type="button"
                onClick={startEditing}
                aria-label="Rename list"
                title="Rename list"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenDelete}
                aria-label="Delete list"
                title="Delete list"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      {list.totalCount > 0 && (
        <div
          className="mt-4 h-[2px] w-full overflow-hidden rounded-full bg-[var(--border)]"
          role="progressbar"
          aria-label="List completion"
          aria-valuenow={Math.round((list.completedCount / list.totalCount) * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <motion.div
            className="h-full rounded-full bg-[var(--success)]"
            initial={false}
            animate={{
              width: `${(list.completedCount / list.totalCount) * 100}%`,
            }}
            transition={SPRING_GENTLE}
          />
        </div>
      )}
    </header>
  );
}
