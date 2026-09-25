// Every persistent table (profiles, companions, conversations, messages) is
// now Supabase-backed — this module's job has shrunk to just the
// cross-component invalidation event and a couple of small client-side
// utilities that never belonged to any one table.

const CHANGE_EVENT = "cheri:data-changed";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/**
 * Subscribes to any companions/conversations/messages write — lets a
 * persistent panel (e.g. the chat list sitting beside the open
 * conversation) stay in sync with mutations made elsewhere without a
 * shared store or prop-drilled refresh callbacks.
 */
export function onDataChanged(callback: () => void): () => void {
  if (!isBrowser()) return () => {};
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

/**
 * Fires the invalidation signal every Supabase-backed lib/db/*.ts write
 * dispatches after its own write resolves (writes are network-async, so
 * unlike the old localStorage version this can't happen as a side effect
 * of a synchronous "writeTable" — each function calls this explicitly).
 */
export function dispatchDataChanged(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Used for client-side-only ids that are never a table's primary key (e.g. lib/chat/service.ts's multi-message groupId) — real rows get their id from Postgres. */
export function generateId(): string {
  if (isBrowser() && "randomUUID" in window.crypto) {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
