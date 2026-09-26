"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { useSession } from "@/lib/auth/use-session";
import { getSession } from "@/lib/auth/session";
import { useProactiveMessages } from "@/lib/chat/use-proactive-messages";
import { useUnreadWatcher } from "@/lib/chat/use-unread-watcher";
import { TopNav } from "./top-nav";
import { BottomTabBar } from "./bottom-tab-bar";
import { NotificationToast } from "./notification-toast";
import { cn } from "@/lib/utils";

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

  // App-wide, not tied to any one open chat — see lib/chat/use-proactive-messages.ts.
  // No-ops while signed out (profile is null for a guest preview).
  useProactiveMessages(profile?.id);
  // Watches for a companion message arriving while its conversation isn't
  // the one currently open — feeds the notification toast/bell. Also a
  // no-op while signed out.
  useUnreadWatcher(profile?.id, openCompanionIdFor(pathname));

  // Routes usable without ANY session: Explore, the create wizard (gated at
  // its own last step, not the route — see PROGRESS.md and create/page.tsx),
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
    pathname === "/" || pathname.startsWith("/create") || pathname.startsWith("/companions/");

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
  // sent back there from anywhere in the app, not just the first landing.
  useEffect(() => {
    if (!needsAgeConfirmation) return;
    const params = new URLSearchParams({ locale, next: pathname });
    window.location.replace(`/auth/finish?${params.toString()}`);
  }, [needsAgeConfirmation, locale, pathname]);

  if (needsAgeConfirmation || (!profile && !skipAuthGate)) {
    return <div className="min-h-screen bg-canvas" />;
  }

  // On mobile, an open conversation is its own full-screen destination (like
  // WhatsApp) — no bottom tab bar there; it only reappears once the user
  // backs out to the chat list itself.
  const isChatConversation = pathname.startsWith("/chats/");
  // The creation wizard keeps its own centered-modal-on-desktop/full-screen-
  // on-mobile presentation (see WizardShell), but still sits under the
  // persistent TopNav like every other route now — it's no longer a
  // full-viewport takeover. Its own footer (Back/Continue) would collide
  // with the bottom tab bar on mobile, so that stays hidden here too.
  const isCreate = pathname.startsWith("/create");
  const hideBottomTabBar = isChatConversation || isCreate;

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <TopNav />
      <div className={cn("min-h-0 flex-1 overflow-y-auto lg:pb-0", !hideBottomTabBar && "pb-28")}>
        {children}
      </div>
      {!hideBottomTabBar && <BottomTabBar />}
      <NotificationToast />
    </div>
  );
}
