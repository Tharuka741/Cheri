"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import { onDataChanged } from "@/lib/db/storage";
import { useRefreshable } from "@/lib/use-refreshable";

/** Shared by the chat list, the detail placeholder, and the layout that
 * toggles mobile visibility between them — each derives it independently
 * from the same synchronous source, so there's no store to keep in sync. */
export function useCompanionCount(): number {
  const { profile } = useSession();
  const [count, reload] = useRefreshable(
    () => (profile ? companionsDb.listByUser(profile.id).length : 0),
    [profile?.id]
  );
  useEffect(() => onDataChanged(reload), [reload]);
  return count;
}
