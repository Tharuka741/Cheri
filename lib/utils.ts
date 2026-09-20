import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatRelativeDay(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays <= 0) return formatTime(iso);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: "short" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

const SINHALA_UNICODE_RANGE = /[඀-෿]/;

/** True if the text contains actual Sinhala script — does not catch romanized Sinhala. */
export function containsSinhala(text: string): boolean {
  return SINHALA_UNICODE_RANGE.test(text);
}

function daysSince(iso: string): number {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((startOfToday.getTime() - startOfDate.getTime()) / (1000 * 60 * 60 * 24));
}

/** Calendar day this timestamp falls on — used to group messages into day sections. */
export function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export type DayDividerKind = "today" | "yesterday" | "weekday" | "date";

export function dayDividerKind(iso: string): DayDividerKind {
  const diff = daysSince(iso);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 7) return "weekday";
  return "date";
}

function intlLocale(locale: string): string {
  return locale === "si" ? "si-LK" : "en-US";
}

export function formatWeekday(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { weekday: "long" });
}

export function formatFullDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { month: "long", day: "numeric" });
}
