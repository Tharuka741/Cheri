"use client";

import { useEffect, useState } from "react";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { onDataChanged } from "@/lib/db/storage";
import { evaluateProactiveGate } from "@/lib/chat/proactive";
import { buildReadStateContext, isGenerating, isTyping, onGenerationChanged, scheduleProactiveMessage } from "@/lib/chat/service";
import { formatReadStateBlock } from "@/lib/chat/context";
import { listUsageEvents } from "@/lib/chat/telemetry";
import { ageConversation, injectUnreadCompanionMessage, resetProactiveState } from "@/lib/dev/testing-lab";
import type { Companion, Conversation, Message } from "@/types/database";

// Development-only. Exercises the real read-receipt and proactive-messaging
// production code paths (evaluateProactiveGate, scheduleProactiveMessage,
// buildReadStateContext, messagesDb.markRead — all imported, none
// reimplemented) against fixture data set up by lib/dev/testing-lab.ts, so
// both can be verified without waiting on real timing. See PROGRESS.md.
//
// Data-layer migration note: companion/conversation/messages are now
// Supabase-backed (async), so this panel loads them into state via an
// effect keyed on companionId + the same tick counter that already forced
// re-renders on every write — it can no longer read them as plain
// synchronous values directly in the render body the way it did against
// localStorage.
const HOURS_4 = 4 * 60 * 60 * 1000;
const MIN_50 = 50 * 60 * 1000; // just past the 45-minute generic check-in threshold

