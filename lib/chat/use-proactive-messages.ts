"use client";

import { useEffect } from "react";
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

    function tick() {
      const now = new Date();
      let best: { companionId: string; hint: string; idleMs: number } | null = null;

      for (const companion of companionsDb.listByUser(userId!)) {
        if (isGenerating(companion.id)) continue;
        const conversation = conversationsDb.getByCompanion(companion.id);
        const lastMessage = conversation ? messagesDb.lastByConversation(conversation.id) : null;
        const candidate = evaluateProactiveGate({ companion, lastMessage, now });
        if (!candidate) continue;
        const idleMs = lastMessage ? now.getTime() - new Date(lastMessage.created_at).getTime() : 0;
        if (!best || idleMs > best.idleMs) {
          best = { companionId: companion.id, hint: candidate.hint, idleMs };
        }
      }

      if (best) {
        scheduleProactiveMessage(best.companionId, best.hint);
      }
    }

    const interval = setInterval(tick, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [userId]);
}
