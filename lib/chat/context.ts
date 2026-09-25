import type { Companion, CompanionMemory, Message } from "@/types/database";

// Pure prompt-assembly + generation-policy helpers shared by
// lib/chat/generate.ts (server, the sole caller for anything that used to be
// client-supplied) and lib/chat/service.ts (client, now only for the dev
// testing lab's read-only diagnostic display — see buildReadStateContext
// below). Nothing here touches localStorage/fs/Supabase — pure functions
// only, safe to import from either side.

/**
 * How many of the most recent messages are sent to the model as
 * conversation history. Enforced server-side in lib/chat/generate.ts —
 * never client-configurable.
 */
export const MAX_HISTORY_MESSAGES = 40;

/** Roughly every N messages, the next reply also asks for a memory digest — see shouldDigestMemory. */
export const MEMORY_DIGEST_THRESHOLD_MESSAGES = 14;

// Out-of-character trigger used only to prompt a companion's opening line —
// never persisted as a real message, never client-supplied. Independent of
// how the companion was created (wizard or Featured Companion): the server
// only cares that the conversation is empty, so it works identically for
// either origin with no special-casing.
export const OPENING_MESSAGE_TRIGGER =
  "[Out of character system note: this is the very first message of the conversation — the user hasn't said anything yet. Stay fully in character and send the opening message yourself: a short, warm greeting that introduces who you are and invites them to reply.]";

/**
 * The structured-output contract, validated against the real model in a
 * spike (see PROGRESS.md) — this exact wording is what got the model to
 * default to a single message instead of always splitting.
 */
export const REPLY_CONTRACT = `
You are replying inside a texting app. Respond with ONLY valid JSON, no prose outside the JSON, matching exactly this shape:
{"messages": ["first text", "optional second text", "optional third text"]}
Rules:
- "messages" is an array of 1 to 3 short strings, each a separate text message a person might send in a row.
- DEFAULT to exactly 1 message. This should be your answer most of the time — a single text covers a greeting, a simple reply, a question, most reactions.
- Only use 2 messages when your reply naturally has two distinct beats a real person would send as separate texts a moment apart (a short reaction, THEN a follow-up thought) — not just because the reply is long enough to split.
- Only use 3 messages for a genuinely big, multi-beat emotional moment. This should be rare.
- Never include anything outside the JSON object. No markdown, no code fences, no explanation.
`.trim();

export const REPLY_CONTRACT_WITH_MEMORY = `
${REPLY_CONTRACT}
Additionally, this turn you must ALSO include a "memoryUpdate" field: a compact JSON object summarizing durable things worth remembering about the user from this conversation, with this shape (each array max 8 short items, omit categories with nothing to add):
{"facts": [], "preferences": [], "interests": [], "importantDetails": [], "relationshipContext": [], "runningJokes": [], "openThreads": []}
Only include information that would still matter weeks from now — preferences, recurring interests, important personal details, ongoing situations, running jokes, things they explicitly said they like/dislike, unresolved topics worth bringing up later ("openThreads"). Do not include one-off or momentary statements (e.g. "hungry right now"). This should replace/update what you already remember, not just append to it — drop anything now outdated.
Full JSON shape: {"messages": [...], "memoryUpdate": {...}}
`.trim();

export const PROACTIVE_CONTRACT = `
You are deciding, as this character, whether to proactively message a user you haven't heard from in a while. Respond with ONLY valid JSON matching exactly:
{"type": "none" | "good_morning" | "good_night" | "check_in" | "continue_topic" | "casual_greeting", "messages": ["text"]}
"messages" follows the same 1-3-message texting rules as a normal reply, and should be omitted when type is "none".
If you decide NOT to reach out right now, respond with exactly {"type": "none"} and omit "messages".
Only reach out if it feels genuinely natural for this relationship and this moment — it is fine, and often correct, to choose "none". Do not manufacture a reason to speak.
`.trim();

export interface ReadStateContext {
  lastCompanionMessageAt: string | null;
  lastCompanionMessageReadAt: string | null;
  userRepliedSinceRead: boolean;
}

export interface LocalTimeContext {
  iso: string;
  hour: number;
  dateStr: string;
}

function memorySection(label: string, items: string[] | undefined): string | null {
  if (!items || items.length === 0) return null;
  return `${label}: ${items.join("; ")}`;
}

/** Renders structured memory as a compact prose block — "" when there's nothing worth including. */
export function formatMemoryBlock(memory: CompanionMemory | null | undefined): string {
  if (!memory) return "";
  const lines = [
    memorySection("Facts", memory.facts),
    memorySection("Preferences", memory.preferences),
    memorySection("Interests", memory.interests),
    memorySection("Important details", memory.importantDetails),
    memorySection("Relationship context", memory.relationshipContext),
    memorySection("Running jokes", memory.runningJokes),
    memorySection("Open threads worth naturally bringing up again", memory.openThreads),
  ].filter((l): l is string => l !== null);
  if (lines.length === 0) return "";
  return `What you remember about this user from past conversations (weave it in naturally when relevant — don't recite it like a list, and don't force it into every reply):\n${lines.join("\n")}`;
}

/** "" when there's nothing notable to flag (unread status is only interesting when the user hasn't replied since). */
export function formatReadStateBlock(readState: ReadStateContext | null | undefined): string {
  if (!readState?.lastCompanionMessageAt || readState.userRepliedSinceRead) return "";
  if (!readState.lastCompanionMessageReadAt) {
    return "Delivery status: your last message hasn't been read yet.";
  }
  const minutesAgo = Math.max(
    0,
    Math.round((Date.now() - new Date(readState.lastCompanionMessageReadAt).getTime()) / 60000)
  );
  return `Delivery status: your last message was read ${minutesAgo} minute(s) ago and the user hasn't replied since. You may acknowledge being left on read if it genuinely fits your personality and the moment — but it's just as natural to continue without mentioning it. Don't do this every time.`;
}

export function formatTimeBlock(localTime: LocalTimeContext | null | undefined): string {
  if (!localTime) return "";
  return `Current local time for the user: ${localTime.iso}.`;
}

/** Local (not UTC) calendar date as YYYY-MM-DD — used to dedupe "already said good morning today" across the app. */
export function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Cheap, local trigger for the memory digest — no AI call to decide this.
 * True once ~14 messages have accumulated since the last digest (or since
 * the start of the conversation, if none has run yet). When true, the
 * request's reply contract asks for a memoryUpdate alongside the normal
 * reply instead of firing a separate round-trip.
 */
export function shouldDigestMemory(companion: Companion, priorMessages: Message[]): boolean {
  if (priorMessages.length === 0) return false;
  const cursor = companion.memory_digested_through;
  if (!cursor) return priorMessages.length >= MEMORY_DIGEST_THRESHOLD_MESSAGES;
  const cursorIndex = priorMessages.findIndex((m) => m.id === cursor);
  const countSinceCursor = cursorIndex === -1 ? priorMessages.length : priorMessages.length - cursorIndex - 1;
  return countSinceCursor >= MEMORY_DIGEST_THRESHOLD_MESSAGES;
}

/**
 * Plain arithmetic, no AI call — read-state context for the model to
 * optionally acknowledge (see formatReadStateBlock). The server (
 * lib/chat/generate.ts) is the only caller whose output actually reaches a
 * request; the client-side dev testing lab panel also calls this purely to
 * display what the server would compute, for diagnostic parity — it has no
 * effect on any real request from there.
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

export function buildLocalTimeContext(): LocalTimeContext {
  const now = new Date();
  return { iso: now.toISOString(), hour: now.getHours(), dateStr: localDateStr(now) };
}
