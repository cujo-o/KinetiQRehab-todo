/**
 * Pure calendar-date helpers (YYYY-MM-DD) avoiding timezone drift.
 */

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return formatLocalIsoDate(new Date());
}

export function addDaysIso(days: number, baseDate: Date = new Date()): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + days
  );
  return formatLocalIsoDate(d);
}

export function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export type DueDateState = "overdue" | "today" | "tomorrow" | "upcoming" | "none";

export function getDueDateState(
  dueDate: string | null | undefined,
  completed: boolean,
  todayIso: string = getTodayIso()
): DueDateState {
  if (!dueDate) return "none";
  if (!completed && dueDate < todayIso) return "overdue";
  if (dueDate === todayIso) return "today";

  const base = parseIsoDate(todayIso);
  if (base) {
    const tomorrowIso = addDaysIso(1, base);
    if (dueDate === tomorrowIso) return "tomorrow";
  }

  return "upcoming";
}

export function formatDueDateLabel(
  dueDate: string,
  completed: boolean,
  todayIso: string = getTodayIso()
): string {
  const state = getDueDateState(dueDate, completed, todayIso);
  const parsed = parseIsoDate(dueDate);
  if (!parsed) return dueDate;

  const currentYear = Number(todayIso.slice(0, 4));
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(parsed.getFullYear() !== currentYear ? { year: "numeric" } : {}),
  }).format(parsed);

  if (state === "today") return "Today";
  if (state === "tomorrow") return "Tomorrow";
  if (state === "overdue") return `Overdue · ${formatted}`;
  return formatted;
}
