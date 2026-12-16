"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Sidebar } from "./Sidebar";
import { ListHeader } from "./ListHeader";
import { AddItemBar } from "./AddItemBar";
import { FilterToolbar, type TaskFilter } from "./FilterToolbar";
import { TaskList } from "./TaskList";
import { EmptyWorkspace } from "./EmptyWorkspace";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { ShareListModal } from "./ShareListModal";
import { ToastStack, type ToastItem } from "./ToastStack";
import { getTodayIso } from "@/lib/dates";
import { EASE_OUT } from "@/lib/motion";
import type { SessionUser } from "@/lib/auth/session";
import type {
  ItemDto,
  ListDetail,
  ListSummary,
  ShareDto,
} from "@/lib/lists/service";
import type { ShareRole } from "@/db/schema";

function recomputeSummaryCounts(
  summary: ListSummary,
  items: ItemDto[],
  shares?: ShareDto[]
): ListSummary {
  const todayIso = getTodayIso();
  let openCount = 0;
  let completedCount = 0;
  let overdueCount = 0;

  for (const item of items) {
    if (item.completed) {
      completedCount += 1;
    } else {
      openCount += 1;
      if (item.dueDate && item.dueDate < todayIso) {
        overdueCount += 1;
      }
    }
  }

  return {
    ...summary,
    openCount,
    completedCount,
    totalCount: openCount + completedCount,
    overdueCount,
    ...(shares ? { shareCount: shares.length } : {}),
  };
}

