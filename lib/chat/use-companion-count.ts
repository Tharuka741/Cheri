"use client";

import { useEffect } from "react";
import * as companionsDb from "@/lib/db/companions";
import { onDataChanged } from "@/lib/db/storage";
import { useRefreshable } from "@/lib/use-refreshable";

/**
 * Shared by the chat list, the detail placeholder, and the layout that
 * toggles mobile visibility between them — each derives it independently
 * from the same source, so there's no store to keep in sync.
 *
 * `listMine()` is RLS-scoped to whichever real Supabase session exists —
 * no more explicit signed-in-vs-guest branching here (the old
 * `GUEST_USER_ID` sentinel branch is gone; a guest preview is meant to be a
 * real Supabase Anonymous Sign-in once the Auth pass wires it up, which
 * `listMine()` will pick up automatically with zero change here). Until
 * then, with no real session, this returns 0 — expected, not a bug.
 */
export function useCompanionCount(): number {
  const [count, reload] = useRefreshable(() => companionsDb.listMine().then((rows) => rows.length), [], 0);
  useEffect(() => onDataChanged(reload), [reload]);
  return count;
}
