import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center">
      <Logo className="mb-6" />
      <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
        Page not found
      </h1>
      <p className="mt-2 max-w-[340px] text-[14px] leading-relaxed text-[var(--text-secondary)]">
        The page or list you requested doesn’t exist or you don’t have access to
        it.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        Back to lists
      </Link>
    </div>
  );
}
