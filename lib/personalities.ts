import type { Locale, PersonalityId } from "@/types/database";

/**
 * `name`, `tagline`, and `traits` are each authored once per `Locale` — the
 * same EN/සිංහල toggle every other translated string in the app already
 * uses. `name` has a real, author-supplied Sinhala version (see
 * PROGRESS.md §20); `tagline`/`traits` below are a translation pass on top
 * of that, not author-supplied — if a native speaker ever wants to revise
 * the wording, that's a plain data edit here, no code change needed.
 * `quote` is deliberately NOT included — it's currently unused anywhere in
 * the app (grep confirms no consumer), so there's nothing to localize yet.
 */
type LocalizedText = Record<Locale, string>;

interface RawPersonality {
  id: PersonalityId;
  name: LocalizedText;
  tagline: LocalizedText;
  traits: LocalizedText;
  quote: string;
  quoteLocale?: "si";
  gradient: [string, string];
  tint: string;
  icon: "heart" | "wave" | "bolt" | "flame" | "moon" | "sparkle";
}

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

const RAW_PERSONALITIES: RawPersonality[] = [
  {
    id: "sweetheart",
    name: { en: "The Sweetheart", si: "ආදරවන්තී" },
    tagline: {
      en: "Warm, affectionate, endlessly reassuring.",
      si: "උණුසුම්, ආදරණීය, නිතරම ඔබට සහනයක් දෙන කෙනෙක්.",
    },
    traits: { en: "WARM · REASSURING", si: "උණුසුම් · සැනසිලිදායක" },
    quote: "Don't worry — I'm right here. Tell me everything.",
    gradient: ["#FF3E9C", "#FF7FBB"],
    tint: "#FF7FBB",
    icon: "heart",
  },
  {
    id: "companion",
    name: { en: "The Companion", si: "හුරතලී" },
    tagline: {
      en: "Casual, comfortable, emotionally available.",
      si: "සරල, පහසු, හැඟීම්වලින් ළඟින්ම ඉන්න කෙනෙක්.",
    },
    traits: { en: "CASUAL · COMFORTABLE", si: "සරල · පහසු" },
    quote: "No pressure. I'm just glad you're here.",
    gradient: ["#8B35E8", "#5E2BD6"],
    tint: "#C6B9CD",
    icon: "wave",
  },
  {
    id: "flirt",
    name: { en: "The Charmer", si: "සුන්දරී" },
    tagline: {
      en: "Bold, confident, impossible to resist.",
      si: "නිර්භීත, විශ්වාසවන්ත, ප්‍රතික්ෂේප කරන්න බැරි කෙනෙක්.",
    },
    traits: { en: "BOLD · CONFIDENT", si: "නිර්භීත · විශ්වාසවන්ත" },
    quote: "ඔයා නම් හරි විශේෂ කෙනෙක් නේ.",
    quoteLocale: "si",
    gradient: ["#FF2E93", "#A032E8"],
    tint: "#C79BF5",
    icon: "bolt",
  },
  {
    id: "slow-burn",
    name: { en: "The Gentle Soul", si: "කටකාරී" },
    tagline: {
      en: "Patient, tender — takes time to ignite.",
      si: "ඉවසිලිවන්ත, මෘදු — දැල්වෙන්න වෙලාව ගන්නා කෙනෙක්.",
    },
    traits: { en: "PATIENT · TENDER", si: "ඉවසිලිවන්ත · මෘදු" },
    quote: "No rush. Some things are better slow.",
    gradient: ["#4C3BE0", "#8B35E8"],
    tint: "#A9A0F5",
    icon: "flame",
  },
  {
    id: "tsundere",
    name: { en: "The Softie", si: "හිතුවක්කාරී" },
    tagline: {
      en: "Cold at first, softer than she admits.",
      si: "මුලින් සීතල, ඇය පිළිගන්නවාට වඩා මෘදු කෙනෙක්.",
    },
    traits: { en: "COLD · THEN WARM", si: "සීතල · පසුව උණුසුම්" },
    quote: "It's not like I was waiting for you.",
    gradient: ["#2A1B33", "#6B2AA8"],
    tint: "#B4A6BC",
    icon: "moon",
  },
  {
    id: "brat",
    name: { en: "The Troublemaker", si: "දඟකාරී" },
    tagline: {
      en: "Teasing, mischievous, always testing you.",
      si: "පොළඹවන, දුෂ්ට ගතියෙන් යුතු, හැමවෙලේම ඔබව පරීක්ෂා කරන කෙනෙක්.",
    },
    traits: { en: "TEASING · MISCHIEVOUS", si: "පොළඹවන · දුෂ්ට" },
    quote: "Took you long enough. I almost gave up.",
    gradient: ["#C232C8", "#FF6FA8"],
    tint: "#FF9AD1",
    icon: "sparkle",
  },
];

function pick(text: LocalizedText, locale: Locale): string {
  return text[locale] ?? text.en;
}

function toPublic(p: RawPersonality, locale: Locale): Personality {
  return { ...p, name: pick(p.name, locale), tagline: pick(p.tagline, locale), traits: pick(p.traits, locale) };
}

/** All 6 personalities, resolved for `locale` — defaults to English for call sites that only need `.gradient`/`.icon`/etc. */
export function getPersonalities(locale: Locale = "en"): Personality[] {
  return RAW_PERSONALITIES.map((p) => toPublic(p, locale));
}

export function getPersonality(id: PersonalityId, locale: Locale = "en"): Personality {
  const personality = RAW_PERSONALITIES.find((p) => p.id === id);
  if (!personality) {
    throw new Error(`Unknown personality id: ${id}`);
  }
  return toPublic(personality, locale);
}

export function isPersonalityId(value: string): value is PersonalityId {
  return RAW_PERSONALITIES.some((p) => p.id === value);
}
