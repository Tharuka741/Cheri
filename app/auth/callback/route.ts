import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { resolveClaimedChatPath } from "@/lib/guest";
import { OAUTH_CLAIM_COOKIE, OAUTH_CLAIM_COOKIE_PATH } from "@/lib/auth/oauth";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A Google account created this recently is treated as brand new for the
// one-time preferred_language seed below — handle_new_user() can't know the
// visitor's locale for an OAuth sign-up (there's no signUp() options.data to
// carry it), so it defaults to 'en'.
const NEW_ACCOUNT_WINDOW_MS = 10 * 60 * 1000;

/**
 * Where Supabase sends the browser back after "Continue with Google".
 * Lives under /auth/* (outside app/[locale]/) for the same reason as
 * /auth/confirm — one canonical URL, locale carried as a query param — and
 * is skipped by proxy.ts's intl rewrite accordingly.
 *
 * Sequence:
 *   1. exchangeCodeForSession() — Supabase's standard PKCE exchange; the
 *      code verifier was stored in a cookie by the browser client.
 *   2. If the visitor was anonymous before leaving, redeem the single-use
 *      token from OAUTH_CLAIM_COOKIE via claim_via_login_token() — the same
 *      reviewed function the password login uses. It resolves the source
 *      account from the token row, never from anything this route passes.
 *   3. Profile fix-ups under RLS (own row only): record the 18+ confirmation
 *      if the flow started from /signup with the box ticked, and seed
 *      preferred_language for a brand-new account.
 *   4. Hand off to /auth/finish, which enforces the 18+ gate for accounts
 *      that still lack it and creates any pending wizard companion (both
 *      need the browser — localStorage and user interaction).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const locale = url.searchParams.get("locale") === "si" ? "si" : "en";
  const localePrefix = locale === "si" ? "/si" : "";
  const rawNext = url.searchParams.get("next");
  const next = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/chats";
  const ageConfirmed = url.searchParams.get("age") === "1";

  const cookieStore = await cookies();
  const claimToken = cookieStore.get(OAUTH_CLAIM_COOKIE)?.value ?? null;
  // Single-use either way — clear it before anything can fail.
  cookieStore.set(OAUTH_CLAIM_COOKIE, "", { path: OAUTH_CLAIM_COOKIE_PATH, maxAge: 0 });

  const failure = () => {
    const loginUrl = new URL(`${localePrefix}/login`, origin);
    loginUrl.searchParams.set("oauth_error", "1");
    if (rawNext && next !== "/chats") loginUrl.searchParams.set("next", next);
    return NextResponse.redirect(loginUrl);
  };

  // Google/Supabase report a cancelled consent screen or a provider error as
  // ?error=...&error_description=... with no code.
  if (!code) {
    const providerError = url.searchParams.get("error_description") ?? url.searchParams.get("error");
    if (providerError) console.error("OAuth provider returned an error:", providerError);
    return failure();
  }

  const supabase = await createClient();
  const { data: exchangeData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError || !exchangeData.user) {
    console.error("exchangeCodeForSession failed:", exchangeError?.message);
    return failure();
  }
  const user = exchangeData.user;

  let discardMap: Record<string, string> = {};
  if (claimToken && UUID_PATTERN.test(claimToken)) {
    const { data: claimResult, error: claimError } = await supabase.rpc("claim_via_login_token", {
      p_token: claimToken,
    });
    if (claimError) {
      // Non-fatal, same as the password login: the sign-in itself succeeded,
      // prior guest data just doesn't transfer.
      console.error("claim_via_login_token failed:", claimError.message);
    }
    discardMap = (claimResult as { discardMap?: Record<string, string> } | null)?.discardMap ?? {};
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("age_confirmed_at")
    .eq("id", user.id)
    .maybeSingle();

  const patch: { age_confirmed_at?: string; preferred_language?: string } = {};
  if (ageConfirmed && !profileRow?.age_confirmed_at) patch.age_confirmed_at = new Date().toISOString();
  if (Date.now() - new Date(user.created_at).getTime() < NEW_ACCOUNT_WINDOW_MS) patch.preferred_language = locale;
  if (Object.keys(patch).length > 0) {
    const { error: patchError } = await supabase.from("profiles").update(patch).eq("id", user.id);
    if (patchError) console.error("OAuth profile update failed:", patchError.message);
  }

  const finishUrl = new URL("/auth/finish", origin);
  finishUrl.searchParams.set("locale", locale);
  finishUrl.searchParams.set("next", resolveClaimedChatPath(next, new Map(Object.entries(discardMap))));
  return NextResponse.redirect(finishUrl);
}
