import type { AppLocale } from "./config";
import { getSession } from "@/lib/auth/session";
import * as profiles from "@/lib/db/profiles";

interface LocaleRouter {
  replace: (href: string, options?: { locale?: AppLocale }) => void;
}

/**
 * Mirrors the choice onto the signed-in profile (if any), then navigates to
 * the same path under the new locale. The locale-aware router sets the
 * `cheri_locale` cookie itself as part of that navigation (see next-intl's
 * `syncLocaleCookie`) — no manual cookie write needed here.
 */
export function changeLocale(locale: AppLocale, router: LocaleRouter, pathname: string): void {
  const profile = getSession();
  if (profile) {
    profiles.update(profile.id, { preferred_language: locale });
  }

  router.replace(pathname, { locale });
}
