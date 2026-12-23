export type PersonalityId =
  | "sweetheart"
  | "companion"
  | "flirt"
  | "slow-burn"
  | "tsundere"
  | "brat";

export type Locale = "en" | "si";

/**
 * Merged view of `auth.users` (id, email, is_anonymous — Supabase-managed,
 * not our schema) and the `public.profiles` row (everything else). `email`
 * is deliberately not duplicated into `public.profiles` — it's sourced live
 * from the current auth session each time (see lib/auth/session.ts) to
 * avoid it drifting out of sync with the real account record.
 */
export interface Profile {
  id: string;
  email: string | null;
  is_anonymous: boolean;
  created_at: string;
  age_confirmed_at: string | null;
  preferred_language: Locale;
  /** Mirror of auth.users.email_confirmed_at. Informational only — never an access gate; RLS/auth.uid() is. */
  email_verified_at: string | null;
  /**
   * Derived, not a column: a permanent account that hasn't confirmed it's
   * 18+. In practice only a Google sign-up started from /login reaches this
   * state (Google bypasses the signup form's checkbox; email signup requires
   * it up front in /api/auth/signup). AppShell sends these to /auth/finish
   * until confirmed. Deliberately not keyed on the provider, so any future
   * sign-in method that skips the checkbox is gated too.
   */
  needs_age_confirmation: boolean;
}

/**
 * Durable, cross-session memory the AI keeps about a user, distinct from raw
 * chat history — populated by an infrequent digest (see lib/chat/memory.ts),
 * not from every message. Each array is kept short (compact, not a log).
 */
export interface CompanionMemory {
  facts: string[];
  preferences: string[];
  interests: string[];
  importantDetails: string[];
  relationshipContext: string[];
  runningJokes: string[];
  /** Things worth naturally bringing up again later, not yet resolved. */
  openThreads: string[];
  updated_at: string;
}

export interface Companion {
  id: string;
  user_id: string;
  name: string;
  personality: PersonalityId;
  backstory: string;
  avatar: string;
  /** Set when this instance originated from a FeaturedCompanion; null for wizard-created companions. */
  featured_companion_id: string | null;
  /** Structured long-term memory about this companion's user; null until the first digest runs. */
  memory: CompanionMemory | null;
  /** id of the last message folded into `memory` — the digest cursor. */
  memory_digested_through: string | null;
  /** Last time this companion sent an unprompted (proactive) message. */
  last_proactive_at: string | null;
  /** Local-date string (YYYY-MM-DD) of the last "good morning" sent, so it isn't repeated same-day. */
  last_morning_greeting_date: string | null;
  /** Local-date string (YYYY-MM-DD) of the last "good night" sent, so it isn't repeated same-day. */
  last_night_greeting_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  companion_id: string;
  created_at: string;
  updated_at: string;
}

export type MessageSender = "user" | "companion";

export interface Message {
  id: string;
  conversation_id: string;
  sender: MessageSender;
  content: string;
  created_at: string;
  /** When the user actually saw this (companion) message — null while unread. Unused/null for user-sent messages. */
  read_at: string | null;
  /** Links messages that were sent as one multi-part reply/burst; null for a standalone message. */
  group_id: string | null;
  /** User messages only: when a companion reply answered it. /api/chat only replies while some user message is unanswered. Optional because older rows and optimistic bubbles don't carry it. */
  answered_at?: string | null;
}
