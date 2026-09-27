"use client";

import { useEffect } from "react";
import type { Companion } from "@/types/database";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { evaluateProactiveGate } from "@/lib/chat/proactive";
import { isGenerating, scheduleProactiveMessage } from "@/lib/chat/service";

const POLL_INTERVAL_MS = 60_000;

/**
 * Mounted once (in AppShell) for the signed-in user. Every ~60s, runs the
 * cheap local gate (lib/chat/proactive.ts — no AI call) across all of the
 * user's companions; if more than one genuinely qualifies at once, only the
 * most-idle one is actually evaluated by the model this tick, so several
 * companions never message simultaneously. Skipped entirely when signed out
 * — no proactive messages for guest-owned preview companions.
 */
export function useProactiveMessages(userId: string | null | undefined): void {
  useEffect(() => {
    if (!userId) return;

    async function tick() {
      const now = new Date();
      let best: { companion: Companion; hint: string; idleMs: number } | null = null;

      // userId (from the still-localStorage auth session) is no longer what
      // scopes this — companionsDb.listMine() is RLS-scoped to whichever
      // real Supabase session exists, which is none until the Auth pass
      // lands. The `if (!userId) return` guard above still gates the poller
      // on the OLD session existing at all, left as-is per this pass's
      // scope (not touching auth) — once Auth is cut over, `userId` and the
      // real Supabase session should represent the same identity again.
      const mine = await companionsDb.listMine();
      for (const companion of mine) {
        if (isGenerating(companion.id)) continue;
        const conversation = await conversationsDb.getByCompanion(companion.id);
        const recent = conversation ? await messagesDb.recentByConversation(conversation.id, 12) : [];
        const lastMessage = recent[recent.length - 1] ?? null;
        const candidate = evaluateProactiveGate({ companion, messages: recent, now });
        if (!candidate) continue;
        const idleMs = lastMessage ? now.getTime() - new Date(lastMessage.created_at).getTime() : 0;
        if (!best || idleMs > best.idleMs) {
          best = { companion, hint: candidate.hint, idleMs };
        }
      }

      if (best) {
        void scheduleProactiveMessage(best.companion);
      }
    }

    const interval = setInterval(tick, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [userId]);
}
