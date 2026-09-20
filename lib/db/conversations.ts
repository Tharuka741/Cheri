import type { Conversation } from "@/types/database";
import { generateId, nowIso, readTable, writeTable } from "./storage";
import * as messages from "./messages";

function all(): Conversation[] {
  return readTable<Conversation>("conversations");
}

export function getByCompanion(companionId: string): Conversation | null {
  return all().find((c) => c.companion_id === companionId) ?? null;
}

export function getById(id: string): Conversation | null {
  return all().find((c) => c.id === id) ?? null;
}

export function create(input: { userId: string; companionId: string }): Conversation {
  const conversation: Conversation = {
    id: generateId(),
    user_id: input.userId,
    companion_id: input.companionId,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  writeTable("conversations", [...all(), conversation]);
  return conversation;
}

export function getOrCreate(input: { userId: string; companionId: string }): Conversation {
  return getByCompanion(input.companionId) ?? create(input);
}

/** Reassigns a conversation's owner — used to "claim" a guest companion's conversation once its visitor signs up. */
export function reassignOwner(companionId: string, userId: string): void {
  const rows = all();
  const index = rows.findIndex((c) => c.companion_id === companionId);
  if (index === -1) return;
  rows[index] = { ...rows[index], user_id: userId };
  writeTable("conversations", rows);
}

export function touch(id: string): void {
  const rows = all();
  const index = rows.findIndex((c) => c.id === id);
  if (index === -1) return;
  rows[index] = { ...rows[index], updated_at: nowIso() };
  writeTable("conversations", rows);
}

/** Deletes messages for the companion's conversation but keeps the conversation row. */
export function clearMessages(companionId: string): void {
  const conversation = getByCompanion(companionId);
  if (!conversation) return;
  messages.removeByConversation(conversation.id);
}

/** Deletes the conversation (and its messages) for a companion — used on companion delete. */
export function removeByCompanion(companionId: string): void {
  const conversation = getByCompanion(companionId);
  if (conversation) {
    messages.removeByConversation(conversation.id);
  }
  writeTable(
    "conversations",
    all().filter((c) => c.companion_id !== companionId)
  );
}
