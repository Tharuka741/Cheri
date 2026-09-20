import type { PersonalityId } from "@/types/database";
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
// the pre-filtered, pre-sorted `FEATURED_COMPANIONS`/`HERO_SLIDES` lists —
// never the raw placement config. That indirection is deliberate: swapping
// this JSON loader for a Supabase-backed one later (a real database schema
// is out of scope for now) should only ever mean rewriting this file, not
// the components that import from it.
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

/** Hero placement additionally carries the per-character CTA button copy. */
interface HeroPlacement extends Placement {
  /** Falls back to the shared `explore.heroCta` translation when omitted. */
  cta?: string;
}

/** Exact shape of an entry in content/featured-companions/companions.json. */
interface RawFeaturedCompanion {
  id: string;
  name: string;
  personality: string;
  tag: string;
  greeting: string;
  description: string;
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

function toPublic(entry: RawFeaturedCompanion & { personality: PersonalityId }): FeaturedCompanion {
  return {
    id: entry.id,
    name: entry.name,
    personality: entry.personality,
    tag: entry.tag,
    greeting: entry.greeting,
    description: entry.description,
    avatar: entry.avatar,
    heroImage: entry.heroImage,
    heroCta: entry.hero.cta ?? null,
    likes: entry.likes,
    messages: entry.messages,
  };
}

const VALID_RAW = (rawCompanions as RawFeaturedCompanion[]).filter(isValidPersonality);

function bySurface(surface: "explore" | "hero"): FeaturedCompanion[] {
  return VALID_RAW.filter((c) => c[surface].enabled)
    .sort((a, b) => a[surface].order - b[surface].order)
    .map(toPublic);
}

/** Characters shown in the Explore roster grid, already ordered. */
export const FEATURED_COMPANIONS: FeaturedCompanion[] = bySurface("explore");

/** Characters in the hero banner's rotation, already ordered. */
export const HERO_SLIDES: FeaturedCompanion[] = bySurface("hero");

export function getFeaturedCompanion(id: string): FeaturedCompanion | null {
  const found = VALID_RAW.find((c) => c.id === id);
  return found ? toPublic(found) : null;
}
