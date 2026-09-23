import type { Companion, CompanionMemory, Message } from "@/types/database";
import * as companions from "@/lib/db/companions";
import * as conversations from "@/lib/db/conversations";
import * as messages from "@/lib/db/messages";
import * as profiles from "@/lib/db/profiles";
import { generateId } from "@/lib/db/storage";
import { recordUsageEvent, type UsageTrigger } from "@/lib/chat/telemetry";
import { localDateStr, type LocalTimeContext, type ReadStateContext } from "@/lib/chat/context";

const MEMORY_DIGEST_THRESHOLD_MESSAGES = 14;

const MAX_HISTORY_MESSAGES = 40;

// Out-of-character trigger used only to prompt a companion's opening line —
// never persisted as a real message. Independent of how the companion was
// created (wizard or Featured Companion): it only cares that the conversation
// is empty, so it works identically for either origin with no special-casing.
const OPENING_MESSAGE_TRIGGER =
  "[Out of character system note: this is the very first message of the conversation — the user hasn't said anything yet. Stay fully in character and send the opening message yourself: a short, warm greeting that introduces who you are and invites them to reply.]";

interface ChatApiResponse {
  messages?: string[];
  type?: string;
  memoryUpdate?: CompanionMemory;
  model?: string;
  usage?: { prompt_tokens: number | null; completion_tokens: number | null; total_tokens: number | null };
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
 * Persists a user message immediately and schedules a reply. Fire-and-forget
 * by design — callers derive "is it replying yet" reactively via
 * isGenerating()/onGenerationChanged() rather than awaiting a promise, since
 * a burst of messages can now produce zero, one, or several reply cycles.
 */
export function sendMessage(companionId: string, content: string): void {
  const companion = companions.getById(companionId);
  if (!companion) {
    throw new Error(`Unknown companion: ${companionId}`);
  }
  const conversation = conversations.getOrCreate({ userId: companion.user_id, companionId: companion.id });

  messages.create({ conversationId: conversation.id, sender: "user", content });
  conversations.touch(conversation.id);
  companions.touch(companion.id);

  scheduleGeneration(companion, "user_message");
}

/** Has the companion send the first message of a brand-new, empty conversation. No-ops if it already has messages. */
export function sendOpeningMessage(companionId: string): void {
  const companion = companions.getById(companionId);
  if (!companion) {
    throw new Error(`Unknown companion: ${companionId}`);
  }
  const conversation = conversations.getOrCreate({ userId: companion.user_id, companionId: companion.id });
  if (messages.listByConversation(conversation.id).length > 0) return;

  scheduleGeneration(companion, "opening", { syntheticTrailingMessage: OPENING_MESSAGE_TRIGGER });
}

/**
 * Entry point for the proactive engine (lib/chat/proactive.ts +
 * use-proactive-messages.ts) — those modules decide *when it's worth asking*
 * (stage 1, cheap/local); this just schedules the actual stage-2 AI call
 * through the same generation queue everything else uses, so it can never
 * clash with an in-flight reply for that companion.
 */
export function scheduleProactiveMessage(companionId: string, hint: string): void {
  const companion = companions.getById(companionId);
  if (!companion) return;
  scheduleGeneration(companion, "proactive", { proactiveHint: hint });
}

interface GenerationOpts {
  syntheticTrailingMessage?: string;
  proactiveHint?: string;
}

function scheduleGeneration(companion: Companion, trigger: Trigger, opts?: GenerationOpts): void {
  const state = getRunState(companion.id);
  if (state.generating) {
    state.dirty = true;
    return;
  }
  state.generating = true;
  dispatchGenerationChanged(companion.id);
  void runGenerationLoop(companion, trigger, opts);
}

async function runGenerationLoop(companion: Companion, initialTrigger: Trigger, opts?: GenerationOpts): Promise<void> {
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
      await generateAndPersistReply(companion, trigger, iteration === 0 ? opts : undefined);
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

function toChatMessage(m: Message): { role: "user" | "assistant"; content: string } {
  return { role: m.sender === "user" ? "user" : "assistant", content: m.content };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Rough "time to type this" feel for staggering a multi-part reply's reveal — not a fixed delay. */
function naturalTypingDelayMs(text: string): number {
  return Math.min(2600, Math.max(700, text.length * 22));
}

/** Persists each part of a (possibly multi-message) reply with its own real, staggered timestamp — never a faked one. */
async function persistGroupedReply(conversationId: string, texts: string[]): Promise<void> {
  const groupId = texts.length > 1 ? generateId() : null;
  for (let i = 0; i < texts.length; i++) {
    if (i > 0) await sleep(naturalTypingDelayMs(texts[i]));
    messages.create({ conversationId, sender: "companion", content: texts[i], groupId });
  }
}

/**
 * Cheap, local trigger for the memory digest — no AI call to decide this.
 * True once ~14 messages have accumulated since the last digest (or since
 * the start of the conversation, if none has run yet). When true, the next
 * normal reply's request piggybacks a memoryUpdate ask onto itself instead
 * of firing a separate round-trip (see REPLY_CONTRACT_WITH_MEMORY).
 */
function shouldDigestMemory(companion: Companion, priorMessages: Message[]): boolean {
  if (priorMessages.length === 0) return false;
  const cursor = companion.memory_digested_through;
  if (!cursor) return priorMessages.length >= MEMORY_DIGEST_THRESHOLD_MESSAGES;
  const cursorIndex = priorMessages.findIndex((m) => m.id === cursor);
  const countSinceCursor = cursorIndex === -1 ? priorMessages.length : priorMessages.length - cursorIndex - 1;
  return countSinceCursor >= MEMORY_DIGEST_THRESHOLD_MESSAGES;
}

/**
 * Plain arithmetic, no AI call — read-state context for the model to
 * optionally acknowledge (see formatReadStateBlock). Exported (not just used
 * internally) so the dev-only testing lab (lib/dev/testing-lab.ts) can show
 * exactly what a real request would compute, without reimplementing the
 * logic — see PROGRESS.md's read-receipts verification notes.
 */
export function buildReadStateContext(priorMessages: Message[]): ReadStateContext | undefined {
  let lastCompanionMessage: Message | null = null;
  for (let i = priorMessages.length - 1; i >= 0; i--) {
    if (priorMessages[i].sender === "companion") {
      lastCompanionMessage = priorMessages[i];
      break;
    }
  }
  if (!lastCompanionMessage) return undefined;
  const userRepliedSinceRead = priorMessages.some(
    (m) => m.sender === "user" && m.created_at > lastCompanionMessage!.created_at
  );
  return {
    lastCompanionMessageAt: lastCompanionMessage.created_at,
    lastCompanionMessageReadAt: lastCompanionMessage.read_at,
    userRepliedSinceRead,
  };
}

function buildLocalTimeContext(): LocalTimeContext {
  const now = new Date();
  return { iso: now.toISOString(), hour: now.getHours(), dateStr: localDateStr(now) };
}

async function generateAndPersistReply(companion: Companion, trigger: Trigger, opts?: GenerationOpts): Promise<void> {
  const conversation = conversations.getOrCreate({ userId: companion.user_id, companionId: companion.id });
  const owner = profiles.getById(companion.user_id);
  const locale = owner?.preferred_language ?? "en";

  // Re-read fresh, persisted state right before building the request — this
  // (not a debounce) is what guarantees the model always sees every message
  // that arrived before generation actually starts.
  const priorMessages = messages.listByConversation(conversation.id).slice(-MAX_HISTORY_MESSAGES);
  const history = priorMessages.map(toChatMessage);
  if (opts?.syntheticTrailingMessage) {
    history.push({ role: "user", content: opts.syntheticTrailingMessage });
  }
  if (history.length === 0) return;

  const kind: "reply" | "proactive" = trigger === "proactive" ? "proactive" : "reply";
  const digestDue = kind === "reply" && shouldDigestMemory(companion, priorMessages);
  const readState = kind === "reply" ? buildReadStateContext(priorMessages) : undefined;
  const localTime = kind === "proactive" ? buildLocalTimeContext() : undefined;

  if (kind === "proactive") {
    // Counts against the rate limit the moment we ask, regardless of the
    // outcome (including "none" or a network failure) — otherwise a
    // companion that just said "none" would get re-asked on every 60s poll
    // tick, defeating the point of the rate limit.
    companions.touchProactive(companion.id);
  }

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: companion.name,
      personality: companion.personality,
      backstory: companion.backstory,
      locale,
      history,
      kind,
      memory: companion.memory,
      memoryDigestDue: digestDue,
      readState,
      localTime,
      proactiveHint: opts?.proactiveHint,
    }),
  });

  const data: ChatApiResponse = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Couldn't reach the AI model. Please try again.");
  }

  recordUsageEvent({
    request_type: kind === "proactive" ? "proactive" : trigger === "opening" ? "opening" : "reply",
    trigger: trigger as UsageTrigger,
    model: data.model ?? "unknown",
    companion_id: companion.id,
    conversation_id: conversation.id,
    input_tokens: data.usage?.prompt_tokens ?? null,
    output_tokens: data.usage?.completion_tokens ?? null,
    total_tokens: data.usage?.total_tokens ?? null,
  });

  if (kind === "proactive" && (!data.type || data.type === "none")) {
    return;
  }

  const texts = data.messages ?? [];
  if (texts.length === 0) {
    if (kind === "reply") throw new Error("Couldn't reach the AI model. Please try again.");
    return;
  }

  await persistGroupedReply(conversation.id, texts);
  conversations.touch(conversation.id);
  // A companion's own message (a reply, an opening line, or a proactive
  // check-in) is real activity too — without this, the chat list's sort
  // (companionsDb.listByUser, by companion.updated_at) only ever reflected
  // when the *user* last sent something, so a companion that messaged first
  // could show the newest preview text while still sorting far down the
  // list. See PROGRESS.md §17 for how this surfaced.
  companions.touch(companion.id);

  if (data.memoryUpdate) {
    const cursor = priorMessages[priorMessages.length - 1]?.id;
    if (cursor) companions.updateMemory(companion.id, data.memoryUpdate, cursor);
  }

  // Only actually sending a morning/night greeting marks that day as done —
  // asking (even if the model said "none") shouldn't block a real greeting
  // later that same day, only the 20-minute rate limit above does that.
  if (kind === "proactive" && (data.type === "good_morning" || data.type === "good_night")) {
    companions.recordGreeting(companion.id, data.type === "good_morning" ? "morning" : "night", localDateStr(new Date()));
  }
}
