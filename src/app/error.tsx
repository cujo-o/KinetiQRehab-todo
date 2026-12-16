"use client";

import { useEffect } from "react";
import { Logo } from "@/components/Logo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center">
      <Logo className="mb-6" />
      <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-[360px] text-[14px] leading-relaxed text-[var(--text-secondary)]">
        An unexpected error occurred while loading this page. Try reloading.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        Try again
      </button>
    </div>
  );
}
