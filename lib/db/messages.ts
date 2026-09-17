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
}): Message {
  const message: Message = {
    id: generateId(),
    conversation_id: input.conversationId,
    sender: input.sender,
    content: input.content,
    created_at: nowIso(),
  };
  writeTable("messages", [...all(), message]);
  return message;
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
