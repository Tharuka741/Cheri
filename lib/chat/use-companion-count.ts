"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import { onDataChanged } from "@/lib/db/storage";
import { GUEST_USER_ID } from "@/lib/guest";
import { useRefreshable } from "@/lib/use-refreshable";

/** Shared by the chat list, the detail placeholder, and the layout that
 * toggles mobile visibility between them — each derives it independently
 * from the same synchronous source, so there's no store to keep in sync.
 * Signed out, this counts the visitor's own guest-owned companion(s) (see
 * lib/guest.ts), not zero — kept consistent with ChatList itself. */
export function useCompanionCount(): number {
  const { profile } = useSession();
  const [count, reload] = useRefreshable(
    () => companionsDb.listByUser(profile ? profile.id : GUEST_USER_ID).length,
    [profile?.id]
  );
  useEffect(() => onDataChanged(reload), [reload]);
  return count;
}
