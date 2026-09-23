import type { Companion, CompanionMemory, PersonalityId } from "@/types/database";
import type { FeaturedCompanion } from "@/lib/featured-companions";
import { GUEST_USER_ID } from "@/lib/guest";
import { generateId, nowIso, readTable, writeTable } from "./storage";
import * as conversations from "./conversations";

function all(): Companion[] {
  return readTable<Companion>("companions");
}

export function listByUser(userId: string): Companion[] {
  return all()
    .filter((c) => c.user_id === userId)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function getById(id: string): Companion | null {
  return all().find((c) => c.id === id) ?? null;
}

export function create(input: {
  userId: string;
  name: string;
  personality: PersonalityId;
  backstory: string;
  avatar: string;
  featuredCompanionId?: string | null;
}): Companion {
  const companion: Companion = {
    id: generateId(),
    user_id: input.userId,
    name: input.name,
    personality: input.personality,
    backstory: input.backstory,
    avatar: input.avatar,
    featured_companion_id: input.featuredCompanionId ?? null,
    memory: null,
    memory_digested_through: null,
    last_proactive_at: null,
    last_morning_greeting_date: null,
    last_night_greeting_date: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  writeTable("companions", [...all(), companion]);
  return companion;
}

/** The user's own instance of a given FeaturedCompanion, if they already met her. */
export function getByFeatured(userId: string, featuredCompanionId: string): Companion | null {
  return (
    all().find((c) => c.user_id === userId && c.featured_companion_id === featuredCompanionId) ?? null
  );
}

/**
 * Returns the user's existing instance of this FeaturedCompanion, or creates one
 * (plus its conversation) on first meeting — so selecting the same character
 * twice never produces duplicates.
 */
export function getOrCreateFromFeatured(userId: string, featured: FeaturedCompanion): Companion {
  const existing = getByFeatured(userId, featured.id);
  if (existing) return existing;

  const companion = create({
    userId,
    name: featured.name,
    personality: featured.personality,
    backstory: featured.description,
    avatar: featured.avatar,
    featuredCompanionId: featured.id,
  });
  conversations.create({ userId, companionId: companion.id });
  return companion;
}

/**
 * Guest-preview equivalent of getOrCreateFromFeatured — creates (or reuses)
 * a Companion owned by the reserved GUEST_USER_ID sentinel, so a signed-out
 * visitor gets the exact same Companion/Conversation/opening-message flow a
 * real user gets, with no parallel implementation. See claimGuestCompanions
 * for how this gets reassigned to a real profile on sign-up/login.
 */
export function getOrCreateGuestCompanion(featured: FeaturedCompanion): Companion {
  return getOrCreateFromFeatured(GUEST_USER_ID, featured);
}

/**
 * Reassigns every guest-owned companion (and its conversation) on this
 * browser to a real profile — called right after sign-up/login succeeds, so
 * a visitor's preview conversation(s), opening message included, carry over
 * untouched instead of being orphaned under the guest sentinel forever.
 *
 * Guards against a real duplicate scenario: sign up, claim April, log out,
 * meet April again as a guest (a fresh guest-owned row, since the first one
 * is no longer guest-owned), then log back in instead of signing up again.
 * Without this check the second claim would reassign that fresh row too,
 * leaving the account with two Aprils. Since `getByFeatured` only dedups
 * *within* a single user_id, it can't see across the guest→real boundary on
 * its own — this is the one place that boundary gets crossed, so the check
 * belongs here. When the real account already has a companion for the same
 * FeaturedCompanion, the newer guest-owned one is discarded (it's at most
 * an opening message old) rather than reassigned, keeping the original's
 * full history as the sole survivor.
 *
 * Returns a map of discarded guest companion id → surviving companion id,
 * so a caller mid-redirect to the guest companion's `/chats/[id]` (e.g. the
 * one that prompted this sign-in) can send the user to the survivor instead
 * of a companion id that no longer exists.
 */
export function claimGuestCompanions(realUserId: string): Map<string, string> {
  const survivorByDiscardedId = new Map<string, string>();

  for (const companion of listByUser(GUEST_USER_ID)) {
    const existing = companion.featured_companion_id
      ? getByFeatured(realUserId, companion.featured_companion_id)
      : null;

    if (existing) {
      survivorByDiscardedId.set(companion.id, existing.id);
      removeCascade(companion.id);
      continue;
    }

    update(companion.id, { user_id: realUserId });
    conversations.reassignOwner(companion.id, realUserId);
  }

  return survivorByDiscardedId;
}

/**
 * Does NOT bump `updated_at` on its own — callers that mean "this counts as
 * real activity" (bumping the companion's chat-list position) must pass
 * `updated_at: nowIso()` explicitly, e.g. via touch(). This used to be
 * unconditional, which meant touchProactive() (fired the moment a proactive
 * check is even *attempted*, so a "say nothing" outcome still rate-limits
 * future attempts) silently reordered the chat list even when the companion
 * never actually sent anything — see PROGRESS.md §17.
 */
export function update(id: string, patch: Partial<Omit<Companion, "id">>): Companion | null {
  const rows = all();
  const index = rows.findIndex((c) => c.id === id);
  if (index === -1) return null;
  const updated = { ...rows[index], ...patch };
  rows[index] = updated;
  writeTable("companions", rows);
  return updated;
}

/** Marks real activity (the companion actually said something) — this is what the chat list/`/you` grid sort on. */
export function touch(id: string): void {
  update(id, { updated_at: nowIso() });
}

/** Replaces a companion's structured memory and advances the digest cursor. */
export function updateMemory(id: string, memory: CompanionMemory, digestedThroughMessageId: string): void {
  update(id, { memory, memory_digested_through: digestedThroughMessageId });
}

/** Records that this companion just sent an unprompted message — feeds the proactive rate limit. */
export function touchProactive(id: string): void {
  update(id, { last_proactive_at: nowIso() });
}

/** Records today's date (local) against the relevant greeting kind, so it isn't repeated the same day. */
export function recordGreeting(id: string, kind: "morning" | "night", localDate: string): void {
  update(id, kind === "morning" ? { last_morning_greeting_date: localDate } : { last_night_greeting_date: localDate });
}

/** Deletes the companion and cascades to its conversation + messages. */
export function removeCascade(id: string): void {
  writeTable(
    "companions",
    all().filter((c) => c.id !== id)
  );
  conversations.removeByCompanion(id);
}
