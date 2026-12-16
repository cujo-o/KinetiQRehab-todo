import { cn } from "@/lib/utils";

export function Logo({
  size = "md",
  showWordmark = true,
  className,
}: {
  size?: "sm" | "md";
  showWordmark?: boolean;
  className?: string;
}) {
  const iconSize = size === "sm" ? "h-6 w-6" : "h-7 w-7";
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 select-none", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-sm)]",
          iconSize
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="h-3.5 w-3.5"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4.5 10.5L8 14L15.5 6.5" />
        </svg>
      </span>
      {showWordmark && (
        <span className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          KinetiQRehab-todo
        </span>
      )}
    </span>
  );
}
