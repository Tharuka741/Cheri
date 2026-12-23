"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { useSession } from "@/lib/auth/use-session";
import { getSession } from "@/lib/auth/session";
import { useProactiveMessages } from "@/lib/chat/use-proactive-messages";
import { useUnreadWatcher } from "@/lib/chat/use-unread-watcher";
import { useVisualViewport } from "@/lib/use-visual-viewport";
import { TopNav } from "./top-nav";
import { MobileTopBar } from "./mobile-top-bar";
import { BottomTabBar } from "./bottom-tab-bar";
import { NotificationToast } from "./notification-toast";
import { cn } from "@/lib/utils";
import { isLegalPath } from "@/lib/legal";

/** The companion id of the conversation currently open/visible, if any — derived from the route, not tracked separately anywhere. */
function openCompanionIdFor(pathname: string): string | null {
  if (!pathname.startsWith("/chats/")) return null;
  return pathname.split("/")[2] ?? null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const needsAgeConfirmation = profile?.needs_age_confirmation ?? false;
  // Whether the page content has scrolled under the (background-less)
  // headers — they switch their controls to dark pills when it has.
  const [scrolled, setScrolled] = useState(false);

  // App-wide, not tied to any one open chat — see lib/chat/use-proactive-messages.ts.
  // No-ops while signed out (profile is null for a guest preview).
  useProactiveMessages(profile?.id);
  // Watches for a companion message arriving while its conversation isn't
  // the one currently open — feeds the notification toast/bell. Also a
  // no-op while signed out.
  useUnreadWatcher(profile?.id, openCompanionIdFor(pathname));
  // Sizes the shell to the visible screen (above the keyboard on iOS).
  useVisualViewport();

  // Routes usable without ANY session: Explore, the create wizard (gated at
  // its own last step, not the route — see PROGRESS.md and create/page.tsx),
  // the policy pages (terms, privacy, etc. — lib/legal.ts),
  // and a Featured Companion's resolver (which itself establishes a real
  // Supabase Anonymous Sign-in on arrival if none exists yet — see
  // app/[locale]/(app)/companions/[featuredId]/page.tsx).
  //
  // Everything else — including /chats/[id] and /profile/[id] — now needs
  // only the single, uniform "is there any session at all" check below.
  // This is a deliberate simplification from the pre-cutover version of
  // this file, not an oversight: that version did an extra async
  // per-route companionsDb.getById() lookup specifically to decide "is
  // this the visitor's own guest-owned preview companion" against the old
  // GUEST_USER_ID string sentinel. That distinction no longer exists —
  // once a guest previews a Featured Companion, `ensureSession()` has
  // already given them a REAL Supabase Anonymous Sign-in, so `profile` is
  // non-null for them from that point on, same as any permanent account,
  // and the plain `!profile` check below already passes for them without
  // any extra lookup. RLS (not this component) is what actually prevents
  // them from viewing a companion that isn't theirs — see the "not found"
  // handling in the chat/profile pages themselves for that.
  const skipAuthGate =
    pathname === "/" ||
    pathname.startsWith("/create") ||
    pathname.startsWith("/companions/") ||
    // Public so visitors can see the packs; buying needs a real account.
    pathname === "/coins" ||
    isLegalPath(pathname);

  useEffect(() => {
    if (skipAuthGate) return;
    // Re-check directly rather than trusting the `profile` closure: on the
    // very first client render after SSR (which always renders signed-out,
    // since the session cookie isn't read there), this effect can
    // otherwise fire before the client has resynced to the real session,
    // causing a false redirect for an actually-signed-in user.
    let cancelled = false;
    getSession().then((session) => {
      if (cancelled || session) return;
      // Match proxy.ts's own edge-level redirect (still the path for /you):
      // preserve where they were headed so login/signup can return them
      // there, now that /chats and /create are no longer edge-protected and
      // some of these redirects happen here instead.
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    });
    return () => {
      cancelled = true;
    };
  }, [profile, router, pathname, skipAuthGate]);

  // A Google account that left /auth/finish before confirming it's 18+ is
  // sent back there from anywhere in the app, not just the first landing —
  // except the policy pages, which the "One last step" box links to (in a
  // new tab) and which have to be readable before accepting them.
  const holdForAgeConfirmation = needsAgeConfirmation && !isLegalPath(pathname);
  useEffect(() => {
    if (!holdForAgeConfirmation) return;
    const params = new URLSearchParams({ locale, next: pathname });
    window.location.replace(`/auth/finish?${params.toString()}`);
  }, [holdForAgeConfirmation, locale, pathname]);

  if (holdForAgeConfirmation || (!profile && !skipAuthGate)) {
    return <div className="min-h-screen bg-canvas" />;
  }

  // On mobile, an open conversation is its own full-screen destination (like
  // WhatsApp) — no bottom tab bar there; it only reappears once the user
  // backs out to the chat list itself.
  const isChatConversation = pathname.startsWith("/chats/");
  // An open conversation has its own ChatHeader, so neither mobile bar
  // shows there. Everywhere else (including /create) both do.
  const hideMobileChrome = isChatConversation;

  return (
    // Fixed to the visible screen, not `h-screen`: on phones 100vh is the
    // height with the browser's toolbars hidden, so the page ran taller than
    // the screen and an open chat's composer sat below the fold. Top/height
    // follow the visual viewport (lib/use-visual-viewport.ts) so the keyboard
    // doesn't push the chat header off screen either.
    //
    // Being `fixed` makes this a stacking context, so layers that must sit
    // above the nav bars' z-[102] or be compared with them (the site menu,
    // toasts) are rendered inside it — `data-app-shell` is their target.
    <div data-app-shell className="fixed inset-x-0 top-[var(--app-vv-top,0px)] flex h-[var(--app-vh,100dvh)] flex-col overflow-hidden bg-canvas">
      {/* Both headers float over the content (no background of their own);
          the scroll area is padded by their height so nothing starts hidden. */}
      <TopNav scrolled={scrolled} />
      {!hideMobileChrome && <MobileTopBar scrolled={scrolled} />}
      <div
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
        className={cn(
          // --app-header-h: the floating header's height at this breakpoint
          // (0 on mobile where MobileTopBar is hidden). Also read by
          // PageGlow, so background glows can extend up behind the header.
          "min-h-0 flex-1 overflow-y-auto pt-[var(--app-header-h)] lg:pb-0 lg:[--app-header-h:68px]",
          hideMobileChrome
            ? "[--app-header-h:0px]"
            : "[--app-header-h:calc(3.5rem+env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))]"
        )}
      >
        {children}
      </div>
      {!hideMobileChrome && <BottomTabBar />}
      <NotificationToast />
    </div>
  );
}
