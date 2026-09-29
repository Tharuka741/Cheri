import "server-only";

/**
 * Base URL for links in emails the app sends itself. Taken from SITE_URL,
 * never from the request's Host header (which a caller controls — a link
 * built from it could point anywhere). The request origin is only trusted
 * in local development.
 */
export function getSiteUrl(requestOrigin: string): string {
  const configured = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return process.env.NODE_ENV === "development" ? requestOrigin : "https://cheriai.co";
}

/**
 * Base URL for the `redirectTo` / `emailRedirectTo` passed to Supabase Auth
 * (signup confirmation, password reset). Supabase only honours a redirect
 * that matches its Redirect URLs allow list and otherwise silently falls
 * back to the bare Site URL, which the email templates can't append
 * `&token_hash=…` to (the "invalid URL" reset link). The request origin
 * isn't safe to use in production: cheriai.co redirects to www.cheriai.co,
 * so the origin is often www, which isn't on the list. Local development
 * keeps the request origin so links come back to localhost.
 */
export function getAuthRedirectOrigin(requestOrigin: string): string {
  return process.env.NODE_ENV === "development" ? requestOrigin : getSiteUrl(requestOrigin);
}
