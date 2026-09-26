/**
 * Shared between the browser (lib/auth/google-sign-in.ts, which sets it) and
 * the /auth/callback Route Handler (which reads and clears it) — kept in its
 * own dependency-free module so the server route doesn't import any
 * browser-client code just to learn a cookie name.
 *
 * Holds the single-use login_claim_tokens token minted by
 * begin_guest_claim_for_login() while the visitor is still anonymous, across
 * the round trip to Google. A cookie rather than a redirectTo query param so
 * the token never lands in browser history or request logs; scoped to
 * Path=/auth and a 10-minute Max-Age (the token itself expires in 5), and
 * SameSite=Lax is enough because the return from Supabase is a top-level GET
 * navigation.
 */
export const OAUTH_CLAIM_COOKIE = "cheri_oauth_claim";
export const OAUTH_CLAIM_COOKIE_PATH = "/auth";
export const OAUTH_CLAIM_COOKIE_MAX_AGE = 600;
