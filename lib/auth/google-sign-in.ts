import { getBrowserClient } from "@/lib/supabase/client";
import { OAUTH_CLAIM_COOKIE, OAUTH_CLAIM_COOKIE_MAX_AGE, OAUTH_CLAIM_COOKIE_PATH } from "./oauth";

interface StartGoogleSignInOptions {
  locale: string;
  next: string | null;
  /** True only when started from /signup with the 18+ box ticked — same client-asserted trust level as the email signup's own `ageConfirmed`. */
  ageConfirmed: boolean;
}

function writeClaimCookie(value: string, maxAge: number) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${OAUTH_CLAIM_COOKIE}=${encodeURIComponent(value)}; Path=${OAUTH_CLAIM_COOKIE_PATH}; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

/**
 * Starts "Continue with Google" (Supabase's standard PKCE OAuth flow). The
 * code exchange, guest-data claim, and profile fix-ups all happen
 * server-side in /auth/callback; this only prepares for the round trip.
 *
 * Guest continuity reuses the existing-account-login claim path unchanged:
 * mint a single-use token while still anonymous, redeem it as the Google
 * account after the exchange. That works identically whether the Google
 * account is brand new or returning, so there's one mechanism, not two.
 *
 * Resolves only on failure — on success the browser is already navigating
 * away to Google.
 */
export async function startGoogleSignIn({ locale, next, ageConfirmed }: StartGoogleSignInOptions): Promise<{ error: string }> {
  const supabase = getBrowserClient();

  // Never carry a stale token from an earlier abandoned attempt.
  writeClaimCookie("", 0);
  const { data: current } = await supabase.auth.getUser();
  if (current.user?.is_anonymous) {
    const { data: token, error: mintError } = await supabase.rpc("begin_guest_claim_for_login");
    if (mintError) {
      console.error("begin_guest_claim_for_login failed:", mintError.message);
    } else if (token) {
      writeClaimCookie(token, OAUTH_CLAIM_COOKIE_MAX_AGE);
    }
  }

  const params = new URLSearchParams({ locale: locale === "si" ? "si" : "en" });
  if (next) params.set("next", next);
  if (ageConfirmed) params.set("age", "1");

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/auth/callback?${params.toString()}` },
  });

  if (error) {
    writeClaimCookie("", 0);
    return { error: error.message };
  }
  // Supabase's client has already started the redirect; keep the caller in
  // its loading state rather than resolving as if something went wrong.
  return new Promise(() => {});
}
