"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { useSession } from "@/lib/auth/use-session";
import { getSession } from "@/lib/auth/session";
import * as companionsDb from "@/lib/db/companions";
import { GUEST_USER_ID } from "@/lib/guest";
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

/** A /chats/[id] or /profile/[id] route is reachable signed-out only when
 * that specific companion is the guest-owned preview created for this
 * browser — anyone else's real companion still requires a real session. */
function isGuestOwnedCompanionRoute(pathname: string): boolean {
  const isChatRoute = pathname.startsWith("/chats/");
  const isProfileRoute = pathname.startsWith("/profile/");
  if (!isChatRoute && !isProfileRoute) return false;
  const id = pathname.split("/")[2];
  if (!id) return false;
  return companionsDb.getById(id)?.user_id === GUEST_USER_ID;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  // App-wide, not tied to any one open chat — see lib/chat/use-proactive-messages.ts.
  // No-ops while signed out (profile is null for a guest preview).
  useProactiveMessages(profile?.id);
  // Watches for a companion message arriving while its conversation isn't
  // the one currently open — feeds the notification toast/bell. Also a
  // no-op while signed out.
  useUnreadWatcher(profile?.id, openCompanionIdFor(pathname));

  // Routes a signed-out visitor can use directly: Explore, the create
  // wizard (gated at its own last step rather than the route — see
  // PROGRESS.md), a Featured Companion's resolver (creates a guest-owned
  // preview companion instead of bouncing to login), and that guest
  // companion's own conversation and profile page once it exists.
  const skipAuthGate =
    pathname === "/" ||
    pathname.startsWith("/create") ||
    pathname.startsWith("/companions/") ||
    isGuestOwnedCompanionRoute(pathname);

  useEffect(() => {
    if (skipAuthGate) return;
    // Re-check directly rather than trusting the `profile` closure: on the
    // very first client render after SSR (which always renders signed-out,
    // since localStorage isn't available on the server), this effect can
    // otherwise fire before useSyncExternalStore has resynced to the real
    // client value, causing a false redirect for an actually-signed-in user.
    if (!getSession()) {
      // Match proxy.ts's own edge-level redirect (still the path for /you):
      // preserve where they were headed so login/signup can return them
      // there, now that /chats and /create are no longer edge-protected and
      // some of these redirects happen here instead.
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [profile, router, pathname, skipAuthGate]);

  if (!profile && !skipAuthGate) {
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
