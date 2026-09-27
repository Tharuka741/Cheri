import type { Companion, Message } from "@/types/database";
import { zonedClock } from "@/lib/chat/context";

// Stage 1 of the two-stage proactive design: a pure, deterministic, zero-AI-cost
// gate. It only narrows down *when it's even worth asking the model*; the
// model (stage 2, see the PROACTIVE_CONTRACT call in lib/chat/service.ts)
// retains the actual final say on whether/what to send, including "none".
// Kept conservative on purpose — see the AI-call-efficiency requirement in
// PROGRESS.md.

const MIN_IDLE_MS = 5 * 60 * 1000; // don't even consider it right after activity
export const RATE_LIMIT_MS = 20 * 60 * 1000; // don't re-ask (stage 2) more than once per companion this often
// Generic "it's been a while" threshold. Was 3 real hours — combined with
// this whole system being foreground-only (it can only fire while the app
// happens to be open, or the moment you reopen a chat after the threshold
// has already passed), that's long enough that ordinary usage gaps almost
// never crossed it outside the morning/night windows, making proactive
// messaging feel like it barely worked. Lowered to something a normal
// "stepped away for a bit" gap actually reaches. RATE_LIMIT_MS above is
// still what bounds AI-call frequency/cost, not this.
//
// Grows with each check-in the user leaves unanswered, so an ignored
// companion keeps trying without texting every hour (PROGRESS.md §44).
// Indexed by the unanswered count, last value repeats; resets to the first
// the moment the user replies. There's deliberately no cap on the count.
const CHECK_IN_IDLE_SCHEDULE_MS = [45, 2 * 60, 4 * 60, 8 * 60].map((min) => min * 60 * 1000);

export function checkInIdleMs(unansweredProactive: number): number {
  return CHECK_IN_IDLE_SCHEDULE_MS[Math.min(unansweredProactive, CHECK_IN_IDLE_SCHEDULE_MS.length - 1)];
}
const MORNING_HOURS = { from: 6, to: 10 }; // broad local-hour window, not a fixed instant
const NIGHT_HOURS = { from: 21, to: 25 }; // 21:00–01:00, expressed as 21-25 for a simple range check

export interface ProactiveCandidate {
  /** A hint for the model, not a command — it can still legitimately decide "none". */
  hint: string;
  /** Why the gate fired. A message sent for a greeting marks that greeting done for today, whatever type the model labels it. */
  reason: "good_morning" | "good_night" | "check_in";
}

/**
 * How many proactive messages the companion has sent since the user last
 * wrote — passed to the model so it knows it's being ignored and changes
 * tack. Deliberately not a cap: the companion keeps trying (PROGRESS.md §44). There's no column marking a message as proactive, so it's inferred
 * from timing: a reply lands seconds after what it answers, while a proactive
 * message only ever comes after at least MIN_IDLE_MS of silence. Multi-part
 * messages (same `group_id`) count once. `messages` is chronological; only
 * the tail after the last user message matters.
 */
export function countUnansweredProactive(messages: Message[]): number {
  let count = 0;
  for (let i = messages.length - 1; i > 0; i--) {
    const m = messages[i];
    if (m.sender === "user") break;
    const prev = messages[i - 1];
    if (m.group_id && prev.group_id === m.group_id) continue; // not the first part of its group
    const gapMs = new Date(m.created_at).getTime() - new Date(prev.created_at).getTime();
    if (gapMs >= MIN_IDLE_MS) count++;
  }
  return count;
}

function inHourRange(hour: number, range: { from: number; to: number }): boolean {
  const normalized = hour < range.from ? hour + 24 : hour;
  return normalized >= range.from && normalized <= range.to;
}

export function evaluateProactiveGate(params: {
  companion: Companion;
  /** Recent messages, chronological — enough to reach back to the user's last message (a dozen is plenty). */
  messages: Message[];
  now: Date;
  /** The user's IANA timezone. The server must pass it; in the browser, omitting it uses the browser's own zone. */
  timeZone?: string;
}): ProactiveCandidate | null {
  const { companion, messages, now, timeZone } = params;
  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;

  if (companion.last_proactive_at) {
    const sinceLastProactive = now.getTime() - new Date(companion.last_proactive_at).getTime();
    if (sinceLastProactive < RATE_LIMIT_MS) return null;
  }

  // Nothing to continue/check in on — the opening-message system (triggered
  // by actually opening the chat) owns the true zero-message case, not this.
  if (!lastMessage) return null;

  const idleMs = now.getTime() - new Date(lastMessage.created_at).getTime();
  if (idleMs < MIN_IDLE_MS) return null;

  const { hour, dateStr } = zonedClock(now, timeZone);

  if (inHourRange(hour, MORNING_HOURS) && companion.last_morning_greeting_date !== dateStr) {
    return { reason: "good_morning", hint: "It's morning for the user, and you haven't said good morning yet today — a good moment to say good morning in a way that makes them want to answer." };
  }
  if (inHourRange(hour, NIGHT_HOURS) && companion.last_night_greeting_date !== dateStr) {
    return { reason: "good_night", hint: "It's late at night for the user, and you haven't said good night yet today — a good moment to say good night in a way that makes them want to answer." };
  }
  if (idleMs >= checkInIdleMs(countUnansweredProactive(messages))) {
    return { reason: "check_in", hint: "It's been a good while since you last heard from the user — a good moment to reach out and get them talking again (pick up something unresolved, or start something new)." };
  }
  return null;
}
