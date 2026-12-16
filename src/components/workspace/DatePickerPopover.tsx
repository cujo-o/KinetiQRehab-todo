"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Calendar, CalendarDays, CalendarOff, Sun, X } from "lucide-react";
import { addDaysIso, getTodayIso } from "@/lib/dates";
import { EASE_OUT } from "@/lib/motion";

const MOBILE_QUERY = "(max-width: 639px)";

function subscribeMobile(callback: () => void): () => void {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getMobileSnapshot(): boolean {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

function useIsMobileViewport(): boolean {
  return useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    getServerMobileSnapshot
  );
}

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
  const isMobile = useIsMobileViewport();

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    if (isMobile) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
        document.removeEventListener("keydown", handleKeyDown);
      };
    }

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isMobile, onClose]);

  const today = getTodayIso();
  const tomorrow = addDaysIso(1);
  const nextWeek = addDaysIso(7);

  const presets = [
    {
      label: "Today",
      iso: today,
      icon: Sun,
      iconClass: "text-[var(--today)]",
    },
    {
      label: "Tomorrow",
      iso: tomorrow,
      icon: Calendar,
      iconClass: "text-[var(--text-muted)]",
    },
    {
      label: "Next week",
      iso: nextWeek,
      icon: CalendarDays,
      iconClass: "text-[var(--text-muted)]",
    },
  ];

  // Mobile (<640px): full-width native-feeling bottom sheet via portal so it never clips off-screen
  if (isMobile) {
    if (typeof document === "undefined") return null;

    return createPortal(
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              aria-hidden="true"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Choose due date"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="relative z-10 w-full max-w-lg rounded-t-2xl border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 shadow-[var(--shadow-lg)]"
            >
              {/* Drag indicator */}
              <div
                aria-hidden="true"
                className="mx-auto mb-3 h-1 w-9 rounded-full bg-[var(--border-strong)]"
              />

              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                  Due date
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close date picker"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-1">
                {presets.map((preset) => {
                  const Icon = preset.icon;
                  const selected = value === preset.iso;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        onChange(preset.iso);
                        onClose();
                      }}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2.5 text-[14.5px] transition-colors active:bg-[var(--bg-hover)] ${
                        selected
                          ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 ${preset.iconClass}`}
                          aria-hidden="true"
                        />
                        {preset.label}
                      </span>
                      <span className="text-[13px] tabular-nums text-[var(--text-muted)]">
                        {preset.iso.slice(5)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="my-3 border-t border-[var(--border)]" />

              <div>
                <label
                  htmlFor="mobile-custom-due-date"
                  className="mb-1.5 block text-[12.5px] font-medium text-[var(--text-muted)]"
                >
                  Pick a date
                </label>
                <input
                  id="mobile-custom-due-date"
                  type="date"
                  aria-label="Custom due date"
                  value={value ?? ""}
                  onChange={(e) => {
                    const next = e.target.value || null;
                    onChange(next);
                    if (next) onClose();
                  }}
                  className="h-11 w-full min-w-0 appearance-none rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 text-[15px] text-[var(--text-primary)] focus:border-[var(--focus)] focus:outline-none"
                />
              </div>

              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(null);
                    onClose();
                  }}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 text-[14px] font-medium text-[var(--danger)] transition-colors"
                >
                  <CalendarOff className="h-4 w-4" aria-hidden="true" />
                  Clear due date
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    );
  }

  // Desktop (>=640px): compact anchored popover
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
            {presets.map((preset) => {
              const Icon = preset.icon;
              const selected = value === preset.iso;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onChange(preset.iso);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors hover:bg-[var(--bg-hover)] ${
                    selected
                      ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon
                      className={`h-3.5 w-3.5 ${preset.iconClass}`}
                      aria-hidden="true"
                    />
                    {preset.label}
                  </span>
                  <span className="text-[11.5px] tabular-nums text-[var(--text-muted)]">
                    {preset.iso.slice(5)}
                  </span>
                </button>
              );
            })}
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
