"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import * as companionsDb from "@/lib/db/companions";
import type { CompanionWithChatMeta } from "@/lib/db/companions";
import { onDataChanged } from "@/lib/db/storage";
import { useSession } from "@/lib/auth/use-session";
import { deriveTotalUnreadCount, deriveUnreadNotifications, type UnreadNotification } from "@/lib/chat/notifications";

/**
 * Single shared `companionsDb.listMineWithChatMeta()` query for the whole
 * app, replacing what used to be up to 5 independent copies of the exact
 * same query (`ChatList`, `NotificationButton`, `useTotalUnreadCount` via
 * both `TopNav` and `BottomTabBar`, `useUnreadWatcher`) — a real, measured
 * contributor to the redundant-Supabase-calls performance issue (see
 * PROGRESS.md's data-layer-performance section). Refetches only on
 * `onDataChanged` (a real write happened) and when the signed-in identity
 * changes — deliberately NOT on `onGenerationChanged` (the typing-
 * indicator event): a typing-state flip changes no row this query would
 * return, so refetching for it would be pure waste; `ChatList` handles its
 * own typing-indicator re-render locally instead, with no network call.
 *
 * `unreadNotifications`/`totalUnreadCount` are derived once here (pure
 * functions, `lib/chat/notifications.ts`) and memoized, so consumers don't
 * each re-filter/re-reduce the same array — this is what lets
 * `NotificationButton`, both nav badges, and `useUnreadWatcher` share one
 * computation instead of four.
 *
 * Stale-while-revalidate, not a hard reset on every refresh: `rows` keeps
 * its last-resolved value while a refetch is in flight, and `loading` only
 * reflects the TRUE first load — no consumer should ever see this provider
 * force them back into a blank/loading state on a background refresh (the
 * same principle the chat page's own `companionLoading && !companion` fix
 * relies on).
 */

interface CompanionsContextValue {
  rows: CompanionWithChatMeta[];
  loading: boolean;
  /**
   * The user id `rows` were last successfully fetched for (`null` = fetched
   * while signed out, `undefined` = never fetched). `loading` alone can't
   * tell a consumer this: on a reload the provider first resolves `[]` for
   * "no session yet", then the real rows once the session arrives.
   */
  rowsUserId: string | null | undefined;
  refresh: () => void;
  unreadNotifications: UnreadNotification[];
  totalUnreadCount: number;
}

const CompanionsContext = createContext<CompanionsContextValue | null>(null);

export function CompanionsProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useSession();
  const [rows, setRows] = useState<CompanionWithChatMeta[]>([]);
  // True only until the first successful resolve for the current identity
  // — flips false even on error, so a failed fetch doesn't wedge consumers
  // in a permanent loading state.
  const [everResolved, setEverResolved] = useState(false);
  const [rowsUserId, setRowsUserId] = useState<string | null | undefined>(undefined);
  const [tick, setTick] = useState(0);

  const profileId = profile?.id;

  useEffect(() => {
    let cancelled = false;
    // Matches every existing consumer's own guard (NotificationButton,
    // useTotalUnreadCount, useUnreadWatcher all already skip the query
    // entirely when signed out) — `anon` role has zero grants on
    // `companions` (see supabase/migrations' RLS/grants pass), so querying
    // with no session at all isn't just wasteful, it's a guaranteed
    // permission error, not an empty result. Routed through the same
    // .then() chain as the real fetch (never a synchronous setState at the
    // top of the effect body) to satisfy react-hooks/set-state-in-effect.
    const fetchRows = profileId ? companionsDb.listMineWithChatMeta() : Promise.resolve([]);
    fetchRows
      .then((data) => {
        if (cancelled) return;
        setRows(data);
        setRowsUserId(profileId ?? null);
        setEverResolved(true);
      })
      .catch((err) => {
        console.error("CompanionsProvider: listMineWithChatMeta() failed:", err);
        if (!cancelled) setEverResolved(true);
      });
    return () => {
      cancelled = true;
    };
    // Deliberately depends on `profile?.id` (a stable primitive), not the
    // whole `profile` object — SessionProvider hands out a new `profile`
    // object identity on every real auth event (including a routine token
    // refresh with no actual identity change), which would otherwise
    // refetch this query far more often than the data could have changed.
  }, [profileId, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => onDataChanged(refresh), [refresh]);

  // Feeds useCompanionChatMeta()'s module-level store (see below) — kept in
  // sync with every `rows` update so a single-companion consumer's snapshot
  // is never stale, without that consumer needing to subscribe to this
  // broader context itself.
  useEffect(() => {
    latestRows = rows;
    rowListeners.forEach((listener) => listener());
  }, [rows]);

  const unreadNotifications = useMemo(() => deriveUnreadNotifications(rows), [rows]);
  const totalUnreadCount = useMemo(() => deriveTotalUnreadCount(unreadNotifications), [unreadNotifications]);

  const value = useMemo<CompanionsContextValue>(
    () => ({ rows, loading: !everResolved, rowsUserId, refresh, unreadNotifications, totalUnreadCount }),
    [rows, everResolved, rowsUserId, refresh, unreadNotifications, totalUnreadCount]
  );

  return <CompanionsContext.Provider value={value}>{children}</CompanionsContext.Provider>;
}

