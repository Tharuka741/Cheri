"use client";

import { useEffect } from "react";
import { onDataChanged } from "@/lib/db/storage";
import { getTotalUnreadCount } from "@/lib/chat/notifications";
import { useRefreshable } from "@/lib/use-refreshable";

/** Total unread message count across every companion — backs the badge on the Chats nav item (desktop and mobile) and the notification bell. */
export function useTotalUnreadCount(userId: string | undefined): number {
  const [count, refresh] = useRefreshable(() => (userId ? getTotalUnreadCount() : Promise.resolve(0)), [userId], 0);
  useEffect(() => onDataChanged(refresh), [refresh]);
  return count;
}
