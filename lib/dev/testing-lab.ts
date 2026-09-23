import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { readTable, writeTable } from "@/lib/db/storage";
import type { Message } from "@/types/database";

// Development-only test fixtures for verifying read receipts and proactive
// messaging without waiting on real-world timing. This module does NOT
// reimplement or shortcut any production decision logic (the gate, the
// concurrency queue, the AI call, message parsing) — it only manipulates
// *input data* (timestamps, rate-limit fields) using either the same public
// db functions production code already uses, or (for the one thing no
// production code path ever legitimately needs — rewriting a message's own
// timestamp after creation) the same low-level storage primitives those
// modules are themselves built on. See components/dev/testing-lab-panel.tsx
// for the UI this backs, and PROGRESS.md for what was verified with it.
//
// Every export throws outside development, so this can't silently run in
// production even if something imported it by mistake.

function assertDev(): void {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("lib/dev/testing-lab is development-only.");
  }
}

/**
 * Shifts every message in a conversation (created_at, and read_at if set)
 * back by `ms`, and the companion's own `updated_at` with it — simulates
 * real elapsed time for the proactive gate and chat-list ordering without
 * actually waiting. Uses the same storage primitives lib/db/messages.ts is
 * built on, since no production code ever needs to rewrite a message's
 * timestamp after the fact (correctly — there's no exported function for
 * it), and companionsDb.update() for the companion, which real code already
 * uses for read/write.
 */
export function ageConversation(companionId: string, ms: number): void {
  assertDev();
  const conversation = conversationsDb.getByCompanion(companionId);
  if (!conversation) return;

  const all = readTable<Message>("messages");
  const shifted = all.map((m) =>
    m.conversation_id === conversation.id
      ? {
          ...m,
          created_at: new Date(new Date(m.created_at).getTime() - ms).toISOString(),
          read_at: m.read_at ? new Date(new Date(m.read_at).getTime() - ms).toISOString() : null,
        }
      : m
  );
  writeTable("messages", shifted);

  const companion = companionsDb.getById(companionId);
  if (companion) {
    companionsDb.update(companionId, {
      updated_at: new Date(new Date(companion.updated_at).getTime() - ms).toISOString(),
    });
  }
}

/**
 * Clears the proactive rate limit and today's greeting flags, via the same
 * companionsDb.update() production code already calls through touch() etc.
 * — lets the gate be re-evaluated immediately instead of waiting out the
 * real 20-minute rate limit.
 */
export function resetProactiveState(companionId: string): void {
  assertDev();
  companionsDb.update(companionId, {
    last_proactive_at: null,
    last_morning_greeting_date: null,
    last_night_greeting_date: null,
  });
}

/**
 * Persists a real companion message with read_at left null (the same shape
 * messagesDb.create() always produces) — for exercising the read-receipt
 * marking/context-building path without spending a real AI call just to get
 * an unread message to test against. Returns the created message so a
 * caller can see its true read_at at creation time — if the conversation is
 * currently open and visible, the page's own live read-marking effect will
 * correctly mark it read within the same tick, which is real behavior, not
 * a bug, but does mean a live re-query a moment later won't show "unread"
 * anymore.
 */
export function injectUnreadCompanionMessage(companionId: string, content: string): Message | null {
  assertDev();
  const conversation = conversationsDb.getByCompanion(companionId);
  if (!conversation) return null;
  return messagesDb.create({ conversationId: conversation.id, sender: "companion", content });
}
