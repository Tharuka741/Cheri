import type { Companion } from "@/types/database";
import * as companions from "@/lib/db/companions";
import * as conversations from "@/lib/db/conversations";
import * as messages from "@/lib/db/messages";
import { dispatchDataChanged } from "@/lib/db/storage";
import { recordUsageEvent, type UsageTrigger } from "@/lib/chat/telemetry";
import type { GenerationKind } from "@/lib/chat/generate";
export { buildReadStateContext } from "@/lib/chat/context";

/**
 * Client-side orchestration for chat generation. As of the /api/chat
 * server-authoritative rewrite, this module no longer gathers context
 * (history/memory/system prompt) or calls OpenRouter itself — it never did
 * anything with OpenRouter directly even before, but it used to build the
 * ENTIRE request body from client-read data and trust the server to just
 * relay it to the model. Now the browser only ever tells the server
 * `{companionId, kind}`; every other decision (what history, what memory,
 * whether a proactive check-in is actually warranted right now) is made
 * server-side, from Supabase, in lib/chat/generate.ts. What stays here is
 * purely client-side orchestration that has no security relevance either
 * way: the single-flight-per-conversation concurrency queue, the UI-facing
 * typing indicator, and recording already-metadata-only telemetry from the
 * server's response.
 */

interface ChatApiResponse {
  ok?: boolean;
  skipped?: boolean;
  type?: string;
  model?: string;
  usage?: { prompt_tokens: number | null; completion_tokens: number | null; total_tokens: number | null };
  conversationId?: string;
  error?: string;
}

type Trigger = "user_message" | "queued_user_messages" | "opening" | "proactive";

interface RunState {
  generating: boolean;
  dirty: boolean;
  // Whether this in-flight generation should visibly show as "typing" in
  // the UI. Deliberately NOT the same as `generating`: a proactive
  // evaluation is a silent background check that may end in nothing, and
  // showing a typing indicator that then vanishes with no message — for a
  // reply the user never asked for — reads as broken, not natural (a real
  // texting app doesn't show "typing…" for a message you weren't already
  // expecting). Reply/opening triggers still show typing normally; a
  // proactive attempt only starts showing it if it escalates into
  // responding to a real user message that arrived mid-flight (see
  // runGenerationLoop, where this is re-evaluated every loop iteration).
  uiTyping: boolean;
}

// Per-companion (1:1 with its conversation, same convention lib/db/conversations.ts
// already uses) in-memory run state — not persisted, scoped to this tab's session.
// Guarantees at most one in-flight generation per companion: a new user message
// arriving mid-generation sets `dirty` instead of firing a second concurrent
// request, and the loop below re-generates once (with the now-current history)
// after the in-flight one finishes — never because a reply itself finished.
const runStates = new Map<string, RunState>();

function getRunState(companionId: string): RunState {
  let state = runStates.get(companionId);
  if (!state) {
    state = { generating: false, dirty: false, uiTyping: false };
    runStates.set(companionId, state);
  }
  return state;
}

/** Is anything at all in flight for this companion — used by the queue itself and the proactive poller (which must not schedule a second attempt on top of any in-flight one, proactive or not). Not what the UI should show as "typing" — see isTyping(). */
export function isGenerating(companionId: string): boolean {
  return runStates.get(companionId)?.generating ?? false;
}

/** Whether the UI should show a typing indicator for this companion right now — false for a silent proactive evaluation unless it escalates into a real reply. This is what chat-list.tsx and the conversation page should read. */
export function isTyping(companionId: string): boolean {
  return runStates.get(companionId)?.uiTyping ?? false;
}

const GENERATION_EVENT = "cheri:generation-changed";
const ERROR_EVENT = "cheri:chat-error";

function dispatchGenerationChanged(companionId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(GENERATION_EVENT, { detail: { companionId } }));
}

/** Fires whenever a companion's generating state flips — decoupled from onDataChanged so the typing indicator updates the instant a generation starts, not only when a message is persisted. */
export function onGenerationChanged(callback: (companionId: string) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => callback((e as CustomEvent<{ companionId: string }>).detail.companionId);
  window.addEventListener(GENERATION_EVENT, handler);
  return () => window.removeEventListener(GENERATION_EVENT, handler);
}

function dispatchChatError(companionId: string, message: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(ERROR_EVENT, { detail: { companionId, message } }));
}

/** Fires on a failed reply (not on a silent opening/proactive failure) so the chat page can show its dismissible error banner. */
export function onChatError(callback: (detail: { companionId: string; message: string }) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => callback((e as CustomEvent<{ companionId: string; message: string }>).detail);
  window.addEventListener(ERROR_EVENT, handler);
  return () => window.removeEventListener(ERROR_EVENT, handler);
}

/**
 * Persists a user message immediately (a direct, RLS-protected Supabase
 * write — safe to keep doing client-side, since RLS's chained WITH CHECK
 * already guarantees a caller can only ever write into a conversation they
 * own, regardless of what the client sends; routing this specific write
 * through /api/chat too would add no security benefit, only the latency of
 * waiting for the AI call before the user's own bubble even appears —
 * exactly the bug PROGRESS.md §1 documents fixing once already) and
 * schedules a reply. Fire-and-forget by design — callers derive "is it
 * replying yet" reactively via isGenerating()/onGenerationChanged() rather
 * than awaiting a promise, since a burst of messages can now produce zero,
 * one, or several reply cycles.
 */
