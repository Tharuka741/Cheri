import type { Message, MessageSender } from "@/types/database";
import { generateId, nowIso, readTable, writeTable } from "./storage";

function all(): Message[] {
  return readTable<Message>("messages");
}

export function listByConversation(conversationId: string): Message[] {
  return all()
    .filter((m) => m.conversation_id === conversationId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function lastByConversation(conversationId: string): Message | null {
  const rows = listByConversation(conversationId);
  return rows.length ? rows[rows.length - 1] : null;
}

export function create(input: {
  conversationId: string;
  sender: MessageSender;
  content: string;
  groupId?: string | null;
}): Message {
  const message: Message = {
    id: generateId(),
    conversation_id: input.conversationId,
    sender: input.sender,
    content: input.content,
    created_at: nowIso(),
    read_at: null,
    group_id: input.groupId ?? null,
  };
  writeTable("messages", [...all(), message]);
  return message;
}

/**
 * Marks every unread companion message in a conversation as read (a real
 * "seen" event — e.g. the user opened/focused the conversation). No-op for
 * user-sent messages, which don't carry a meaningful read state here.
 */
export function markRead(conversationId: string): void {
  const rows = all();
  let changed = false;
  const now = nowIso();
  const next = rows.map((m) => {
    if (m.conversation_id === conversationId && m.sender === "companion" && m.read_at === null) {
      changed = true;
      return { ...m, read_at: now };
    }
    return m;
  });
  if (changed) writeTable("messages", next);
}

/** Number of companion messages in this conversation the user hasn't seen yet — backs the chat list's unread badge. */
export function unreadCompanionCount(conversationId: string): number {
  return all().filter((m) => m.conversation_id === conversationId && m.sender === "companion" && m.read_at === null)
    .length;
}

export function removeByConversation(conversationId: string): void {
  writeTable(
    "messages",
    all().filter((m) => m.conversation_id !== conversationId)
  );
}

export function countByConversationIds(conversationIds: string[]): number {
  const idSet = new Set(conversationIds);
  return all().filter((m) => idSet.has(m.conversation_id)).length;
}
