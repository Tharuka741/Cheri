import type { Companion, CompanionMemory, Message, PersonalityId } from "@/types/database";
import type { FeaturedCompanion } from "@/lib/featured-companions";
import type { Database } from "@/types/supabase";
import { getBrowserClient } from "@/lib/supabase/client";
import { dispatchDataChanged } from "./storage";
import * as conversations from "./conversations";

/**
 * Supabase-backed replacement for the old localStorage companions.ts.
 *
 * Every function that used to take a `userId`/`realUserId` parameter no
 * longer does — ownership is never trusted from a caller. Reads rely on
 * RLS to scope results to the current session automatically; writes derive
 * the current user from `supabase.auth.getUser()` and let RLS's WITH CHECK
 * independently verify it. See the migration report for the full list of
 * signature changes and why (`companionsDb.listByUser(id)` -> `listMine()`,
 * etc.) and for why this depends on a real Supabase session that the Auth
 * pass hasn't wired up yet.
 */

function getClient() {
  return getBrowserClient();
}

async function requireUserId(): Promise<string> {
  const {
    data: { user },
  } = await getClient().auth.getUser();
  if (!user) {
    throw new Error(
      "Not authenticated — this operation requires a real Supabase session, which the Auth migration pass hasn't wired up yet."
    );
  }
  return user.id;
}

export async function listMine(): Promise<Companion[]> {
  const supabase = getClient();
  const { data, error } = await supabase
    .from("companions")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Companion[];
}

export async function getById(id: string): Promise<Companion | null> {
  const supabase = getClient();
  const { data, error } = await supabase.from("companions").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as Companion | null) ?? null;
}

