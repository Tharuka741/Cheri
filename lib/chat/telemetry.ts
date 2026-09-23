// Lightweight, client-only usage log — separate from the cheri:* data tables
// in lib/db/storage.ts on purpose: this is operational/diagnostic data (for
// measuring AI-call efficiency), not user content, so it's intentionally NOT
// cleared by "Delete all data" and doesn't dispatch cheri:data-changed.

const KEY = "cheri:usage_events";
const MAX_EVENTS = 500;

export type UsageRequestType = "reply" | "opening" | "proactive";
export type UsageTrigger = "user_message" | "queued_user_messages" | "opening" | "proactive";

export interface UsageEvent {
  id: string;
  timestamp: string;
  request_type: UsageRequestType;
  trigger: UsageTrigger;
  model: string;
  companion_id: string;
  conversation_id: string;
  input_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function listUsageEvents(): UsageEvent[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as UsageEvent[]) : [];
  } catch {
    return [];
  }
}

export function recordUsageEvent(event: Omit<UsageEvent, "id" | "timestamp">): void {
  if (!isBrowser()) return;
  const next = [
    ...listUsageEvents(),
    { ...event, id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, timestamp: new Date().toISOString() },
  ].slice(-MAX_EVENTS);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Best-effort only — a full/unavailable localStorage shouldn't break the chat.
  }
}
