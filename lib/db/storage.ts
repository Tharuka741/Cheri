// Every persistent table (profiles, companions, conversations, messages) is
// now Supabase-backed — this module's job has shrunk to just the
// cross-component invalidation event and a couple of small client-side
// utilities that never belonged to any one table.

const CHANGE_EVENT = "cheri:data-changed";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/**
 * Optional, additive context for a data-changed dispatch — lets a consumer
 * that cares about ONE specific companion/conversation (e.g. the open chat
 * page) skip refetching/re-rendering for a write that's provably about
 * something else, instead of always treating every dispatch as globally
 * relevant. Deliberately minimal (no `type` enum, no broader event schema —
 * "do not over-engineer this," per the pass that added this) and always
 * OPTIONAL: a call site that doesn't pass one, or a consumer that ignores
 * the argument entirely, keeps working exactly as before — see
 * `onDataChanged`'s docs for the safe-by-default consumer contract this
 * relies on.
 */
export interface DataChangeDetail {
  companionId?: string;
  conversationId?: string;
}

/**
 * Subscribes to any companions/conversations/messages write — lets a
 * persistent panel (e.g. the chat list sitting beside the open
 * conversation) stay in sync with mutations made elsewhere without a
 * shared store or prop-drilled refresh callbacks.
 *
 * The callback receives an optional `DataChangeDetail`. **Safe-by-default
 * contract**: a callback that ignores the argument (the vast majority —
 * `CompanionsProvider`, `ChatList`'s delete flow, etc.) behaves exactly as
 * before, unconditionally refetching on every dispatch — that's correct
 * for anything that reasons about the whole list. Only a consumer that
 * explicitly wants to filter (currently just `ChatConversationPage`) reads
 * the detail and skips dispatches that name a different companion/
 * conversation than the one it cares about. A dispatch with NO detail
 * (any call site not yet updated to pass one) must always be treated as
 * "could be relevant" by any filtering consumer — never skipped.
 */
export function onDataChanged(callback: (detail?: DataChangeDetail) => void): () => void {
  if (!isBrowser()) return () => {};
  const handler = (e: Event) => callback((e as CustomEvent<DataChangeDetail | undefined>).detail);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

/**
 * Fires the invalidation signal every Supabase-backed lib/db/*.ts write
 * dispatches after its own write resolves (writes are network-async, so
 * unlike the old localStorage version this can't happen as a side effect
 * of a synchronous "writeTable" — each function calls this explicitly).
 * `detail` is optional context for consumers that want to filter — see
 * `DataChangeDetail`/`onDataChanged`.
 */
export function dispatchDataChanged(detail?: DataChangeDetail): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail }));
}

/** Used for client-side-only ids that are never a table's primary key (e.g. lib/chat/service.ts's multi-message groupId) — real rows get their id from Postgres. */
export function generateId(): string {
  if (isBrowser() && "randomUUID" in window.crypto) {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
