import type { Locale, Profile } from "@/types/database";
import { generateId, nowIso, readTable, writeTable } from "./storage";

function all(): Profile[] {
  return readTable<Profile>("profiles");
}

export function getById(id: string): Profile | null {
  return all().find((p) => p.id === id) ?? null;
}

export function getByEmail(email: string): Profile | null {
  return all().find((p) => p.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export function create(input: {
  email: string;
  ageConfirmed: boolean;
  preferredLanguage?: Locale;
}): Profile {
  const profile: Profile = {
    id: generateId(),
    email: input.email,
    created_at: nowIso(),
    age_confirmed_at: input.ageConfirmed ? nowIso() : null,
    preferred_language: input.preferredLanguage ?? "en",
  };
  writeTable("profiles", [...all(), profile]);
  return profile;
}

export function update(id: string, patch: Partial<Omit<Profile, "id">>): Profile | null {
  const rows = all();
  const index = rows.findIndex((p) => p.id === id);
  if (index === -1) return null;
  const updated = { ...rows[index], ...patch };
  rows[index] = updated;
  writeTable("profiles", rows);
  return updated;
}
