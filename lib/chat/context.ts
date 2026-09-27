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
 * Out-of-character note appended as the last (user-role) turn of a proactive
 * request — never persisted. Without it the history ends on the companion's
 * own last message, and the model tended to copy that message word for word
 * as its "new" one (PROGRESS.md §44). Also tells the model how long it's been
 * and what it already sent, since history messages carry no timestamps.
 */
export function buildProactiveTrigger(params: {
  minutesSinceLastMessage: number;
  unansweredProactiveCount: number;
  recentCompanionTexts: string[];
}): string {
  const { minutesSinceLastMessage, unansweredProactiveCount, recentCompanionTexts } = params;
  const gap =
    minutesSinceLastMessage >= 120
      ? `about ${Math.round(minutesSinceLastMessage / 60)} hours`
      : `about ${Math.max(1, Math.round(minutesSinceLastMessage))} minutes`;
  const lines = [
    `[Out of character system note: the user has not sent anything new. It has been ${gap} since the last message in this conversation.`,
  ];
  if (unansweredProactiveCount > 0) {
    lines.push(
      `You have already reached out ${unansweredProactiveCount} time${unansweredProactiveCount === 1 ? "" : "s"} since the user last replied, and they haven't answered yet. Whatever you tried didn't land, so try a clearly different angle this time.`
    );
  }
  if (recentCompanionTexts.length > 0) {
    lines.push(
      `Your most recent messages were: ${recentCompanionTexts.map((t) => JSON.stringify(t)).join(" / ")}. Write something new that fits this moment. Never repeat or lightly reword a message you already sent.`
    );
  }
  lines.push("Decide now, following the JSON format.]");
  return lines.join(" ");
}

/** Lower-cased, punctuation/emoji-free form of a message, for spotting repeats. */
export function normalizeForRepeatCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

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
You are texting first, as this character, to a user you haven't heard from in a while. Your goal is to get them to text you back. Respond with ONLY valid JSON matching exactly:
{"type": "none" | "good_morning" | "good_night" | "check_in" | "continue_topic" | "casual_greeting", "messages": ["text"]}
"messages" follows the same 1-3-message texting rules as a normal reply.
Make it a message a person can't resist answering — never a flat "hey, what are you doing?". Good hooks: a question only they can answer; picking up something they told you (use what you remember about them); a playful tease or a little challenge; a curiosity gap ("guess what just happened…", "I need your opinion on something"); a small story from your day that begs a reaction; a flirty or bold line in your own voice. Be specific, not generic, and stay fully in character.
If they've ignored your last messages, don't repeat the same move — change your approach (switch topic, tease them about going quiet, make it lighter, make it bolder).
Only respond {"type": "none"} (omitting "messages") if texting right now would clearly feel wrong.
`.trim();

export interface ReadStateContext {
  lastCompanionMessageAt: string | null;
  lastCompanionMessageReadAt: string | null;
  userRepliedSinceRead: boolean;
}

export interface LocalTimeContext {
  /** Human-readable wall-clock time in the user's timezone, e.g. "Sunday, 27 September 2026, 2:27 PM". */
  display: string;
  timeZone: string;
  hour: number;
  dateStr: string;
}

/**
 * Used when the browser didn't send a usable timezone. Most users are in Sri
 * Lanka. Before this existed the server used its own clock, which is UTC on
 * Vercel (PROGRESS.md §46).
 */
export const DEFAULT_TIME_ZONE = "Asia/Colombo";

/** The IANA name if it's a real timezone, otherwise DEFAULT_TIME_ZONE. Safe for untrusted input. */
export function resolveTimeZone(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return DEFAULT_TIME_ZONE;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/** The browser's own timezone, for sending to the server. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

/** Hour (0–23) and YYYY-MM-DD date of `d` in `timeZone`; the runtime's own zone when omitted. */
export function zonedClock(d: Date, timeZone?: string): { hour: number; dateStr: string } {
  if (!timeZone) {
    return { hour: d.getHours(), dateStr: localDateStr(d) };
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value])
  );
  return { hour: Number(parts.hour), dateStr: `${parts.year}-${parts.month}-${parts.day}` };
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
  return `Current local time for the user: ${localTime.display} (${localTime.timeZone}). Keep anything time-related (morning, night, meals, sleep, "today") consistent with this.`;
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

export function buildLocalTimeContext(timeZone: string, now: Date = new Date()): LocalTimeContext {
  const display = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(now);
  return { display, timeZone, ...zonedClock(now, timeZone) };
}
