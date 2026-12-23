import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import { dispatchDataChanged } from "@/lib/db/storage";
import type { Message } from "@/types/database";

// Development-only test fixtures for verifying read receipts and proactive
// messaging without waiting on real-world timing. This module does NOT
// reimplement or shortcut any production decision logic (the gate, the
// concurrency queue, the AI call, message parsing) — it only manipulates
// *input data* (timestamps, rate-limit fields) using either the same public
// db functions production code already uses, or (for the one thing no
// production code path ever legitimately needs — rewriting a message's own
// timestamp after creation) a direct Supabase update, same principle the
// original localStorage version used (its own raw `readTable`/`writeTable`
// primitives) now expressed against Postgres instead. See
// components/dev/testing-lab-panel.tsx for the UI this backs, and
// PROGRESS.md for what was verified with it.
//
// Every export throws outside development, so this can't silently run in
// production even if something imported it by mistake.

function assertDev(): void {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("lib/dev/testing-lab is development-only.");
  }
}

async function callLab(body: Record<string, unknown>): Promise<{ message?: Message }> {
  const res = await fetch("/api/dev/lab", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Dev Lab request failed (${res.status})`);
  return data;
}

/**
 * Shifts every message in a conversation (created_at, and read_at if set)
 * back by `ms`, and the companion's own `updated_at` with it — simulates
 * real elapsed time for the proactive gate and chat-list ordering without
 * actually waiting. Browsers can't rewrite message timestamps (Coins
 * lock-down, PROGRESS.md §53), so the message part runs in the dev-only
 * /api/dev/lab route; the companion row is still updated as the user.
 */
export async function ageConversation(companionId: string, ms: number): Promise<void> {
  assertDev();
  await callLab({ action: "age", companionId, ms });

  const companion = await companionsDb.getById(companionId);
  if (companion) {
    await companionsDb.update(companionId, {
      updated_at: new Date(new Date(companion.updated_at).getTime() - ms).toISOString(),
    });
  }
  dispatchDataChanged({ companionId });
}

/**
 * Clears the proactive rate limit and today's greeting flags, via the same
 * companionsDb.update() production code already calls through touch() etc.
 * — lets the gate be re-evaluated immediately instead of waiting out the
 * real 20-minute rate limit.
 */
export async function resetProactiveState(companionId: string): Promise<void> {
  assertDev();
  await companionsDb.update(companionId, {
    last_proactive_at: null,
    last_morning_greeting_date: null,
    last_night_greeting_date: null,
  });
}

/**
 * Saves a real companion message with read_at left null — for exercising
 * the read-receipt marking/context-building path without spending a real
 * AI call. Browsers can't save companion messages (PROGRESS.md §53), so this
 * goes through the dev-only /api/dev/lab route. If the conversation is open
 * and visible, the page marks it read straight away, which is real
 * behaviour.
 */
export async function injectUnreadCompanionMessage(companionId: string, content: string): Promise<Message | null> {
  assertDev();
  const conversation = await conversationsDb.getByCompanion(companionId);
  if (!conversation) return null;
  const { message } = await callLab({ action: "inject", companionId, content });
  dispatchDataChanged({ companionId, conversationId: conversation.id });
  return message ?? null;
}
