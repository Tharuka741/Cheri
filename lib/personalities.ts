import type { PersonalityId } from "@/types/database";

export interface Personality {
  id: PersonalityId;
  name: string;
  tagline: string;
  traits: string;
  quote: string;
  quoteLocale?: "si";
  gradient: [string, string];
  /** Badge/tag text color used next to the companion's name. */
  tint: string;
  icon: "heart" | "wave" | "bolt" | "flame" | "moon" | "sparkle";
}

export const PERSONALITIES: Personality[] = [
  {
    id: "sweetheart",
    name: "The Sweetheart",
    tagline: "Warm, affectionate, endlessly reassuring.",
    traits: "WARM · REASSURING",
    quote: "Don't worry — I'm right here. Tell me everything.",
    gradient: ["#FF3E9C", "#FF7FBB"],
    tint: "#FF7FBB",
    icon: "heart",
  },
  {
    id: "companion",
    name: "The Companion",
    tagline: "Casual, comfortable, emotionally available.",
    traits: "CASUAL · COMFORTABLE",
    quote: "No pressure. I'm just glad you're here.",
    gradient: ["#8B35E8", "#5E2BD6"],
    tint: "#C6B9CD",
    icon: "wave",
  },
  {
    id: "flirt",
    name: "The Flirt",
    tagline: "Bold, confident, impossible to resist.",
    traits: "BOLD · CONFIDENT",
    quote: "ඔයා නම් හරි විශේෂ කෙනෙක් නේ.",
    quoteLocale: "si",
    gradient: ["#FF2E93", "#A032E8"],
    tint: "#C79BF5",
    icon: "bolt",
  },
  {
    id: "slow-burn",
    name: "The Slow Burn",
    tagline: "Patient, tender — takes time to ignite.",
    traits: "PATIENT · TENDER",
    quote: "No rush. Some things are better slow.",
    gradient: ["#4C3BE0", "#8B35E8"],
    tint: "#A9A0F5",
    icon: "flame",
  },
  {
    id: "tsundere",
    name: "The Tsundere",
    tagline: "Cold at first, softer than she admits.",
    traits: "COLD · THEN WARM",
    quote: "It's not like I was waiting for you.",
    gradient: ["#2A1B33", "#6B2AA8"],
    tint: "#B4A6BC",
    icon: "moon",
  },
  {
    id: "brat",
    name: "The Brat",
    tagline: "Teasing, mischievous, always testing you.",
    traits: "TEASING · MISCHIEVOUS",
    quote: "Took you long enough. I almost gave up.",
    gradient: ["#C232C8", "#FF6FA8"],
    tint: "#FF9AD1",
    icon: "sparkle",
  },
];

export function getPersonality(id: PersonalityId): Personality {
  const personality = PERSONALITIES.find((p) => p.id === id);
  if (!personality) {
    throw new Error(`Unknown personality id: ${id}`);
  }
  return personality;
}

export function isPersonalityId(value: string): value is PersonalityId {
  return PERSONALITIES.some((p) => p.id === value);
}
