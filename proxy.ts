import createIntlMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routing } from "@/lib/i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

const PROTECTED_PREFIXES = ["/chats", "/discover", "/you", "/create"];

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
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
