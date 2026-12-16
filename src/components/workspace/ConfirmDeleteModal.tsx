"use client";

import { Loader2 } from "lucide-react";
import { Modal } from "./Modal";
import type { ListSummary } from "@/lib/lists/service";

export function ConfirmDeleteModal({
  list,
  deleting,
  onCancel,
  onConfirm,
}: {
  list: ListSummary | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const itemSummary =
    list && list.totalCount > 0
      ? `This will permanently remove ${list.totalCount} ${
          list.totalCount === 1 ? "item" : "items"
        }${list.shareCount > 0 ? " and revoke collaborator access" : ""}.`
      : "This action cannot be undone.";

  return (
    <Modal
      open={Boolean(list)}
      onClose={deleting ? () => {} : onCancel}
      title={list ? `Delete “${list.name}”?` : "Delete list"}
      description={itemSummary}
      maxWidthClass="max-w-[400px]"
    >
      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={deleting}
          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={deleting}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--danger)] px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--danger-hover)] disabled:opacity-60"
        >
          {deleting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          )}
          {deleting ? "Deleting..." : "Delete list"}
        </button>
      </div>
    </Modal>
  );
}
