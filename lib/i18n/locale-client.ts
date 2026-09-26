import type { AppLocale } from "./config";
import { getSession, getSupabaseClient } from "@/lib/auth/session";

interface LocaleRouter {
  replace: (href: string, options?: { locale?: AppLocale }) => void;
}

/**
 * Mirrors the choice onto the signed-in profile (if any — including an
 * anonymous session, which has a real `profiles` row too), then navigates
 * to the same path under the new locale. The locale-aware router sets the
 * `cheri_locale` cookie itself as part of that navigation (see next-intl's
 * `syncLocaleCookie`) — no manual cookie write needed here.
 */
export async function changeLocale(locale: AppLocale, router: LocaleRouter, pathname: string): Promise<void> {
  const profile = await getSession();
  if (profile) {
    const supabase = getSupabaseClient();
    await supabase.from("profiles").update({ preferred_language: locale }).eq("id", profile.id);
  }

  router.replace(pathname, { locale });
}
