const KEY_PREFIX = "cheri:";
const CHANGE_EVENT = "cheri:data-changed";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export type TableName = "profiles" | "companions" | "conversations" | "messages";

/** The raw stored JSON string for a table, or null — used to cheaply detect changes. */
export function readTableRaw(table: TableName): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(KEY_PREFIX + table);
}

export function readTable<T>(table: TableName): T[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEY_PREFIX + table);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeTable<T>(table: TableName, rows: T[]): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEY_PREFIX + table, JSON.stringify(rows));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Subscribes to any companions/conversations/messages/profiles write —
 * lets a persistent panel (e.g. the chat list sitting beside the open
 * conversation) stay in sync with mutations made elsewhere without a
 * shared store or prop-drilled refresh callbacks.
 */
export function onDataChanged(callback: () => void): () => void {
  if (!isBrowser()) return () => {};
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

export function generateId(): string {
  if (isBrowser() && "randomUUID" in window.crypto) {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Clears every Chèri table — backs "Delete all data". */
export function clearAllTables(): void {
  if (!isBrowser()) return;
  const tables: TableName[] = ["profiles", "companions", "conversations", "messages"];
  for (const table of tables) {
    window.localStorage.removeItem(KEY_PREFIX + table);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