export function DevTestingLabPanel({ companionId }: { companionId: string }) {
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  const [companion, setCompanion] = useState<Companion | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [allMessages, setAllMessages] = useState<Message[]>([]);

  useEffect(() => onDataChanged(() => setTick((t) => t + 1)), []);
  useEffect(
    () =>
      onGenerationChanged((id) => {
        if (id === companionId) setTick((t) => t + 1);
      }),
    [companionId]
  );

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    let cancelled = false;
    (async () => {
      const c = await companionsDb.getById(companionId);
      if (cancelled) return;
      setCompanion(c);
      const conv = await conversationsDb.getByCompanion(companionId);
      if (cancelled) return;
      setConversation(conv);
      const msgs = conv ? await messagesDb.listByConversation(conv.id) : [];
      if (!cancelled) setAllMessages(msgs);
    })();
    return () => {
      cancelled = true;
    };
  }, [companionId, tick]);

  if (process.env.NODE_ENV !== "development") return null;

  function appendLog(line: string) {
    setLog((l) => [`${new Date().toLocaleTimeString()}  ${line}`, ...l].slice(0, 12));
  }

  const lastMessage = allMessages[allMessages.length - 1] ?? null;
  const lastCompanionMessage = [...allMessages].reverse().find((m) => m.sender === "companion") ?? null;
  const readState = buildReadStateContext(allMessages);
  const readStateBlock = formatReadStateBlock(readState);
  const gate = companion ? evaluateProactiveGate({ companion, lastMessage, now: new Date() }) : null;
  const recentEvents = listUsageEvents()
    .filter((e) => e.companion_id === companionId)
    .slice(-5)
    .reverse();

  if (!companion) return null;

  async function handleInjectUnread() {
    const created = await injectUnreadCompanionMessage(companionId, "[dev test] hey, you still there? \u{1F440}");
    // Snapshot read_at as it was AT CREATION — if this conversation is open
    // and visible right now, the page's own live read-marking effect (see
    // ChatConversationPage) will correctly mark it read within this same
    // tick, so a live re-query a moment later won't show "unread" anymore.
    // That's real behavior working as intended, not a bug — this log line
    // is what preserves the "it really was unread" evidence.
    appendLog(
      created
        ? `Injected companion message ${created.id.slice(0, 8)}… — read_at AT CREATION: ${created.read_at ?? "null (unread)"}.`
        : "Injection failed — no conversation found."
    );
  }

  async function handleMarkRead() {
    if (!conversation) return;
    await messagesDb.markRead(conversation.id);
    appendLog("Called messagesDb.markRead() — the exact function the real page effect calls.");
  }

  async function handleAge50m() {
    await ageConversation(companionId, MIN_50);
    appendLog("Aged every message + companion.updated_at back 50 minutes.");
  }

  async function handleAge4h() {
    await ageConversation(companionId, HOURS_4);
    appendLog("Aged every message + companion.updated_at back 4 hours.");
  }

  async function handleResetRateLimit() {
    await resetProactiveState(companionId);
    appendLog("Cleared last_proactive_at + today's greeting flags.");
  }

  function handleRunProactiveCheck() {
    if (!companion) return;
    const freshLastMessage = allMessages[allMessages.length - 1] ?? null;
    const candidate = evaluateProactiveGate({ companion, lastMessage: freshLastMessage, now: new Date() });
    if (!candidate) {
      appendLog("Gate: NOT eligible — no AI call made (the real production gate deciding this).");
      return;
    }
    appendLog(`Gate (client-side pre-check): eligible — "${candidate.hint.slice(0, 70)}…". Calling scheduleProactiveMessage — the server re-runs this same gate against fresh data before deciding anything.`);

    // A proactive attempt's typing indicator no longer shows at all (see
    // isTyping vs isGenerating), so "did anything happen" needs its own
    // explicit outcome check here rather than relying on what's visible in
    // the conversation. Note: production deliberately never surfaces a
    // proactive attempt's error via onChatError (it's meant to fail
    // silently for real users), so this can't distinguish a NO_MESSAGE
    // decision from a request that failed before completing — both show as
    // "no message, no telemetry" — the message below says so explicitly.
    const messageCountBefore = allMessages.length;
    const telemetryCountBefore = listUsageEvents().filter((e) => e.companion_id === companionId).length;
    const unsubscribe = onGenerationChanged((id) => {
      if (id !== companionId || isGenerating(companionId)) return;
      unsubscribe();
      void (async () => {
        const conversationNow = await conversationsDb.getByCompanion(companionId);
        const messagesNow = conversationNow ? await messagesDb.listByConversation(conversationNow.id) : [];
        const telemetryCountAfter = listUsageEvents().filter((e) => e.companion_id === companionId).length;
        if (messagesNow.length > messageCountBefore) {
          appendLog("RESULT: a message WAS sent and persisted.");
        } else if (telemetryCountAfter > telemetryCountBefore) {
          appendLog("RESULT: NO_MESSAGE — the model was asked and chose not to send anything.");
        } else {
          appendLog("RESULT: no message, no telemetry recorded — likely a request/network failure before the AI call completed (proactive failures are silent by design in production).");
        }
      })();
    });
    void scheduleProactiveMessage(companionId);
  }

  return (
    <div className="fixed bottom-24 right-4 z-50 lg:bottom-4 font-mono text-[11px]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full border border-white/20 bg-black/80 px-3 py-2 text-white shadow-lg"
        >
          🧪 Dev Lab
        </button>
      ) : (
        <div className="max-h-[80vh] w-[380px] overflow-y-auto rounded-xl border border-white/20 bg-black/90 p-4 text-white shadow-2xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-bold">🧪 Dev Testing Lab</span>
            <button type="button" onClick={() => setOpen(false)} className="text-white/60">
              ✕
            </button>
          </div>
          <p className="mb-3 text-white/50">
            Dev-only, real production code paths. companionId: {companionId.slice(0, 8)}…
          </p>

          <section className="mb-4">
            <div className="mb-1 font-bold">Read receipts</div>
            <div className="mb-1">
              Last companion message:{" "}
              {lastCompanionMessage
                ? lastCompanionMessage.read_at
                  ? `read at ${lastCompanionMessage.read_at}`
                  : "UNREAD (read_at: null)"
                : "none"}
            </div>
            <div className="mb-2 flex flex-wrap gap-2">
              <button onClick={handleInjectUnread} className="rounded bg-white/10 px-2 py-1 hover:bg-white/20">
                Inject unread message
              </button>
              <button onClick={handleMarkRead} className="rounded bg-white/10 px-2 py-1 hover:bg-white/20">
                Mark read now
              </button>
            </div>
            <div className="mb-1 text-white/70">buildReadStateContext() output (exact function the AI request uses):</div>
            <pre className="whitespace-pre-wrap rounded bg-white/5 p-2 text-[10px]">
              {JSON.stringify(readState, null, 2)}
            </pre>
            <div className="mb-1 text-white/70">
              formatReadStateBlock() output (the literal text appended to the model&apos;s context — empty is correct when nothing&apos;s notable):
            </div>
            <pre className="whitespace-pre-wrap rounded bg-white/5 p-2 text-[10px]">
              {readStateBlock || "(empty — nothing notable to flag)"}
            </pre>
          </section>

          <section className="mb-4">
            <div className="mb-1 font-bold">Proactive messaging</div>
            <div className="mb-1">last_proactive_at: {companion.last_proactive_at ?? "null"}</div>
            <div className="mb-1">Gate result: {gate ? `CANDIDATE — "${gate.hint}"` : "not eligible"}</div>
            <div className="mb-1">
              isGenerating (internal queue): {String(isGenerating(companionId))} · isTyping (UI-facing): {String(isTyping(companionId))}
            </div>
            <div className="mb-2 flex flex-wrap gap-2">
              <button onClick={handleAge50m} className="rounded bg-white/10 px-2 py-1 hover:bg-white/20">
                Age 50m
              </button>
              <button onClick={handleAge4h} className="rounded bg-white/10 px-2 py-1 hover:bg-white/20">
                Age 4h
              </button>
              <button onClick={handleResetRateLimit} className="rounded bg-white/10 px-2 py-1 hover:bg-white/20">
                Reset rate limit
              </button>
              <button
                onClick={handleRunProactiveCheck}
                className="rounded bg-[#FF2E93]/80 px-2 py-1 font-semibold hover:bg-[#FF2E93]"
              >
                Run proactive check now
              </button>
            </div>
          </section>

          <section className="mb-2">
            <div className="mb-1 font-bold">Recent AI calls (telemetry) for this companion</div>
            {recentEvents.length === 0 ? (
              <div className="text-white/50">none yet</div>
            ) : (
              recentEvents.map((e) => (
                <div key={e.id} className="text-white/70">
                  {new Date(e.timestamp).toLocaleTimeString()} — {e.request_type} ({e.trigger}) — {e.total_tokens ?? "?"}{" "}
                  tokens
                </div>
              ))
            )}
          </section>

          <section>
            <div className="mb-1 font-bold">Log</div>
            {log.length === 0 ? (
              <div className="text-white/50">—</div>
            ) : (
              log.map((l, i) => (
                <div key={i} className="text-white/70">
                  {l}
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
