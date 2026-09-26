import { getBrowserClient } from "@/lib/supabase/client";

/**
 * After an account is deleted: sign this browser out locally (the account
 * no longer exists, so there's nothing to revoke server-side) and remove
 * everything the app keeps in localStorage — all of it lives under the
 * `cheri:` prefix (draft companion, preferences, usage log).
 */
export async function clearLocalAccountData(): Promise<void> {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith("cheri:")) keys.push(key);
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // Storage unavailable — nothing to clear.
  }
  await getBrowserClient()
    .auth.signOut({ scope: "local" })
    .catch(() => {});
}

/** Where to land after deletion: the confirmation page's "deleted" state. */
export function deletedLandingUrl(locale: string): string {
  return `/auth/delete-account?done=1&locale=${locale === "si" ? "si" : "en"}`;
}
