import createIntlMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routing } from "@/lib/i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

// /chats, /create, and /companions are no longer edge-protected: a
// signed-out visitor can use the create wizard and meet a Featured
// Companion (as a guest-owned preview) directly. The fine-grained
// distinction — a real /chats/[id] still needs a real session, a
// guest-owned one doesn't — depends on localStorage data the edge can't
// see, so it's enforced client-side in AppShell instead (the same split
// this app already uses for Explore). /you has no guest concept at all and
// stays edge-protected.
const PROTECTED_PREFIXES = ["/you"];

export function proxy(request: NextRequest) {
  const response = intlMiddleware(request);

  // Auth check operates on the locale-stripped path — with `localePrefix:
  // "as-needed"`, English URLs have no prefix to strip in the first place.
  const isSinhala = request.nextUrl.pathname === "/si" || request.nextUrl.pathname.startsWith("/si/");
  const pathname = isSinhala ? request.nextUrl.pathname.slice(3) || "/" : request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !request.cookies.get("cheri_session")?.value) {
    const url = request.nextUrl.clone();
    url.pathname = isSinhala ? "/si/login" : "/login";
    // `pathname` here is already locale-stripped, matching what the
    // locale-aware router in login/signup expects to push back to.
    url.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