export async function sendMessage(companionId: string, content: string): Promise<void> {
  const companion = await companions.getById(companionId);
  if (!companion) {
    throw new Error(`Unknown companion: ${companionId}`);
  }
  const conversation = await conversations.getOrCreate({ companionId: companion.id });

  await messages.create({ conversationId: conversation.id, sender: "user", content });
  await conversations.touch(conversation.id);
  await companions.touch(companion.id);

  scheduleGeneration(companion, "user_message");
}

/** Has the companion send the first message of a brand-new, empty conversation. No-ops if it already has messages (checked here for a fast client-side skip, and re-verified authoritatively server-side regardless). */
export async function sendOpeningMessage(companionId: string): Promise<void> {
  const companion = await companions.getById(companionId);
  if (!companion) {
    throw new Error(`Unknown companion: ${companionId}`);
  }
  const conversation = await conversations.getOrCreate({ companionId: companion.id });
  const existing = await messages.listByConversation(conversation.id);
  if (existing.length > 0) return;

  scheduleGeneration(companion, "opening");
}

/**
 * Entry point for the proactive engine (lib/chat/proactive.ts +
 * use-proactive-messages.ts) — those modules run a cheap, client-side,
 * zero-AI-cost pre-check purely to decide whether it's worth asking the
 * server at all (avoids hammering /api/chat every poll tick for companions
 * that obviously aren't eligible yet). The server independently re-runs the
 * exact same gate against fresh data before ever calling OpenRouter — the
 * client's hint is never passed through or trusted for the actual request.
 */
export async function scheduleProactiveMessage(companionId: string): Promise<void> {
  const companion = await companions.getById(companionId);
  if (!companion) return;
  scheduleGeneration(companion, "proactive");
}

function scheduleGeneration(companion: Companion, trigger: Trigger): void {
  const state = getRunState(companion.id);
  if (state.generating) {
    state.dirty = true;
    return;
  }
  state.generating = true;
  dispatchGenerationChanged(companion.id);
  void runGenerationLoop(companion, trigger);
}

async function runGenerationLoop(companion: Companion, initialTrigger: Trigger): Promise<void> {
  const companionId = companion.id;
  const state = getRunState(companionId);
  let trigger = initialTrigger;
  let iteration = 0;
  try {
    do {
      state.dirty = false;
      // Re-evaluated every iteration, not just once: a proactive attempt
      // (uiTyping stays false) can still escalate into a visible reply if a
      // real user message arrives mid-flight, which reschedules this loop
      // with trigger "queued_user_messages" — that follow-up should show
      // typing normally.
      const shouldShowTyping = trigger !== "proactive";
      if (state.uiTyping !== shouldShowTyping) {
        state.uiTyping = shouldShowTyping;
        dispatchGenerationChanged(companionId);
      }
      await requestGeneration(companionId, trigger);
      iteration++;
      trigger = "queued_user_messages";
    } while (state.dirty);
  } catch (err) {
    // Opening/proactive messages fail silently on their first attempt (nothing
    // the user did failed) — but a failure after that point means the user is
    // actively mid-conversation, so it should surface like a normal reply error.
    const silent = iteration === 0 && (initialTrigger === "opening" || initialTrigger === "proactive");
    if (!silent) {
      dispatchChatError(companionId, err instanceof Error ? err.message : "Couldn't reach the AI model. Please try again.");
    }
  } finally {
    state.generating = false;
    state.uiTyping = false;
    dispatchGenerationChanged(companionId);
  }
}

function triggerToKind(trigger: Trigger): GenerationKind {
  if (trigger === "opening") return "opening";
  if (trigger === "proactive") return "proactive";
  return "reply";
}

/**
 * Thin wrapper around POST /api/chat — the server does everything else
 * (resolve companion/conversation, load history/memory, build the system
 * prompt, call OpenRouter, persist the result). Deliberately does NOT send
 * content, history, or memory — see this file's module docs and
 * lib/chat/generate.ts.
 */
async function requestGeneration(companionId: string, trigger: Trigger): Promise<void> {
  const kind = triggerToKind(trigger);

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ companionId, kind }),
  });

  const data: ChatApiResponse = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Couldn't reach the AI model. Please try again.");
  }

  if (data.model) {
    recordUsageEvent({
      request_type: kind === "proactive" ? "proactive" : trigger === "opening" ? "opening" : "reply",
      trigger: trigger as UsageTrigger,
      model: data.model,
      companion_id: companionId,
      conversation_id: data.conversationId ?? "",
      input_tokens: data.usage?.prompt_tokens ?? null,
      output_tokens: data.usage?.completion_tokens ?? null,
      total_tokens: data.usage?.total_tokens ?? null,
    });
  }

  // Messages were actually persisted unless the server explicitly reported
  // a no-op (an opening message that was already sent by another
  // request, or a proactive check that decided against messaging) — a
  // successful "reply" response is always one or the other and always
  // implies persistence, so this correctly covers every kind.
  const messagesPersisted = !data.skipped && data.type !== "none";
  if (messagesPersisted) {
    dispatchDataChanged();
  }
}
