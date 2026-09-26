import type { CompanionMemory } from "@/types/database";

// Server- and client-safe: parses the JSON contract the model is instructed
// to follow (see the contract text built in app/api/chat/route.ts), with
// tiered fallbacks so a malformed/truncated response degrades to a plain
// message instead of breaking the chat. Verified against real
// google/gemma-4-31b-it output — see the structured-output spike notes in
// PROGRESS.md: truncated responses do happen occasionally and must not throw.

export interface ReplyContract {
  messages: string[];
  memoryUpdate?: CompanionMemory;
}

export type ProactiveType =
  | "none"
  | "good_morning"
  | "good_night"
  | "check_in"
  | "continue_topic"
  | "casual_greeting";

export interface ProactiveContract {
  type: ProactiveType;
  messages?: string[];
}

const MAX_MESSAGES = 3;

// A real LLM failure mode, not a hypothetical: the model occasionally
// degenerates into a repetition loop, which then gets cut off mid-loop by
// max_tokens — the tiered fallbacks above exist to recover *some* usable
// text from a truncated/malformed response, but they have no way to know
// the recovered text is itself garbage. Without this check, that raw
// repeated-word text was being persisted and shown to the user verbatim as
// a real message (e.g. the same short word repeated hundreds of times).
// Deliberately narrow — only the exact same word repeated many times
// *consecutively* trips this, never legitimate stylistic repetition
// ("no no no", "please please please") or a message that merely mentions
// a repeated theme.
const MAX_CONSECUTIVE_REPEATED_WORDS = 6;

function isPathologicalRepetition(text: string): boolean {
  const words = text.trim().split(/\s+/);
  let run = 1;
  for (let i = 1; i < words.length; i++) {
    if (words[i].toLowerCase() === words[i - 1].toLowerCase()) {
      run++;
      if (run >= MAX_CONSECUTIVE_REPEATED_WORDS) return true;
    } else {
      run = 1;
    }
  }
  return false;
}

function extractJsonCandidate(raw: string): string {
  const text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  return text;
}

function tryParse(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Best-effort text recovery from JSON that failed to parse (e.g. truncated mid-string). */
function salvagePlainText(raw: string): string {
  const stringMatch = raw.match(/"messages"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)/);
  if (stringMatch) {
    return stringMatch[1].replace(/\\"/g, '"').replace(/\\n/g, "\n").trim();
  }
  // Nothing recognizable — return the raw text stripped of obvious JSON
  // scaffolding rather than showing the user a broken object literal.
  return raw.replace(/^[{[]+/, "").replace(/["'{}[\]]+$/, "").trim();
}

function sanitizeMessages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((m): m is string => typeof m === "string")
    .map((m) => m.trim())
    .filter((m) => m.length > 0 && !isPathologicalRepetition(m))
    .slice(0, MAX_MESSAGES);
}

function sanitizeMemory(value: unknown): CompanionMemory | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const v = value as Record<string, unknown>;
  const arr = (key: string): string[] =>
    Array.isArray(v[key])
      ? (v[key] as unknown[])
          .filter((x): x is string => typeof x === "string")
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];
  return {
    facts: arr("facts"),
    preferences: arr("preferences"),
    interests: arr("interests"),
    importantDetails: arr("importantDetails"),
    relationshipContext: arr("relationshipContext"),
    runningJokes: arr("runningJokes"),
    openThreads: arr("openThreads"),
    updated_at: new Date().toISOString(),
  };
}

/**
 * Parses a reply-contract response ({"messages": [...], "memoryUpdate"?}).
 * Never returns zero messages — throws instead, matching the existing
 * "empty reply" failure behavior callers already handle.
 */
export function parseReplyJson(raw: string): ReplyContract {
  const candidate = extractJsonCandidate(raw);
  const parsed = tryParse(candidate);
  let messages = sanitizeMessages((parsed as { messages?: unknown } | null)?.messages);
  let memoryUpdate = sanitizeMemory((parsed as { memoryUpdate?: unknown } | null)?.memoryUpdate);

  if (messages.length === 0) {
    const salvaged = salvagePlainText(raw);
    messages = salvaged && !isPathologicalRepetition(salvaged) ? [salvaged] : [];
    memoryUpdate = undefined;
  }

  if (messages.length === 0) {
    throw new Error("Model returned an empty response.");
  }

  return { messages, memoryUpdate };
}

/** Parses a proactive-decision response; falls back to "none" (say nothing) on any failure. */
export function parseProactiveJson(raw: string): ProactiveContract {
  const candidate = extractJsonCandidate(raw);
  const parsed = tryParse(candidate) as { type?: unknown; messages?: unknown } | null;
  const type = parsed?.type;
  const validTypes: ProactiveType[] = [
    "none",
    "good_morning",
    "good_night",
    "check_in",
    "continue_topic",
    "casual_greeting",
  ];
  if (typeof type !== "string" || !validTypes.includes(type as ProactiveType)) {
    return { type: "none" };
  }
  if (type === "none") return { type: "none" };

  const messages = sanitizeMessages(parsed?.messages);
  if (messages.length === 0) return { type: "none" };
  return { type: type as ProactiveType, messages };
}
