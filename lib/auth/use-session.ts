"use client";

import { useEffect, useState } from "react";
import type { Profile } from "@/types/database";
import { fetchProfile, getSupabaseClient, signOut as signOutSession } from "./session";

/**
 * Supabase sessions are inherently async (a JWT verified against Supabase
 * Auth, not a synchronous localStorage read) — this is a genuine rewrite of
 * the old useSyncExternalStore-based hook, not a drop-in swap, per the
 * approved architecture. `profile.is_anonymous` distinguishes a guest
 * preview from a permanent account — callers that mean "is there a REAL,
 * permanent account" (e.g. the create wizard) should check `!profile ||
 * profile.is_anonymous`, not just `!profile`.
 *
 * Relies SOLELY on `onAuthStateChange` — it always fires an `INITIAL_SESSION`
 * event immediately on subscribing, reflecting whatever session already
 * exists (from cookies), then fires again on any real change. This is
 * deliberately NOT paired with a separate, parallel `supabase.auth.getUser()`
 * call the way an earlier version of this hook had: that call is a genuine
 * network round-trip (it re-verifies with the server, unlike reading local
 * session state), and racing it against `onAuthStateChange`'s own initial
 * event had no defined winner — whichever happened to resolve LAST simply
 * overwrote the other's result. In testing, this reproducibility was 100%,
 * not intermittent: a real, verified login consistently still rendered the
 * signed-out UI, confirmed via a real browser end-to-end test, not
 * inferred from code reading alone. `getSession()` in ./session.ts still
 * uses `getUser()` directly — that's intentional and correct there, for
 * genuine one-shot server-revalidation before a redirect decision, not for
 * this hook's continuously-reactive state.
 */
export function useSession() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let cancelled = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        if (!cancelled) {
          setProfile(null);
          setLoading(false);
        }
        return;
      }
      fetchProfile(session.user.id).then((p) => {
        if (!cancelled) {
          setProfile(p);
          setLoading(false);
        }
      });
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return { profile, loading, signOut: signOutSession };
}
