import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routing } from "@/lib/i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

// /chats, /create, and /companions are no longer edge-protected: a
// signed-out visitor can use the create wizard and meet a Featured
// Companion (as a real Supabase Anonymous Sign-in now, not a localStorage
// sentinel). The fine-grained distinction lives client-side in AppShell,
// which — now that anonymous sessions are real — just checks "is there any
// session at all" (see app-shell.tsx). /you has no guest concept at all and
// stays edge-protected.
const PROTECTED_PREFIXES = ["/you"];

// /auth/confirm (and any future /auth/* utility route) deliberately lives
// OUTSIDE app/[locale]/ — one canonical URL regardless of language, locale
// carried as an explicit query param instead of a path prefix, since the
// SAME emailed link has to work no matter which locale the recipient reads
// it in. next-intl's middleware doesn't know that: confirmed directly
// (curl -v showed `x-middleware-rewrite: /en/auth/confirm...`) that it
// unconditionally rewrites any path it doesn't recognize as already
// locale-prefixed by injecting the default locale segment — even under
// `localePrefix: "as-needed"`, which only suppresses that prefix from the
// public-facing URL, not from the internal rewrite target. Since there's
// no app/[locale]/auth/confirm route to rewrite to, that silently 404'd
// the entire email-verification flow. Caught by an actual end-to-end
// browser test, not by any type check or unit test — routed around here by
// skipping the intl rewrite entirely for /auth/*, rather than moving the
// route into the locale tree and losing the one-canonical-URL property.
function isLocaleIndependentAuthRoute(pathname: string): boolean {
  return pathname === "/auth" || pathname.startsWith("/auth/");
}

export async function proxy(request: NextRequest) {
  const intlResponse = isLocaleIndependentAuthRoute(request.nextUrl.pathname)
    ? NextResponse.next({ request })
    : intlMiddleware(request);

  // Auth check operates on the locale-stripped path — with `localePrefix:
  // "as-needed"`, English URLs have no prefix to strip in the first place.
  const isSinhala = request.nextUrl.pathname === "/si" || request.nextUrl.pathname.startsWith("/si/");
  const pathname = isSinhala ? request.nextUrl.pathname.slice(3) || "/" : request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // `/you` is the ONLY edge-protected route left (per §12's redesign —
  // `/chats`, `/create`, `/companions` are gated client-side by AppShell
  // instead). getUser() is a real Supabase Auth network round-trip
  // (~300–450ms measured), so it was previously being paid on EVERY
  // matched request regardless of route, for a result that's discarded
  // unless the path is `/you` — a real, measured contributor to production
  // navigation latency (see PROGRESS.md's chat-responsiveness
  // investigation). No server-side code anywhere else in this app reads
  // Supabase auth cookies or depends on this middleware having refreshed
  // them within the same request (confirmed by direct investigation before
  // this change) — the client's own Supabase browser client independently
  // manages its own token refresh on its own schedule regardless.
  if (!isProtected) {
    return intlResponse;
  }

  // Real session verification, not a cookie-presence check: getUser()
  // revalidates against Supabase Auth rather than trusting a possibly-stale
  // or tampered cookie-decoded session — Supabase's own documented guidance
  // for middleware. This also refreshes the session (writing updated
  // cookies onto `response`) on every matched request, same as Supabase's
  // standard Next.js middleware pattern — now scoped to only the requests
  // that actually need it.
  let response = intlResponse;
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Preserve next-intl's own cookies from its response.
          for (const cookie of intlResponse.cookies.getAll()) {
            response.cookies.set(cookie);
          }
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // /you requires a real, permanent account — an anonymous session doesn't
  // satisfy it (matches the client-side wizard gate's same distinction).
  if (!user || user.is_anonymous) {
    const url = request.nextUrl.clone();
    url.pathname = isSinhala ? "/si/login" : "/login";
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
