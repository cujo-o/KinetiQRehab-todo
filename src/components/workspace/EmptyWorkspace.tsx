"use client";

import { useState } from "react";
import { Loader2, Menu, Plus } from "lucide-react";

export function EmptyWorkspace({
  onOpenMobileMenu,
  onCreateList,
}: {
  onOpenMobileMenu: () => void;
  onCreateList: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a name for your list.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onCreateList(trimmed);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create list.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] flex-col">
      <div className="mb-8 flex items-center lg:hidden">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open lists menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mx-auto my-auto w-full max-w-[420px] rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7">
        <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          Create your first list
        </h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          Start with a name like Personal, Work, or Groceries. You can add as
          many lists as you need.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div>
            <label htmlFor="first-list-name" className="sr-only">
              List name
            </label>
            <input
              id="first-list-name"
              type="text"
              autoFocus
              value={name}
              maxLength={100}
              disabled={submitting}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Personal, Work, Groceries"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus)] focus:outline-none"
            />
            {error && (
              <p role="alert" className="mt-1.5 text-[12.5px] text-[var(--danger)]">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {submitting ? "Creating..." : "Create list"}
          </button>
        </form>
      </div>
    </div>
  );
}
