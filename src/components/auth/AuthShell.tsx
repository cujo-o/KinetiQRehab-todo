"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { EASE_OUT } from "@/lib/motion";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)]">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <Link
          href="/login"
          className="rounded-lg focus-visible:outline-offset-4"
          aria-label="KinetiQRehab-todo home"
        >
          <Logo />
        </Link>
        <ThemeToggle />
      </header>

      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 pb-16 pt-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className="w-full max-w-[392px]"
        >
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7">
            <div className="mb-6">
              <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {subtitle}
                </p>
              )}
            </div>

            {children}
          </div>

          {footer && (
            <div className="mt-5 text-center text-[13px] text-[var(--text-secondary)]">
              {footer}
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
}
