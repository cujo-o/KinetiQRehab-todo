"use client";

import { useState } from "react";
import { AlertCircle, Loader2, LogOut, Trash2, UserPlus } from "lucide-react";
import { Modal } from "./Modal";
import { getInitials } from "@/lib/utils";
import type { ListSummary, ShareDto } from "@/lib/lists/service";
import type { ShareRole } from "@/db/schema";

export function ShareListModal({
  open,
  list,
  shares,
  currentUserId,
  onClose,
  onInvite,
  onUpdateRole,
  onRemoveShare,
}: {
  open: boolean;
  list: ListSummary;
  shares: ShareDto[];
  currentUserId: string;
  onClose: () => void;
  onInvite: (email: string, role: ShareRole) => Promise<void>;
  onUpdateRole: (targetUserId: string, role: ShareRole) => Promise<void>;
  onRemoveShare: (targetUserId: string) => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mutatingUserId, setMutatingUserId] = useState<string | null>(null);

  const isOwner = list.role === "owner";

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Enter an email address to invite.");
      return;
    }

    setBusy(true);
    try {
      await onInvite(email.trim(), role);
      setEmail("");
      setRole("editor");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not share this list."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: ShareRole) {
    setError(null);
    setMutatingUserId(userId);
    try {
      await onUpdateRole(userId, nextRole);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update permission."
      );
    } finally {
      setMutatingUserId(null);
    }
  }

  async function handleRemove(userId: string) {
    setError(null);
    setMutatingUserId(userId);
    try {
      await onRemoveShare(userId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update access."
      );
    } finally {
      setMutatingUserId(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share “${list.name}”`}
      description={
        isOwner
          ? "Invite another KinetiQRehab-todo account by email to collaborate on this list."
          : `Owned by ${list.ownerName} (${list.ownerEmail}).`
      }
      maxWidthClass="max-w-[468px]"
    >
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isOwner && (
        <form onSubmit={handleInviteSubmit} noValidate className="mb-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="share-email-input" className="sr-only">
              Collaborator email
            </label>
            <input
              id="share-email-input"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="colleague@example.com"
              className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus)] focus:outline-none"
            />
            <div className="flex gap-2">
              <label htmlFor="share-role-select" className="sr-only">
                Permission role
              </label>
              <select
                id="share-role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as ShareRole)}
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--focus)] focus:outline-none"
              >
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-[13px] font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Share
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-1">
        <p className="mb-2 text-[11.5px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          People with access
        </p>

        {/* Owner row */}
        <div className="flex items-center justify-between gap-3 rounded-lg px-2 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[12px] font-semibold text-[var(--text-primary)]">
              {getInitials(list.ownerName, list.ownerEmail)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                {list.ownerName}
                {list.ownerId === currentUserId ? " (you)" : ""}
              </p>
              <p className="truncate text-[12px] text-[var(--text-muted)]">
                {list.ownerEmail}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
            Owner
          </span>
        </div>

        {/* Collaborator rows */}
        {shares.length === 0 ? (
          <p className="px-2 py-3 text-[13px] text-[var(--text-muted)]">
            Not shared with anyone else yet.
          </p>
        ) : (
          shares.map((share) => {
            const isSelf = share.userId === currentUserId;
            const isRowBusy = mutatingUserId === share.userId;

            return (
              <div
                key={share.id}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[12px] font-semibold text-[var(--text-primary)]">
                    {getInitials(share.name, share.email)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                      {share.name}
                      {isSelf ? " (you)" : ""}
                    </p>
                    <p className="truncate text-[12px] text-[var(--text-muted)]">
                      {share.email}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isOwner ? (
                    <>
                      <select
                        aria-label={`Permission for ${share.email}`}
                        value={share.role}
                        disabled={isRowBusy}
                        onChange={(e) =>
                          handleRoleChange(
                            share.userId,
                            e.target.value as ShareRole
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] px-2 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--focus)] focus:outline-none disabled:opacity-50"
                      >
                        <option value="editor">Can edit</option>
                        <option value="viewer">Can view</option>
                      </select>

                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => handleRemove(share.userId)}
                        aria-label={`Remove ${share.email} from list`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)]">
                      {share.role === "editor" ? "Can edit" : "Can view"}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {!isOwner && (
        <div className="mt-5 flex justify-end border-t border-[var(--border)] pt-4">
          <button
            type="button"
            disabled={mutatingUserId === currentUserId}
            onClick={() => handleRemove(currentUserId)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3.5 text-[13px] font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger)] hover:text-white disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Leave list
          </button>
        </div>
      )}
    </Modal>
  );
}