export function useCompanionsWithChatMeta(): CompanionsContextValue {
  const ctx = useContext(CompanionsContext);
  if (!ctx) {
    throw new Error("useCompanionsWithChatMeta must be used within a CompanionsProvider.");
  }
  return ctx;
}

/**
 * A single companion's own row, WITHOUT subscribing to re-render on every
 * OTHER companion's change — unlike useCompanionsWithChatMeta(), which
 * (being a plain useContext read) re-renders every consumer whenever the
 * provider's `rows` changes at all, regardless of which companion changed.
 * ChatConversationPage uses this specifically so an unrelated companion's
 * message/edit doesn't re-render the currently open conversation (a real,
 * measured regression from consuming the broad context directly — see
 * PROGRESS.md's Phase 6 section).
 *
 * Deliberately module-level (not derived from `useContext`) — there is
 * exactly one CompanionsProvider mounted app-wide (app/[locale]/(app)/layout.tsx),
 * so this is safe the same way lib/db/storage.ts's onDataChanged/
 * dispatchDataChanged window-event pub-sub already is, and it's what lets
 * this hook avoid `useContext` (and the un-scoped re-render that comes with
 * it) entirely. Uses React's own useSyncExternalStore — no new library —
 * with a content-addressed snapshot cache so React's reference-equality
 * check only sees a "change" when this specific companion's row actually
 * differs (any field: companion data, conversationId, lastMessage,
 * unreadCount — not just a coarse heuristic like `updated_at`, which
 * profile edits don't bump).
 */
let latestRows: CompanionWithChatMeta[] = [];
const rowListeners = new Set<() => void>();
const entrySnapshotCache = new Map<string, { row: CompanionWithChatMeta | null; sig: string }>();

function subscribeToRows(callback: () => void): () => void {
  rowListeners.add(callback);
  return () => rowListeners.delete(callback);
}

function getCompanionEntrySnapshot(companionId: string): CompanionWithChatMeta | null {
  const row = latestRows.find((r) => r.companion.id === companionId) ?? null;
  const sig = row ? JSON.stringify(row) : "null";
  const cached = entrySnapshotCache.get(companionId);
  if (cached && cached.sig === sig) return cached.row;
  entrySnapshotCache.set(companionId, { row, sig });
  return row;
}

function getServerCompanionEntrySnapshot(): null {
  return null;
}

export function useCompanionChatMeta(companionId: string): CompanionWithChatMeta | null {
  return useSyncExternalStore(
    subscribeToRows,
    () => getCompanionEntrySnapshot(companionId),
    getServerCompanionEntrySnapshot
  );
}
