"use client";

import { useSessionContext } from "./session-provider";

/**
 * `profile.is_anonymous` distinguishes a guest preview from a permanent
 * account — callers that mean "is there a REAL, permanent account" (e.g.
 * the create wizard) should check `!profile || profile.is_anonymous`, not
 * just `!profile`.
 *
 * As of the redundant-Supabase-calls performance fix, this is a thin
 * `useContext` read — the real `onAuthStateChange` subscription + profile
 * fetch now lives once in `SessionProvider` (`./session-provider.tsx`),
 * shared by every call site instead of each running its own. External
 * shape (`{profile, loading, signOut}`) is unchanged on purpose, so no
 * caller needed to change.
 */
export function useSession() {
  return useSessionContext();
}