export async function create(input: {
  name: string;
  personality: PersonalityId;
  backstory: string;
  avatar: string;
  featuredCompanionId?: string | null;
}): Promise<Companion> {
  const userId = await requireUserId();
  const supabase = getClient();
  const { data, error } = await supabase
    .from("companions")
    .insert({
      user_id: userId,
      name: input.name,
      personality: input.personality,
      backstory: input.backstory,
      avatar: input.avatar,
      featured_companion_id: input.featuredCompanionId ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  dispatchDataChanged({ companionId: data.id });
  return data as Companion;
}

/** The user's own instance of a given FeaturedCompanion, if they already met her. */
export async function getByFeatured(featuredCompanionId: string): Promise<Companion | null> {
  const supabase = getClient();
  const { data, error } = await supabase
    .from("companions")
    .select("*")
    .eq("featured_companion_id", featuredCompanionId)
    .maybeSingle();
  if (error) throw error;
  return (data as Companion | null) ?? null;
}

/**
 * Returns the current user's existing instance of this FeaturedCompanion,
 * or creates one (plus its conversation) on first meeting — so selecting
 * the same character twice never produces duplicates. Not atomic across
 * the two inserts (companion, then conversation), matching the exact
 * non-atomicity the pre-migration localStorage version already had — not
 * a new gap introduced by this pass.
 */
export async function getOrCreateFromFeatured(featured: FeaturedCompanion): Promise<Companion> {
  const existing = await getByFeatured(featured.id);
  if (existing) return existing;

  const companion = await create({
    name: featured.name,
    personality: featured.personality,
    backstory: featured.description,
    avatar: featured.avatar,
    featuredCompanionId: featured.id,
  });
  await conversations.create({ companionId: companion.id });
  return companion;
}

/**
 * Does NOT bump `updated_at` on its own — callers that mean "this counts
 * as real activity" must pass `updated_at` explicitly, e.g. via touch().
 * See PROGRESS.md §17 for why an earlier, unconditional version of this
 * caused a real bug.
 */
type CompanionUpdate = Database["public"]["Tables"]["companions"]["Update"];

export async function update(
  id: string,
  patch: CompanionUpdate,
  opts?: { silent?: boolean }
): Promise<Companion | null> {
  const supabase = getClient();
  const { data, error } = await supabase.from("companions").update(patch).eq("id", id).select().maybeSingle();
  if (error) throw error;
  // See lib/db/messages.ts's create() for what `silent` is for.
  if (data && !opts?.silent) dispatchDataChanged({ companionId: id });
  return (data as Companion | null) ?? null;
}

/** Marks real activity (the companion actually said something) — this is what the chat list/`/you` grid sort on. */
export async function touch(id: string, opts?: { silent?: boolean }): Promise<void> {
  await update(id, { updated_at: new Date().toISOString() }, opts);
}

/** Replaces a companion's structured memory and advances the digest cursor. */
export async function updateMemory(
  id: string,
  memory: CompanionMemory,
  digestedThroughMessageId: string
): Promise<void> {
  // CompanionMemory is a plain, JSON-serializable object — structurally a
  // valid `Json` value at runtime; the cast is only to satisfy the
  // generated type, which doesn't know about the app-level interface.
  await update(id, {
    memory: memory as unknown as Database["public"]["Tables"]["companions"]["Row"]["memory"],
    memory_digested_through: digestedThroughMessageId,
  });
}

/** Records that this companion just sent an unprompted message — feeds the proactive rate limit. */
export async function touchProactive(id: string): Promise<void> {
  await update(id, { last_proactive_at: new Date().toISOString() });
}

/** Records today's date (local) against the relevant greeting kind, so it isn't repeated the same day. */
export async function recordGreeting(id: string, kind: "morning" | "night", localDate: string): Promise<void> {
  await update(id, kind === "morning" ? { last_morning_greeting_date: localDate } : { last_night_greeting_date: localDate });
}

/**
 * Deletes the companion — the database's `ON DELETE CASCADE` foreign keys
 * (companions -> conversations -> messages) handle the rest atomically.
 * The old localStorage version had to manually cascade through
 * `conversations.removeByCompanion` itself, in three separate,
 * non-atomic writes; a real foreign key does this in one.
 */
export async function removeCascade(id: string): Promise<void> {
  const supabase = getClient();
  const { error } = await supabase.from("companions").delete().eq("id", id);
  if (error) throw error;
  dispatchDataChanged({ companionId: id });
}

export interface CompanionWithChatMeta {
  companion: Companion;
  /** Already-known conversation id for this companion, if one exists yet — lets a caller opening the chat skip its own getByCompanion() lookup. */
  conversationId: string | null;
  lastMessage: Message | null;
  unreadCount: number;
  /**
   * The most recent unread companion message, distinct from `lastMessage`
   * (the conversation's overall most recent message, which can be a
   * *user*-sent one that arrived after an unread companion message the
   * user never read before replying again — unreadCount > 0 doesn't imply
   * lastMessage is the unread one).
   */
  latestUnreadCompanionMessage: Message | null;
}

/**
 * Companions + each one's last message + unread count, in a single
 * embedded query instead of the old "list companions, then look up each
 * one's conversation, then each one's last message and unread count"
 * N+1 chain (chat-list.tsx and `/you` both had their own copy of that
 * chain against localStorage). Pulls every message per conversation to
 * compute last/unread client-side, same as the old code did against its
 * in-memory array — not a new inefficiency this migration introduced, and
 * not optimized further here (e.g. via a dedicated view/RPC) to avoid an
 * unrequested schema change; worth revisiting if message history per
 * conversation grows large enough for it to matter.
 */
export async function listMineWithChatMeta(): Promise<CompanionWithChatMeta[]> {
  const supabase = getClient();
  const { data, error } = await supabase
    .from("companions")
    .select("*, conversations(id, messages(id, conversation_id, sender, content, created_at, read_at, group_id))")
    .order("updated_at", { ascending: false });
  if (error) throw error;

  return (data ?? []).map((row) => {
    // `conversations` comes back as a single embedded OBJECT here, not an
    // array — PostgREST detects the UNIQUE(companion_id) constraint on
    // conversations as a one-to-one relationship and shapes the embed
    // accordingly. Confirmed directly against the live project (not
    // assumed): an earlier version of this function treated it as an
    // array and indexed `conversations?.[0]`, which is always undefined
    // on a plain object — silently returning null lastMessage / 0
    // unreadCount for every companion. Caught by
    // supabase/tests/data-layer.integration.mjs, not by TypeScript (the
    // generated Database type's Relationships metadata doesn't feed into
    // the select()'s inferred return shape strongly enough to catch this
    // particular mismatch), which is exactly why that test exists.
    const { conversations: conv, ...companionFields } = row as Companion & {
      conversations: { id: string; messages: Message[] } | null;
    };
    const conversation = conv ?? null;
    const msgs = conversation?.messages ?? [];
    const sorted = [...msgs].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const lastMessage = sorted.length ? sorted[sorted.length - 1] : null;
    const unreadCompanionMessages = sorted.filter((m) => m.sender === "companion" && m.read_at === null);
    const unreadCount = unreadCompanionMessages.length;
    const latestUnreadCompanionMessage =
      unreadCompanionMessages.length > 0 ? unreadCompanionMessages[unreadCompanionMessages.length - 1] : null;
    return {
      companion: companionFields as Companion,
      conversationId: conversation?.id ?? null,
      lastMessage,
      unreadCount,
      latestUnreadCompanionMessage,
    };
  });
}
