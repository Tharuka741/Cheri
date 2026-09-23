import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";

/**
 * There's no dedicated `notifications` table — a "notification" here is
 * just an unread companion message, derived fresh from the existing
 * `messages` table (same source `chat-list.tsx`'s per-row unread badge
 * already reads from — see `messagesDb.unreadCompanionCount`). This keeps
 * "notification" and "unread" the same concept everywhere instead of two
 * parallel systems that could drift out of sync: opening a conversation
 * (which already marks its messages read) is what clears its notification,
 * with no separate dismiss state to manage.
 */
export interface UnreadNotification {
  companionId: string;
  companionName: string;
  companionAvatar: string;
  /** The most recent unread message's text. */
  preview: string;
  /** Unread message count for this companion's conversation. */
  unreadCount: number;
  /** id of the most recent unread message — used to detect "a new one arrived" without re-diffing content. */
  latestMessageId: string;
  latestAt: string;
}

/** One entry per companion with at least one unread message, newest first. */
export function getUnreadNotifications(userId: string): UnreadNotification[] {
  const items: UnreadNotification[] = [];

  for (const companion of companionsDb.listByUser(userId)) {
    const conversation = conversationsDb.getByCompanion(companion.id);
    if (!conversation) continue;

    const unreadCount = messagesDb.unreadCompanionCount(conversation.id);
    if (unreadCount === 0) continue;

    const conversationMessages = messagesDb.listByConversation(conversation.id);
    let latest = null;
    for (let i = conversationMessages.length - 1; i >= 0; i--) {
      if (conversationMessages[i].sender === "companion" && conversationMessages[i].read_at === null) {
        latest = conversationMessages[i];
        break;
      }
    }
    if (!latest) continue;

    items.push({
      companionId: companion.id,
      companionName: companion.name,
      companionAvatar: companion.avatar,
      preview: latest.content,
      unreadCount,
      latestMessageId: latest.id,
      latestAt: latest.created_at,
    });
  }

  return items.sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

/** Total unread message count across every companion — backs the nav badge. */
export function getTotalUnreadCount(userId: string): number {
  return getUnreadNotifications(userId).reduce((sum, n) => sum + n.unreadCount, 0);
}

const NOTIFICATION_EVENT = "cheri:notification";

/**
 * Fired when a companion message becomes unread while the user isn't
 * actively looking at that conversation (see `useUnreadWatcher`) — this is
 * specifically the "new, not yet seen" signal that drives the toast; it's
 * separate from `onDataChanged` (which fires on every table write and
 * doesn't say what changed) the same way `onGenerationChanged`/
 * `onChatError` are their own events in `lib/chat/service.ts` rather than
 * overloading the generic one.
 */
export function dispatchNotification(notification: UnreadNotification): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT, { detail: notification }));
}

export function onNotification(callback: (notification: UnreadNotification) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => callback((e as CustomEvent<UnreadNotification>).detail);
  window.addEventListener(NOTIFICATION_EVENT, handler);
  return () => window.removeEventListener(NOTIFICATION_EVENT, handler);
}
