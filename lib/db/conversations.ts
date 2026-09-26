import type { Conversation } from "@/types/database";
import { getBrowserClient } from "@/lib/supabase/client";
import { dispatchDataChanged } from "./storage";
import * as messages from "./messages";

/**
 * Supabase-backed replacement for the old localStorage conversations.ts.
 * `create`/`getOrCreate` no longer take a `userId` parameter — ownership is
 * derived from the authenticated Supabase session and verified by RLS's
 * chained WITH CHECK (a conversation's `user_id` must equal both the
 * caller's own auth.uid() AND the parent companion's real owner), never
 * trusted from the caller. See the migration report for why this depends
 * on a real Supabase session existing, which the Auth pass hasn't wired up
 * yet.
 */

export async function getByCompanion(companionId: string): Promise<Conversation | null> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("companion_id", companionId)
    .maybeSingle();
  if (error) throw error;
  return (data as Conversation | null) ?? null;
}

export async function getById(id: string): Promise<Conversation | null> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase.from("conversations").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as Conversation | null) ?? null;
}

export async function create(input: { companionId: string }): Promise<Conversation> {
  const supabase = getBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error(
      "Not authenticated — creating a conversation requires a real Supabase session, which the Auth migration pass hasn't wired up yet."
    );
  }

  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_id: user.id, companion_id: input.companionId })
    .select()
    .single();
  if (error) throw error;
  dispatchDataChanged({ companionId: input.companionId, conversationId: data.id });
  return data as Conversation;
}

export async function getOrCreate(input: { companionId: string }): Promise<Conversation> {
  const existing = await getByCompanion(input.companionId);
  return existing ?? create(input);
}

export async function touch(id: string, opts?: { silent?: boolean }): Promise<void> {
  const supabase = getBrowserClient();
  const { error } = await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  // See messages.ts's create() for what `silent` is for.
  if (!opts?.silent) dispatchDataChanged({ conversationId: id });
}

/** Deletes messages for the companion's conversation but keeps the conversation row. */
export async function clearMessages(companionId: string): Promise<void> {
  const conversation = await getByCompanion(companionId);
  if (!conversation) return;
  await messages.removeByConversation(conversation.id);
}

/**
 * Deletes the conversation for a companion (and, via the database's own
 * `ON DELETE CASCADE`, its messages) — kept for direct callers, though
 * `companions.removeCascade` no longer needs to call this itself: deleting
 * the companion row cascades all the way down on its own now (the old
 * localStorage layer had to do this manually since it had no real foreign
 * keys).
 */
export async function removeByCompanion(companionId: string): Promise<void> {
  const supabase = getBrowserClient();
  const { error } = await supabase.from("conversations").delete().eq("companion_id", companionId);
  if (error) throw error;
  dispatchDataChanged({ companionId });
}
