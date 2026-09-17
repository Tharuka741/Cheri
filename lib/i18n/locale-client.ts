import type { AppLocale } from "./config";
import { localeCookieName } from "./config";
import { getSession } from "@/lib/auth/session";
import * as profiles from "@/lib/db/profiles";

interface RouterLike {
  refresh: () => void;
}

/**
 * Persists the chosen locale (cookie for SSR, mirrored onto the signed-in
 * profile if one exists) and refreshes the router so server components
 * re-render with the new `next-intl` messages.
 */
export function changeLocale(locale: AppLocale, router: RouterLike): void {
  document.cookie = `${localeCookieName}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;

  const profile = getSession();
  if (profile) {
    profiles.update(profile.id, { preferred_language: locale });
  }

  router.refresh();
}
