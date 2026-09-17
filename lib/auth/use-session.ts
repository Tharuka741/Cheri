"use client";

import { useCallback, useSyncExternalStore } from "react";
import { clearSession, getSession, onSessionChange } from "./session";

export function useSession() {
  const profile = useSyncExternalStore(
    onSessionChange,
    getSession,
    () => null
  );

  const signOut = useCallback(() => {
    clearSession();
  }, []);

  return { profile, loading: false, signOut };
}
