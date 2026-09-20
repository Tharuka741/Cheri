export type PersonalityId =
  | "sweetheart"
  | "companion"
  | "flirt"
  | "slow-burn"
  | "tsundere"
  | "brat";

export type Locale = "en" | "si";

export interface Profile {
  id: string;
  email: string;
  created_at: string;
  age_confirmed_at: string | null;
  preferred_language: Locale;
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
}
