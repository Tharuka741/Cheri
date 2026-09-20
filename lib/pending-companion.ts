import type { PersonalityId } from "@/types/database";

/**
 * Holds a signed-out visitor's Create-wizard selections across the redirect
 * to sign-up, since (unlike a Featured Companion preview) nothing is created
 * until they actually have an account — see PROGRESS.md for why the wizard
 * gates at its last step instead of previewing like a Featured Companion.
 */
export interface PendingCompanion {
  name: string;
  personality: PersonalityId;
  backstory: string;
  avatarIndex: number;
}

const KEY = "cheri:pending-companion";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function savePendingCompanion(data: PendingCompanion): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEY, JSON.stringify(data));
}

export function getPendingCompanion(): PendingCompanion | null {
  if (!isBrowser()) return null;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingCompanion;
  } catch {
    return null;
  }
}

export function clearPendingCompanion(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEY);
}
