"use client";

import { useEffect, useRef } from "react";
import { dispatchNotification } from "@/lib/chat/notifications";
import { useCompanionsWithChatMeta } from "@/lib/chat/companions-provider";

/**
 * App-wide (mounted once in AppShell, alongside useProactiveMessages —
 * same "not tied to any open page" precedent), not per-conversation. Its
 * only job is deciding *when a new unread arrival deserves a toast*: it
 * diffs the shared `unreadNotifications` list (CompanionsProvider) against
 * what it saw last time, per companion's latest-unread-message id. A new
 * id means an actual new message; a companion dropping out of the list
 * (read elsewhere) or an unrelated table write (e.g. the user's own
 * message, which never becomes "unread") produces no diff, so no toast.
 *
 * Deliberately no toast for whatever's already unread at mount/reload —
 * the baseline snapshot is taken once up front (the first time this
 * identity's notifications resolve), before any diffing happens, so only
 * messages that arrive *while this is watching* count as "new".
 *
 * As of the redundant-Supabase-calls performance fix, this no longer owns
 * its own `getUnreadNotifications()` fetch — it reads the same shared list
 * every other unread-driven UI (nav badges, the bell) already reads, so it
 * needs an explicit baseline reset (`lastSeenRef.current = null`) on
 * identity change instead of the reset previously being implicit in its
 * own per-identity fetch-on-mount effect.
 */
export function useUnreadWatcher(userId: string | undefined, openCompanionId: string | null): void {
  const { unreadNotifications, rowsUserId } = useCompanionsWithChatMeta();
  const lastSeenRef = useRef<Map<string, string> | null>(null);
  const openCompanionIdRef = useRef(openCompanionId);

  useEffect(() => {
    openCompanionIdRef.current = openCompanionId;
  }, [openCompanionId]);

  // Reset the baseline whenever the signed-in identity changes, so a
  // switch from one account to another doesn't diff against the previous
  // account's unread state (or toast for the new account's pre-existing
  // unread messages).
  useEffect(() => {
    lastSeenRef.current = null;
  }, [userId]);

  useEffect(() => {
    // Wait until the shared rows really belong to this user. On a reload
    // the provider first resolves an empty list (no session yet); taking
    // that as the baseline made every existing unread message look new and
    // toast again.
    if (!userId || rowsUserId !== userId) return;

    if (lastSeenRef.current === null) {
      // First resolve for this identity — establish the baseline only, no
      // toasts for what's already unread.
      lastSeenRef.current = new Map(unreadNotifications.map((n) => [n.companionId, n.latestMessageId]));
      return;
    }

    for (const notification of unreadNotifications) {
      const previousLatestId = lastSeenRef.current.get(notification.companionId);
      if (previousLatestId === notification.latestMessageId) continue;

      const isActivelyViewing =
        openCompanionIdRef.current === notification.companionId &&
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        document.hasFocus();
      if (!isActivelyViewing) {
        dispatchNotification(notification);
      }
    }
    lastSeenRef.current = new Map(unreadNotifications.map((n) => [n.companionId, n.latestMessageId]));
  }, [unreadNotifications, rowsUserId, userId]);
}
