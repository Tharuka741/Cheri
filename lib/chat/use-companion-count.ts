"use client";

import { useCompanionsWithChatMeta } from "@/lib/chat/companions-provider";

/**
 * Shared by the chat list, the detail placeholder, and the layout that
 * toggles mobile visibility between them. Thin passthrough onto the shared
 * CompanionsProvider (`rows.length`) instead of this hook's own independent
 * `listMine()` query — `listMine()` and `listMineWithChatMeta()` return the
 * same row set under the same RLS scope, so `.length` is a safe substitute.
 */
export function useCompanionCount(): number {
  return useCompanionsWithChatMeta().rows.length;
}
