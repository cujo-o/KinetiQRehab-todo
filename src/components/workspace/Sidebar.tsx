"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ListTodo,
  LogOut,
  Plus,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn, getInitials } from "@/lib/utils";
import { EASE_OUT, SPRING_SNAPPY } from "@/lib/motion";
import type { ListSummary } from "@/lib/lists/service";
import type { SessionUser } from "@/lib/auth/session";

function SidebarContent({
  user,
  lists,
  activeListId,
  onSelectList,
  onCreateList,
  onLogout,
  onCloseMobile,
  isMobile = false,
}: {
  user: SessionUser;
  lists: ListSummary[];
  activeListId: string | null;
  onSelectList: (listId: string) => void;
  onCreateList: (name: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onCloseMobile?: () => void;
  isMobile?: boolean;
}) {
  const [creating, setCreating] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const newInputRef = useRef<HTMLInputElement>(null);

  const ownedLists = lists.filter((l) => l.role === "owner");
  const sharedLists = lists.filter((l) => l.role !== "owner");

  useEffect(() => {
    if (creating) {
      newInputRef.current?.focus();
    }
  }, [creating]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) {
      setCreateError("Enter a list name.");
      return;
    }

    setCreateError(null);
    setSubmitting(true);
    try {
      await onCreateList(trimmed);
      setNewListName("");
      setCreating(false);
      onCloseMobile?.();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Could not create list."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setLoggingOut(true);
    await onLogout();
  }

  const layoutPrefix = isMobile ? "mobile-sidebar" : "desktop-sidebar";

  return (
    <div className="flex h-full flex-col bg-[var(--bg-sidebar)]">
      {/* Top brand bar */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <Logo size="sm" />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setCreateError(null);
            }}
            aria-label="New list"
            title="New list"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Lists navigation */}
      <nav
        aria-label="To-do lists"
        className="flex-1 overflow-y-auto px-2.5 pb-4 pt-1"
      >
        <div className="mb-1.5 flex items-center justify-between px-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
            My lists
          </span>
          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
            {ownedLists.length}
          </span>
        </div>

        <ul className="space-y-0.5" role="list">
          {ownedLists.map((list) => {
            const isActive = list.id === activeListId;
            return (
              <li key={list.id} className="relative">
                {isActive && (
                  <motion.div
                    layoutId={`${layoutPrefix}-active`}
                    transition={SPRING_SNAPPY}
                    className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectList(list.id);
                    onCloseMobile?.();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative z-10 flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors",
                    isActive
                      ? "font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ListTodo
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{list.name}</span>
                  </span>

                  <span className="flex shrink-0 items-center gap-1.5">
                    {list.shareCount > 0 && (
                      <Users
                        className="h-3.5 w-3.5 text-[var(--text-muted)]"
                        aria-label={`Shared with ${list.shareCount}`}
                      />
                    )}
                    {list.overdueCount > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[var(--danger)]"
                        title={`${list.overdueCount} overdue`}
                        aria-label={`${list.overdueCount} overdue`}
                      />
                    )}
                    <span
                      aria-label={`${list.openCount} open`}
                      className={cn(
                        "min-w-[18px] text-right text-[12px] tabular-nums",
                        list.openCount > 0
                          ? "font-medium text-[var(--text-secondary)]"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {list.openCount}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Inline new list form */}
        <AnimatePresence initial={false}>
          {creating ? (
            <motion.form
              key="new-list-form"
              initial={{ opacity: 0, y: -4, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -4, height: 0 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              onSubmit={handleCreateSubmit}
              className="mt-2 overflow-hidden px-1"
            >
              <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-sm)]">
                <label htmlFor={`${layoutPrefix}-new-list`} className="sr-only">
                  New list name
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id={`${layoutPrefix}-new-list`}
                    ref={newInputRef}
                    type="text"
                    value={newListName}
                    onChange={(e) => {
                      setNewListName(e.target.value);
                      if (createError) setCreateError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setCreating(false);
                        setNewListName("");
                        setCreateError(null);
                      }
                    }}
                    placeholder="List name..."
                    maxLength={100}
                    disabled={submitting}
                    className="h-7 flex-1 bg-transparent px-1.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    aria-label="Create list"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreating(false);
                      setNewListName("");
                      setCreateError(null);
                    }}
                    aria-label="Cancel new list"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {createError && (
                  <p
                    role="alert"
                    className="mt-1 px-1.5 text-[11.5px] text-[var(--danger)]"
                  >
                    {createError}
                  </p>
                )}
              </div>
            </motion.form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                setCreateError(null);
              }}
              className="mt-1.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New list</span>
            </button>
          )}
        </AnimatePresence>

        {/* Shared with me section */}
        {sharedLists.length > 0 && (
          <div className="mt-6">
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Shared with me
              </span>
              <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                {sharedLists.length}
              </span>
            </div>

            <ul className="space-y-0.5" role="list">
              {sharedLists.map((list) => {
                const isActive = list.id === activeListId;
                return (
                  <li key={list.id} className="relative">
                    {isActive && (
                      <motion.div
                        layoutId={`${layoutPrefix}-active`}
                        transition={SPRING_SNAPPY}
                        className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)]"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectList(list.id);
                        onCloseMobile?.();
                      }}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "relative z-10 flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors",
                        isActive
                          ? "font-medium text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Users
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive
                              ? "text-[var(--text-primary)]"
                              : "text-[var(--text-muted)]"
                          )}
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block truncate">{list.name}</span>
                          <span className="block truncate text-[11px] font-normal text-[var(--text-muted)]">
                            {list.ownerName}
                            {list.role === "viewer" ? " · View only" : ""}
                          </span>
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1.5">
                        {list.overdueCount > 0 && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[var(--danger)]"
                            title={`${list.overdueCount} overdue`}
                          />
                        )}
                        <span
                          aria-label={`${list.openCount} open`}
                          className={cn(
                            "min-w-[18px] text-right text-[12px] tabular-nums",
                            list.openCount > 0
                              ? "font-medium text-[var(--text-secondary)]"
                              : "text-[var(--text-muted)]"
                          )}
                        >
                          {list.openCount}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      {/* Account footer */}
      <div className="shrink-0 border-t border-[var(--border)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[11.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)]"
              aria-hidden="true"
            >
              {getInitials(user.name, user.email)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium leading-tight text-[var(--text-primary)]">
                {user.name}
              </p>
              <p className="truncate text-[11.5px] leading-tight text-[var(--text-muted)]">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  user,
  lists,
  activeListId,
  mobileOpen,
  onCloseMobile,
  onSelectList,
  onCreateList,
  onLogout,
}: {
  user: SessionUser;
  lists: ListSummary[];
  activeListId: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectList: (listId: string) => void;
  onCreateList: (name: string) => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseMobile();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        aria-label="Sidebar"
        className="hidden h-screen w-[264px] shrink-0 border-r border-[var(--border)] lg:sticky lg:top-0 lg:block"
      >
        <SidebarContent
          user={user}
          lists={lists}
          activeListId={activeListId}
          onSelectList={onSelectList}
          onCreateList={onCreateList}
          onLogout={onLogout}
        />
      </aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              aria-hidden="true"
            />

            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Lists navigation"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-[var(--border)] shadow-[var(--shadow-lg)]"
            >
              <SidebarContent
                user={user}
                lists={lists}
                activeListId={activeListId}
                onSelectList={onSelectList}
                onCreateList={onCreateList}
                onLogout={onLogout}
                onCloseMobile={onCloseMobile}
                isMobile
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
