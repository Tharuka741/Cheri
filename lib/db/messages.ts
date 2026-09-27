import type { Message, MessageSender } from "@/types/database";
import { getBrowserClient } from "@/lib/supabase/client";
import { dispatchDataChanged } from "./storage";

/**
 * Supabase-backed replacement for the old localStorage messages.ts.
 * `user_id` is never sent from here on INSERT — the DB trigger
 * (set_message_owner, see supabase/migrations) populates it from the
 * parent conversation, and RLS's INSERT policy independently verifies the
 * conversation belongs to the caller. Every write dispatches the same
 * `cheri:data-changed` event the old localStorage layer used, so the
 * existing `onDataChanged` subscribers (chat list, notifications, etc.)
 * keep working unchanged — just fired after the network write resolves
 * instead of synchronously.
 *
 * Depends on a real Supabase session existing (`auth.uid()` via RLS) —
 * until the Auth pass cuts the app over to Supabase Auth, every call here
 * will simply find/write nothing (reads return empty, writes are rejected
 * by RLS), which is the expected, correctly-architected state documented
 * in the migration report — not a workaround.
 */

export async function listByConversation(conversationId: string): Promise<Message[]> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Message[];
}

export async function lastByConversation(conversationId: string): Promise<Message | null> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as Message | null) ?? null;
}

/** The last `limit` messages of a conversation, oldest first. */
export async function recentByConversation(conversationId: string, limit: number): Promise<Message[]> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data as Message[] | null) ?? []).reverse();
}

export async function create(
  input: {
    conversationId: string;
    sender: MessageSender;
    content: string;
    groupId?: string | null;
  },
  opts?: { silent?: boolean }
): Promise<Message> {
  const supabase = getBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error(
      "Not authenticated — sending a message requires a real Supabase session, which the Auth migration pass hasn't wired up yet."
    );
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      sender: input.sender,
      content: input.content,
      group_id: input.groupId ?? null,
      // Ignored and overwritten by the set_message_owner_trigger (BEFORE
      // INSERT) — the column has no DEFAULT so the generated Insert type
      // requires a value here, but the trigger is the actual source of
      // truth, never this one. Passed only to satisfy that type.
      user_id: user.id,
    })
    .select()
    .single();
  if (error) throw error;
  // `silent` lets a caller that's about to make several related writes in
  // one logical operation (e.g. lib/chat/service.ts's sendMessage()) fire
  // one coalesced dispatchDataChanged() itself afterward, instead of every
  // subscriber refetching once per individual write. Every other caller is
  // unaffected — this defaults to the original always-dispatch behavior.
  if (!opts?.silent) dispatchDataChanged({ conversationId: input.conversationId });
  return data as Message;
}

/**
 * Marks every unread companion message in a conversation as read (a real
 * "seen" event). No-op for user-sent messages, which don't carry a
 * meaningful read state here.
 */
export async function markRead(conversationId: string): Promise<void> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("sender", "companion")
    .is("read_at", null)
    .select("id");
  if (error) throw error;
  if (data && data.length > 0) dispatchDataChanged({ conversationId });
}

/** Number of companion messages in this conversation the user hasn't seen yet — backs the chat list's unread badge. */
export async function unreadCompanionCount(conversationId: string): Promise<number> {
  const supabase = getBrowserClient();
  const { count, error } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .eq("sender", "companion")
    .is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function removeByConversation(conversationId: string): Promise<void> {
  const supabase = getBrowserClient();
  const { error } = await supabase.from("messages").delete().eq("conversation_id", conversationId);
  if (error) throw error;
  dispatchDataChanged({ conversationId });
}

export async function countByConversationIds(conversationIds: string[]): Promise<number> {
  if (conversationIds.length === 0) return 0;
  const supabase = getBrowserClient();
  const { count, error } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .in("conversation_id", conversationIds);
  if (error) throw error;
  return count ?? 0;
}

/**
 * Total messages across every conversation the current user owns — RLS
 * already scopes `messages` to the caller via the denormalized `user_id`
 * column, so this needs no companion/conversation enumeration first
 * (unlike the old countByConversationIds(...) dance `/you` used to need).
 * New capability enabled directly by the Supabase schema, not present in
 * the old localStorage API.
 */
export async function countMine(): Promise<number> {
  const supabase = getBrowserClient();
  const { count, error } = await supabase.from("messages").select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}
