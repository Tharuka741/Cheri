import type { Profile } from "@/types/database";
import * as profiles from "@/lib/db/profiles";
import { readTableRaw } from "@/lib/db/storage";

const SESSION_KEY = "cheri:session";
const SESSION_COOKIE = "cheri_session";
const SESSION_EVENT = "cheri:session-changed";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function setCookie(profileId: string | null): void {
  if (!isBrowser()) return;
  if (profileId) {
    document.cookie = `${SESSION_COOKIE}=${profileId}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
  } else {
    document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0`;
  }
}

export function getSessionProfileId(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(SESSION_KEY);
}

// useSyncExternalStore requires getSnapshot to return a referentially stable
// value when nothing has changed (it compares with Object.is) — our db layer
// re-parses JSON from localStorage on every read, which would otherwise hand
// back a new object every call and trigger an infinite re-render loop.
let cacheKey: string | null = null;
let cachedProfile: Profile | null = null;

export function getSession(): Profile | null {
  const id = getSessionProfileId();
  if (!id) {
    cacheKey = null;
    cachedProfile = null;
    return null;
  }

  const key = `${id}|${readTableRaw("profiles")}`;
  if (key !== cacheKey) {
    cacheKey = key;
    cachedProfile = profiles.getById(id);
  }
  return cachedProfile;
}

export function createSession(profile: Profile): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(SESSION_KEY, profile.id);
  setCookie(profile.id);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(SESSION_KEY);
  setCookie(null);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function onSessionChange(callback: () => void): () => void {
  if (!isBrowser()) return () => {};
  window.addEventListener(SESSION_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SESSION_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
