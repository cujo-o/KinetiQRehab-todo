"use client";

import type { OAuthProvidersConfig } from "@/lib/auth/oauth";

export function OAuthButtons({
  providers,
}: {
  providers: OAuthProvidersConfig;
}) {
  if (!providers.google && !providers.github) {
    return null;
  }

  return (
    <div className="mt-5">
      <div className="relative my-5 flex items-center">
        <div className="flex-1 border-t border-[var(--border)]" />
        <span className="px-3 text-[12px] font-medium text-[var(--text-muted)]">
          or continue with
        </span>
        <div className="flex-1 border-t border-[var(--border)]" />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {providers.google && (
          <a
            href="/api/auth/oauth/google"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.97 3v2.49h3.18c1.86-1.71 2.93-4.24 2.93-7.24 0-.4-.04-.79-.23-1.17z"
              />
              <path
                fill="currentColor"
                d="M12.17 22c2.65 0 4.88-.88 6.5-2.38l-3.18-2.49c-.88.59-2 .94-3.32.94-2.55 0-4.72-1.72-5.49-4.04H3.4v2.56A9.99 9.99 0 0 0 12.17 22z"
              />
              <path
                fill="currentColor"
                d="M6.68 14.03a6 6 0 0 1 0-3.84V7.63H3.4a10 10 0 0 0 0 8.96l3.28-2.56z"
              />
              <path
                fill="currentColor"
                d="M12.17 6.15c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.21 14.82 2.22 12.17 2.22A9.99 9.99 0 0 0 3.4 7.63l3.28 2.56c.77-2.32 2.94-4.04 5.49-4.04z"
              />
            </svg>
            Google
          </a>
        )}

        {providers.github && (
          <a
            href="/api/auth/oauth/github"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
            GitHub
          </a>
        )}
      </div>
    </div>
  );
}
