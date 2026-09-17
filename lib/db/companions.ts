import type { Companion, PersonalityId } from "@/types/database";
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
}): Companion {
  const companion: Companion = {
    id: generateId(),
    user_id: input.userId,
    name: input.name,
    personality: input.personality,
    backstory: input.backstory,
    avatar: input.avatar,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  writeTable("companions", [...all(), companion]);
  return companion;
}

export function update(id: string, patch: Partial<Omit<Companion, "id">>): Companion | null {
  const rows = all();
  const index = rows.findIndex((c) => c.id === id);
  if (index === -1) return null;
  const updated = { ...rows[index], ...patch, updated_at: nowIso() };
  rows[index] = updated;
  writeTable("companions", rows);
  return updated;
}

export function touch(id: string): void {
  update(id, {});
}

/** Deletes the companion and cascades to its conversation + messages. */
export function removeCascade(id: string): void {
  writeTable(
    "companions",
    all().filter((c) => c.id !== id)
  );
  conversations.removeByCompanion(id);
}
