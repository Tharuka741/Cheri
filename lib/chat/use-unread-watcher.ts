"use client";

import { useEffect, useRef } from "react";
import { onDataChanged } from "@/lib/db/storage";
import { dispatchNotification, getUnreadNotifications } from "@/lib/chat/notifications";

/**
 * App-wide (mounted once in AppShell, alongside useProactiveMessages —
 * same "not tied to any open page" precedent), not per-conversation. Its
 * only job is deciding *when a new unread arrival deserves a toast*: it
 * re-derives the unread list on every data change (the same list the nav
 * badge/notification dropdown already read) and diffs each companion's
 * latest-unread-message id against what it saw last time. A new id means
 * an actual new message; a companion dropping out of the list (read
 * elsewhere) or an unrelated table write (e.g. the user's own message,
 * which never becomes "unread") produces no diff, so no toast.
 *
 * Deliberately no toast for whatever's already unread at mount/reload —
 * the baseline snapshot is taken once up front, before subscribing, so
 * only messages that arrive *while this is watching* count as "new".
 */
export function useUnreadWatcher(userId: string | undefined, openCompanionId: string | null): void {
  const lastSeenRef = useRef<Map<string, string>>(new Map());
  const openCompanionIdRef = useRef(openCompanionId);

  useEffect(() => {
    openCompanionIdRef.current = openCompanionId;
  }, [openCompanionId]);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    getUnreadNotifications().then((initial) => {
      if (!cancelled) {
        lastSeenRef.current = new Map(initial.map((n) => [n.companionId, n.latestMessageId]));
      }
    });

    const unsubscribe = onDataChanged(() => {
      void getUnreadNotifications().then((current) => {
        if (cancelled) return;
        for (const notification of current) {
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
        lastSeenRef.current = new Map(current.map((n) => [n.companionId, n.latestMessageId]));
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [userId]);
}
