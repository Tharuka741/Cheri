import type { Profile } from "@/types/database";
import { getBrowserClient } from "@/lib/supabase/client";

/**
 * Real Supabase Auth session, replacing the old plain-cookie/localStorage
 * mock. A "session" here is a genuine Supabase JWT access+refresh token
 * pair in httpOnly, Secure, SameSite=Lax cookies via @supabase/ssr — not a
 * bare, spoofable id. Anonymous sessions (signInAnonymously()) are real
 * sessions too, just flagged is_anonymous — everything here treats them
 * uniformly with permanent accounts; RLS is what actually distinguishes
 * ownership, not anything in this module.
 */

async function fetchProfile(userId: string): Promise<Profile | null> {
  const supabase = getBrowserClient();
  const [{ data: userData }, { data: profileRow }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("preferred_language, age_confirmed_at, email_verified_at, created_at")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  const user = userData.user;
  if (!user || user.id !== userId || !profileRow) return null;

  return {
    id: user.id,
    email: user.email ?? null,
    is_anonymous: user.is_anonymous ?? false,
    created_at: profileRow.created_at,
    age_confirmed_at: profileRow.age_confirmed_at,
    preferred_language: (profileRow.preferred_language ?? "en") as Profile["preferred_language"],
    email_verified_at: profileRow.email_verified_at,
    needs_age_confirmation: !user.is_anonymous && !profileRow.age_confirmed_at,
  };
}

/**
 * One-shot, server-revalidated fetch — use wherever a redirect decision is
 * being made (getUser(), not getSession(), because it actually re-checks
 * with Supabase Auth rather than trusting a possibly-stale local JWT).
 */
export async function getSession(): Promise<Profile | null> {
  const supabase = getBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return fetchProfile(user.id);
}

/**
 * Establishes a real Supabase Anonymous Sign-in if there's no session at
 * all yet — the actual replacement for the old GUEST_USER_ID sentinel.
 * A guest previewing a Featured Companion is, from this call onward, a
 * genuine `auth.users` row with `is_anonymous: true`; RLS treats it
 * identically to a permanent account, no special-casing anywhere else.
 * No-ops (returns the existing profile) if a session — anonymous or
 * permanent — already exists, so this is safe to call defensively from
 * multiple entry points.
 */
export async function ensureSession(): Promise<Profile | null> {
  const existing = await getSession();
  if (existing) return existing;

  const supabase = getBrowserClient();
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    console.error("signInAnonymously failed:", error?.message);
    return null;
  }
  return fetchProfile(data.user.id);
}

export async function signOut(): Promise<void> {
  const supabase = getBrowserClient();
  await supabase.auth.signOut();
}

export { getBrowserClient as getSupabaseClient, fetchProfile };
