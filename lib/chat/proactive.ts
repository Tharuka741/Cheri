import type { Companion, Message } from "@/types/database";
import { localDateStr } from "@/lib/chat/context";

// Stage 1 of the two-stage proactive design: a pure, deterministic, zero-AI-cost
// gate. It only narrows down *when it's even worth asking the model*; the
// model (stage 2, see the PROACTIVE_CONTRACT call in lib/chat/service.ts)
// retains the actual final say on whether/what to send, including "none".
// Kept conservative on purpose — see the AI-call-efficiency requirement in
// PROGRESS.md.

const MIN_IDLE_MS = 5 * 60 * 1000; // don't even consider it right after activity
const RATE_LIMIT_MS = 20 * 60 * 1000; // don't re-ask (stage 2) more than once per companion this often
// Generic "it's been a while" threshold. Was 3 real hours — combined with
// this whole system being foreground-only (it can only fire while the app
// happens to be open, or the moment you reopen a chat after the threshold
// has already passed), that's long enough that ordinary usage gaps almost
// never crossed it outside the morning/night windows, making proactive
// messaging feel like it barely worked. Lowered to something a normal
// "stepped away for a bit" gap actually reaches. RATE_LIMIT_MS above is
// still what bounds AI-call frequency/cost, not this.
const CHECK_IN_IDLE_MS = 45 * 60 * 1000;
const MORNING_HOURS = { from: 6, to: 10 }; // broad local-hour window, not a fixed instant
const NIGHT_HOURS = { from: 21, to: 25 }; // 21:00–01:00, expressed as 21-25 for a simple range check

export interface ProactiveCandidate {
  /** A hint for the model, not a command — it can still legitimately decide "none". */
  hint: string;
}

function inHourRange(hour: number, range: { from: number; to: number }): boolean {
  const normalized = hour < range.from ? hour + 24 : hour;
  return normalized >= range.from && normalized <= range.to;
}

export function evaluateProactiveGate(params: {
  companion: Companion;
  lastMessage: Message | null;
  now: Date;
}): ProactiveCandidate | null {
  const { companion, lastMessage, now } = params;

  if (companion.last_proactive_at) {
    const sinceLastProactive = now.getTime() - new Date(companion.last_proactive_at).getTime();
    if (sinceLastProactive < RATE_LIMIT_MS) return null;
  }

  // Nothing to continue/check in on — the opening-message system (triggered
  // by actually opening the chat) owns the true zero-message case, not this.
  if (!lastMessage) return null;

  const idleMs = now.getTime() - new Date(lastMessage.created_at).getTime();
  if (idleMs < MIN_IDLE_MS) return null;

  const hour = now.getHours();
  const dateStr = localDateStr(now);

  if (inHourRange(hour, MORNING_HOURS) && companion.last_morning_greeting_date !== dateStr) {
    return { hint: "It's morning for the user, and you haven't said good morning yet today — consider whether that fits, but it's fine to skip it too." };
  }
  if (inHourRange(hour, NIGHT_HOURS) && companion.last_night_greeting_date !== dateStr) {
    return { hint: "It's late at night for the user, and you haven't said good night yet today — consider whether that fits, but it's fine to skip it too." };
  }
  if (idleMs >= CHECK_IN_IDLE_MS) {
    return { hint: "It's been a good while since you last heard from the user — consider whether reaching out fits (continuing something unresolved, or just a casual hello), but it's also fine to say nothing." };
  }
  return null;
}
