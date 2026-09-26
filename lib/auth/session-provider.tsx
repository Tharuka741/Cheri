"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Profile } from "@/types/database";
import { fetchProfile, getSupabaseClient, signOut as signOutSession } from "./session";

/**
 * Single shared `onAuthStateChange` subscription + profile fetch for the
 * whole app, replacing what used to be a separate one per `useSession()`
 * call site — confirmed via direct investigation that up to 10 independent
 * components (AppShell, TopNav, BottomTabBar, NotificationButton, UserMenu,
 * ChatList, ChatConversationPage, /you, /you/settings, /create) each ran
 * their own subscription + query simultaneously, a real, measured
 * contributor to the redundant-Supabase-calls performance issue (see
 * PROGRESS.md's data-layer-performance section). This is the exact body
 * `useSession()` used to run itself — moved here unchanged, not redesigned
 * — see that file for why it relies solely on `onAuthStateChange` rather
 * than a parallel `getUser()` call.
 */

interface SessionContextValue {
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  // Supabase fires onAuthStateChange for several events that don't represent
  // an actual identity change (INITIAL_SESSION immediately followed by
  // SIGNED_IN, a TOKEN_REFRESHED shortly after, cross-tab BroadcastChannel
  // sync) — each used to trigger its own full fetchProfile() (2 real network
  // calls: getUser() + a profiles SELECT). Measured firing up to 6 times for
  // one sign-in, several of them close enough together to land BEFORE the
  // first fetch had even resolved — so a naive "skip if already fetched"
  // guard isn't enough on its own; a burst of same-identity events needs to
  // coalesce onto one in-flight request, not just avoid re-fetching an
  // already-resolved one. Refs (not state) so both are read synchronously
  // across rapid-fire events in the same tick, without stale-closure risk.
  const fetchedUserIdRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ userId: string; promise: Promise<Profile | null> } | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let cancelled = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        fetchedUserIdRef.current = null;
        inFlightRef.current = null;
        if (!cancelled) {
          setProfile(null);
          setLoading(false);
        }
        return;
      }
      if (fetchedUserIdRef.current === session.user.id) {
        // Already have this identity's profile — this event is a duplicate
        // (or a token refresh) for the same user, not a real change.
        if (!cancelled) setLoading(false);
        return;
      }

      const promise =
        inFlightRef.current?.userId === session.user.id
          ? inFlightRef.current.promise // piggyback on the request already in flight for this identity
          : fetchProfile(session.user.id);
      inFlightRef.current = { userId: session.user.id, promise };

      promise.then((p) => {
        if (cancelled) return;
        if (inFlightRef.current?.promise === promise) inFlightRef.current = null;
        // Only mark this identity as fetched on SUCCESS — if `p` is null
        // (e.g. a transient race where the profiles row isn't written yet
        // right after signup), a later duplicate event for the same user id
        // is allowed to retry rather than being skipped forever.
        if (p) fetchedUserIdRef.current = session.user.id;
        setProfile(p);
        setLoading(false);
      });
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  // Memoized so a re-render of this provider for any reason other than a
  // genuine profile/loading change doesn't hand every consumer a new object
  // identity (defensive — in practice this provider only re-renders from
  // its own state changes above, but this keeps that guarantee explicit).
  const value = useMemo<SessionContextValue>(
    () => ({ profile, loading, signOut: signOutSession }),
    [profile, loading]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionContext(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSessionContext (via useSession()) must be used within a SessionProvider.");
  }
  return ctx;
}
