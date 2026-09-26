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
