"use client";

import { useCompanionsWithChatMeta } from "@/lib/chat/companions-provider";

/**
 * Total unread message count across every companion — backs the badge on
 * the Chats nav item (desktop and mobile) and the notification bell.
 * Thin passthrough onto the shared CompanionsProvider (no more `userId`
 * param, no more independent query — this used to run its own
 * `getTotalUnreadCount()` fetch per call site, and was called from both
 * TopNav and BottomTabBar simultaneously).
 */
export function useTotalUnreadCount(): number {
  return useCompanionsWithChatMeta().totalUnreadCount;
}