export function TodoApp({
  user,
  initialLists,
  initialDetail,
}: {
  user: SessionUser;
  initialLists: ListSummary[];
  initialDetail: ListDetail | null;
}) {
  const router = useRouter();
  const [lists, setLists] = useState<ListSummary[]>(initialLists);
  const [activeDetail, setActiveDetail] = useState<ListDetail | null>(
    initialDetail
  );
  const [loadingList, setLoadingList] = useState(false);
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ListSummary | null>(null);
  const [deletingList, setDeletingList] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [clearingCompleted, setClearingCompleted] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const addInputRef = useRef<HTMLInputElement>(null);

  const activeListId = activeDetail?.list.id ?? null;

  const announce = useCallback((text: string) => {
    setLiveAnnouncement("");
    window.setTimeout(() => setLiveAnnouncement(text), 20);
  }, []);

  const pushToast = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Global keyboard shortcut: "/" focuses the add-task input
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (addInputRef.current) {
        e.preventDefault();
        addInputRef.current.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const syncListSummary = useCallback((updated: ListSummary) => {
    setLists((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  }, []);

  const handleSelectList = useCallback(
    async (listId: string) => {
      if (listId === activeListId) return;
      setLoadingList(true);
      setFilter("all");
      try {
        const res = await fetch(`/api/lists/${listId}`, { cache: "no-store" });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          pushToast(data.error || "Could not load list.", "error");
          return;
        }
        setActiveDetail(data as ListDetail);
        syncListSummary((data as ListDetail).list);
        window.history.replaceState(null, "", `/lists/${listId}`);
      } catch {
        pushToast("Network error loading list.", "error");
      } finally {
        setLoadingList(false);
      }
    },
    [activeListId, pushToast, router, syncListSummary]
  );

  const handleCreateList = useCallback(
    async (name: string) => {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Could not create list.");
      }

      const created = data.list as ListSummary;
      setLists((prev) => {
        const owned = prev.filter((l) => l.role === "owner");
        const shared = prev.filter((l) => l.role !== "owner");
        return [...owned, created, ...shared];
      });
      setActiveDetail({ list: created, items: [], shares: [] });
      setFilter("all");
      window.history.replaceState(null, "", `/lists/${created.id}`);
      announce(`Created list ${created.name}`);
      pushToast(`Created “${created.name}”`);
      window.setTimeout(() => addInputRef.current?.focus(), 60);
    },
    [announce, pushToast, router]
  );

  const handleRenameList = useCallback(
    async (nextName: string) => {
      if (!activeDetail) return;
      const listId = activeDetail.list.id;
      const previous = activeDetail.list;

      // Optimistic update
      const optimistic = { ...previous, name: nextName };
      setActiveDetail((prev) => (prev ? { ...prev, list: optimistic } : null));
      syncListSummary(optimistic);

      const res = await fetch(`/api/lists/${listId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nextName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActiveDetail((prev) => (prev ? { ...prev, list: previous } : null));
        syncListSummary(previous);
        pushToast(data.error || "Could not rename list.", "error");
        throw new Error(data.error || "Could not rename list.");
      }

      const updated = data.list as ListSummary;
      setActiveDetail((prev) => (prev ? { ...prev, list: updated } : null));
      syncListSummary(updated);
      announce(`Renamed list to ${updated.name}`);
      pushToast(`Renamed list to “${updated.name}”`);
    },
    [activeDetail, announce, pushToast, syncListSummary]
  );

  const handleConfirmDeleteList = useCallback(async () => {
    if (!deleteTarget) return;
    setDeletingList(true);
    try {
      const res = await fetch(`/api/lists/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        pushToast(data.error || "Could not delete list.", "error");
        return;
      }

      const remaining = lists.filter((l) => l.id !== deleteTarget.id);
      setLists(remaining);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      announce(`Deleted list ${deletedName}`);
      pushToast(`Deleted “${deletedName}”`);

      if (activeListId === deleteTarget.id) {
        if (remaining.length > 0) {
          const nextId = remaining[0].id;
          const detailRes = await fetch(`/api/lists/${nextId}`, {
            cache: "no-store",
          });
          if (detailRes.ok) {
            const detail = (await detailRes.json()) as ListDetail;
            setActiveDetail(detail);
            window.history.replaceState(null, "", `/lists/${nextId}`);
          } else {
            setActiveDetail(null);
            window.history.replaceState(null, "", "/");
          }
        } else {
          setActiveDetail(null);
          window.history.replaceState(null, "", "/");
        }
      }
    } catch {
      pushToast("Network error deleting list.", "error");
    } finally {
      setDeletingList(false);
    }
  }, [activeListId, announce, deleteTarget, lists, pushToast]);

  const handleAddItem = useCallback(
    async (text: string, dueDate: string | null) => {
      if (!activeDetail) return;
      const listId = activeDetail.list.id;

      const res = await fetch(`/api/lists/${listId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, dueDate }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Could not add task.");
      }

      const created = data.item as ItemDto;
      setActiveDetail((prev) => {
        if (!prev || prev.list.id !== listId) return prev;
        const nextItems = [
          created,
          ...prev.items.map((it) => ({ ...it, position: it.position + 1 })),
        ];
        const nextList = recomputeSummaryCounts(prev.list, nextItems);
        syncListSummary(nextList);
        return { ...prev, list: nextList, items: nextItems };
      });
      if (filter === "done") setFilter("all");
      announce(`Added task ${created.text}`);
    },
    [activeDetail, announce, filter, router, syncListSummary]
  );

  const handleToggleItem = useCallback(
    async (item: ItemDto) => {
      if (!activeDetail) return;
      const nextCompleted = !item.completed;
      const snapshot = activeDetail;

      const nextItems = snapshot.items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              completed: nextCompleted,
              completedAt: nextCompleted ? Date.now() : null,
            }
          : it
      );
      const nextList = recomputeSummaryCounts(snapshot.list, nextItems);
      setActiveDetail({ ...snapshot, list: nextList, items: nextItems });
      syncListSummary(nextList);
      announce(
        nextCompleted
          ? `Marked ${item.text} as done`
          : `Marked ${item.text} as open`
      );

      try {
        const res = await fetch(`/api/items/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed: nextCompleted }),
        });
        if (!res.ok) {
          throw new Error();
        }
      } catch {
        setActiveDetail(snapshot);
        syncListSummary(snapshot.list);
        pushToast("Could not update task.", "error");
      }
    },
    [activeDetail, announce, pushToast, syncListSummary]
  );

  const handleUpdateItem = useCallback(
    async (
      itemId: string,
      patch: { text?: string; dueDate?: string | null }
    ) => {
      if (!activeDetail) return;
      const snapshot = activeDetail;

      const nextItems = snapshot.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              ...(patch.text !== undefined ? { text: patch.text } : {}),
              ...(patch.dueDate !== undefined
                ? { dueDate: patch.dueDate }
                : {}),
            }
          : it
      );
      const nextList = recomputeSummaryCounts(snapshot.list, nextItems);
      setActiveDetail({ ...snapshot, list: nextList, items: nextItems });
      syncListSummary(nextList);

      try {
        const res = await fetch(`/api/items/${itemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Could not update task.");
        }
        announce("Task updated");
      } catch (err) {
        setActiveDetail(snapshot);
        syncListSummary(snapshot.list);
        pushToast(
          err instanceof Error ? err.message : "Could not update task.",
          "error"
        );
      }
    },
    [activeDetail, announce, pushToast, syncListSummary]
  );

  const handleDeleteItem = useCallback(
    async (item: ItemDto) => {
      if (!activeDetail) return;
      const snapshot = activeDetail;

      const nextItems = snapshot.items.filter((it) => it.id !== item.id);
      const nextList = recomputeSummaryCounts(snapshot.list, nextItems);
      setActiveDetail({ ...snapshot, list: nextList, items: nextItems });
      syncListSummary(nextList);
      announce(`Deleted task ${item.text}`);

      try {
        const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error();
      } catch {
        setActiveDetail(snapshot);
        syncListSummary(snapshot.list);
        pushToast("Could not delete task.", "error");
      }
    },
    [activeDetail, announce, pushToast, syncListSummary]
  );

  const handleReorderItems = useCallback(
    async (orderedIds: string[]) => {
      if (!activeDetail) return;
      const snapshot = activeDetail;
      const byId = new Map(snapshot.items.map((i) => [i.id, i]));
      const nextItems = orderedIds
        .map((id, idx) => {
          const found = byId.get(id);
          return found ? { ...found, position: idx } : null;
        })
        .filter((i): i is ItemDto => i !== null);

      setActiveDetail({ ...snapshot, items: nextItems });
      announce("Reordered tasks");

      try {
        const res = await fetch(`/api/lists/${snapshot.list.id}/reorder`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedIds }),
        });
        if (!res.ok) throw new Error();
      } catch {
        setActiveDetail(snapshot);
        pushToast("Could not save new order.", "error");
      }
    },
    [activeDetail, announce, pushToast]
  );

  const handleClearCompleted = useCallback(async () => {
    if (!activeDetail || activeDetail.list.completedCount === 0) return;
    const snapshot = activeDetail;
    const countToRemove = snapshot.list.completedCount;

    setClearingCompleted(true);
    const nextItems = snapshot.items.filter((i) => !i.completed);
    const nextList = recomputeSummaryCounts(snapshot.list, nextItems);
    setActiveDetail({ ...snapshot, list: nextList, items: nextItems });
    syncListSummary(nextList);

    try {
      const res = await fetch(
        `/api/lists/${snapshot.list.id}/clear-completed`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error();
      announce(`Cleared ${countToRemove} completed items`);
      pushToast(
        `Cleared ${countToRemove} completed ${
          countToRemove === 1 ? "item" : "items"
        }`
      );
    } catch {
      setActiveDetail(snapshot);
      syncListSummary(snapshot.list);
      pushToast("Could not clear completed items.", "error");
    } finally {
      setClearingCompleted(false);
    }
  }, [activeDetail, announce, pushToast, syncListSummary]);

  const handleInviteShare = useCallback(
    async (email: string, role: ShareRole) => {
      if (!activeDetail) return;
      const res = await fetch(`/api/lists/${activeDetail.list.id}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not share list.");
      }

      const share = data.share as ShareDto;
      setActiveDetail((prev) => {
        if (!prev) return null;
        const exists = prev.shares.some((s) => s.userId === share.userId);
        const nextShares = exists
          ? prev.shares.map((s) => (s.userId === share.userId ? share : s))
          : [...prev.shares, share];
        const nextList = recomputeSummaryCounts(
          prev.list,
          prev.items,
          nextShares
        );
        syncListSummary(nextList);
        return { ...prev, list: nextList, shares: nextShares };
      });
      pushToast(`Shared with ${share.email}`);
    },
    [activeDetail, pushToast, syncListSummary]
  );

  const handleUpdateShareRole = useCallback(
    async (targetUserId: string, role: ShareRole) => {
      if (!activeDetail) return;
      const res = await fetch(
        `/api/lists/${activeDetail.list.id}/shares/${targetUserId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not update permission.");
      }

      const updated = data.share as ShareDto;
      setActiveDetail((prev) => {
        if (!prev) return null;
        const nextShares = prev.shares.map((s) =>
          s.userId === targetUserId ? updated : s
        );
        return { ...prev, shares: nextShares };
      });
      pushToast(`Updated permission for ${updated.email}`);
    },
    [activeDetail, pushToast]
  );

  const handleRemoveShare = useCallback(
    async (targetUserId: string) => {
      if (!activeDetail) return;
      const listId = activeDetail.list.id;
      const isLeavingSelf = targetUserId === user.id;

      const res = await fetch(`/api/lists/${listId}/shares/${targetUserId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not remove access.");
      }

      if (isLeavingSelf) {
        setShareOpen(false);
        const remaining = lists.filter((l) => l.id !== listId);
        setLists(remaining);
        pushToast(`Left “${activeDetail.list.name}”`);
        if (remaining.length > 0) {
          const detailRes = await fetch(`/api/lists/${remaining[0].id}`, {
            cache: "no-store",
          });
          if (detailRes.ok) {
            const detail = (await detailRes.json()) as ListDetail;
            setActiveDetail(detail);
            window.history.replaceState(null, "", `/lists/${remaining[0].id}`);
          } else {
            setActiveDetail(null);
            window.history.replaceState(null, "", "/");
          }
        } else {
          setActiveDetail(null);
          window.history.replaceState(null, "", "/");
        }
        return;
      }

      setActiveDetail((prev) => {
        if (!prev) return null;
        const nextShares = prev.shares.filter((s) => s.userId !== targetUserId);
        const nextList = recomputeSummaryCounts(
          prev.list,
          prev.items,
          nextShares
        );
        syncListSummary(nextList);
        return { ...prev, list: nextList, shares: nextShares };
      });
      pushToast("Removed collaborator");
    },
    [activeDetail, lists, pushToast, syncListSummary, user.id]
  );

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }, [router]);

  const visibleItems = useMemo(() => {
    if (!activeDetail) return [];
    if (filter === "open") {
      return activeDetail.items.filter((i) => !i.completed);
    }
    if (filter === "done") {
      return activeDetail.items.filter((i) => i.completed);
    }
    return activeDetail.items;
  }, [activeDetail, filter]);

  const canEditActiveList =
    activeDetail?.list.role === "owner" || activeDetail?.list.role === "editor";

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Screen-reader live region */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      <Sidebar
        user={user}
        lists={lists}
        activeListId={activeListId}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectList={handleSelectList}
        onCreateList={handleCreateList}
        onLogout={handleLogout}
      />

      <main
        id="main-content"
        className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-9 lg:px-12"
      >
        <div className="mx-auto w-full max-w-[720px]">
          {activeDetail ? (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeDetail.list.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: loadingList ? 0.6 : 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
              >
                <ListHeader
                  list={activeDetail.list}
                  onOpenMobileMenu={() => setMobileMenuOpen(true)}
                  onRename={handleRenameList}
                  onOpenShare={() => setShareOpen(true)}
                  onOpenDelete={() => setDeleteTarget(activeDetail.list)}
                />

                <AddItemBar
                  inputRef={addInputRef}
                  canEdit={canEditActiveList}
                  onAdd={handleAddItem}
                />

                <FilterToolbar
                  filter={filter}
                  onChangeFilter={setFilter}
                  totalCount={activeDetail.list.totalCount}
                  openCount={activeDetail.list.openCount}
                  completedCount={activeDetail.list.completedCount}
                  canEdit={canEditActiveList}
                  clearing={clearingCompleted}
                  onClearCompleted={handleClearCompleted}
                />

                <TaskList
                  items={activeDetail.items}
                  visibleItems={visibleItems}
                  filter={filter}
                  canEdit={canEditActiveList}
                  onToggle={handleToggleItem}
                  onUpdate={handleUpdateItem}
                  onDelete={handleDeleteItem}
                  onReorder={handleReorderItems}
                />
              </motion.div>
            </AnimatePresence>
          ) : (
            <EmptyWorkspace
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onCreateList={handleCreateList}
            />
          )}
        </div>
      </main>

      <ConfirmDeleteModal
        list={deleteTarget}
        deleting={deletingList}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteList}
      />

      {activeDetail && (
        <ShareListModal
          open={shareOpen}
          list={activeDetail.list}
          shares={activeDetail.shares}
          currentUserId={user.id}
          onClose={() => setShareOpen(false)}
          onInvite={handleInviteShare}
          onUpdateRole={handleUpdateShareRole}
          onRemoveShare={handleRemoveShare}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
