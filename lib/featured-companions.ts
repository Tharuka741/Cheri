import type { Locale, PersonalityId } from "@/types/database";
import { isPersonalityId } from "@/lib/personalities";
import rawCompanions from "@/content/featured-companions/companions.json";

// Predefined fictional companion characters Chèri offers to meet directly,
// distinct from both a Personality (the reusable behavioural archetype a
// character references — never duplicated here) and a UserCompanion (a
// specific user's own instance of one of these characters, created via
// `companionsDb.getOrCreateFromFeatured`).
//
// The actual character data and presentation config (Explore/hero
// membership and order) live in content/featured-companions/companions.json
// — a plain, non-code content file so all of that can change without a
// component edit. This module is the loader/abstraction boundary over it:
// components only ever see the plain `FeaturedCompanion` shape below and
// the pre-filtered, pre-sorted lists `getFeaturedCompanions(locale)`/
// `getHeroSlides(locale)` return — never the raw placement config or the
// per-locale text objects underneath it. That indirection is deliberate:
// swapping this JSON loader for a Supabase-backed one later (a real
// database schema is out of scope for now) should only ever mean
// rewriting this file, not the components that import from it.
//
// Every character string (name/tag/greeting/description/hero CTA) is
// authored once per `Locale` in the content file and resolved to a plain
// string here — the same EN/සිංහල toggle every other translated string in
// the app already uses, not a new mechanism. That's why these are
// functions taking `locale` rather than static exports: the right list
// depends on which language is currently active, so it's re-derived on a
// locale switch (`useMemo(() => getFeaturedCompanions(locale), [locale])`),
// the same as re-running `useTranslations` would be.
//
// See that folder's README for the full field reference and an important
// note on why this is a build-time import, not a disk read like
// content/personas/*.md — don't re-derive that from first principles,
// read it there.

/** Where a character appears and in what order, within one surface. */
interface Placement {
  enabled: boolean;
  order: number;
}

/**
 * Every user-facing character string is authored once per `Locale` (see
 * `types/database.ts`) — the same EN/සිංහල toggle that drives every other
 * translated string in the app (`messages/en.json`/`si.json`), not a
 * separate mechanism. `toPublic` below resolves this down to a plain
 * string for the currently active locale before any component sees it.
 */
type LocalizedText = Record<Locale, string>;

/** Hero placement additionally carries the per-character CTA button copy. */
interface HeroPlacement extends Placement {
  /** Falls back to the shared `explore.heroCta` translation when omitted. */
  cta?: LocalizedText;
}

/** Exact shape of an entry in content/featured-companions/companions.json. */
interface RawFeaturedCompanion {
  id: string;
  name: LocalizedText;
  personality: string;
  tag: LocalizedText;
  greeting: LocalizedText;
  description: LocalizedText;
  avatar: string;
  heroImage: string | null;
  likes: number;
  messages: number;
  explore: Placement;
  hero: HeroPlacement;
}

/** The public shape every component works with — no placement/config fields. */
export interface FeaturedCompanion {
  id: string;
  name: string;
  /** References a Personality by id — never duplicates its prompt/behaviour. */
  personality: PersonalityId;
  /** Short vibe/badge text shown on the card and hero banner. */
  tag: string;
  /** Marketing teaser copy shown on the card body — not the real opening chat message. */
  greeting: string;
  /** Short in-character backstory, seeded as the UserCompanion's backstory once met. */
  description: string;
  /** Portrait image — roster card, and copied onto the UserCompanion's avatar. */
  avatar: string;
  /**
   * Wide/landscape image for the hero banner, or null for a gradient-only
   * slide. Deliberately independent of `avatar` — never falls back to it,
   * since a portrait stretched across the hero banner looks distorted.
   */
  heroImage: string | null;
  /** Per-character hero CTA copy ("Text Her", "Say Hi", ...), or null to use the shared default. */
  heroCta: string | null;
  likes: number;
  messages: number;
}

function isValidPersonality(entry: RawFeaturedCompanion): entry is RawFeaturedCompanion & { personality: PersonalityId } {
  if (!isPersonalityId(entry.personality)) {
    console.error(
      `[featured-companions] "${entry.id}" has an unknown personality "${entry.personality}" — skipped. ` +
        `Check content/featured-companions/companions.json.`
    );
    return false;
  }
  return true;
}

/** Falls back to English if a translation is ever missing for the active locale, rather than rendering blank. */
function pick(text: LocalizedText, locale: Locale): string {
  return text[locale] ?? text.en;
}

function toPublic(entry: RawFeaturedCompanion & { personality: PersonalityId }, locale: Locale): FeaturedCompanion {
  return {
    id: entry.id,
    name: pick(entry.name, locale),
    personality: entry.personality,
    tag: pick(entry.tag, locale),
    greeting: pick(entry.greeting, locale),
    description: pick(entry.description, locale),
    avatar: entry.avatar,
    heroImage: entry.heroImage,
    heroCta: entry.hero.cta ? pick(entry.hero.cta, locale) : null,
    likes: entry.likes,
    messages: entry.messages,
  };
}

const VALID_RAW = (rawCompanions as RawFeaturedCompanion[]).filter(isValidPersonality);

function bySurface(surface: "explore" | "hero", locale: Locale): FeaturedCompanion[] {
  return VALID_RAW.filter((c) => c[surface].enabled)
    .sort((a, b) => a[surface].order - b[surface].order)
    .map((c) => toPublic(c, locale));
}

/**
 * Characters shown in the Explore roster grid, already ordered and
 * resolved to plain strings for `locale` — callers re-derive this whenever
 * the active locale changes (e.g. `useMemo(() => getFeaturedCompanions(locale), [locale])`),
 * the same pattern as re-running `useTranslations` on a locale switch.
 */
export function getFeaturedCompanions(locale: Locale): FeaturedCompanion[] {
  return bySurface("explore", locale);
}

/** Characters in the hero banner's rotation, already ordered and resolved for `locale`. */
export function getHeroSlides(locale: Locale): FeaturedCompanion[] {
  return bySurface("hero", locale);
}

export function getFeaturedCompanion(id: string, locale: Locale): FeaturedCompanion | null {
  const found = VALID_RAW.find((c) => c.id === id);
  return found ? toPublic(found, locale) : null;
}
