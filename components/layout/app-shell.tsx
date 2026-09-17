"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { useSession } from "@/lib/auth/use-session";
import { getSession } from "@/lib/auth/session";
import { TopNav } from "./top-nav";
import { BottomTabBar } from "./bottom-tab-bar";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Re-check directly rather than trusting the `profile` closure: on the
    // very first client render after SSR (which always renders signed-out,
    // since localStorage isn't available on the server), this effect can
    // otherwise fire before useSyncExternalStore has resynced to the real
    // client value, causing a false redirect for an actually-signed-in user.
    if (!getSession()) {
      router.replace("/login");
    }
  }, [profile, router]);

  if (!profile) {
    return <div className="min-h-screen bg-canvas" />;
  }

  // The creation wizard is a full-viewport takeover (centered modal on
  // desktop, full-screen on mobile) over a dimmed app, not a page within
  // the persistent nav chrome.
  const isTakeover = pathname.startsWith("/create");
  if (isTakeover) {
    return <div className="min-h-screen bg-canvas">{children}</div>;
  }

  // On mobile, an open conversation is its own full-screen destination (like
  // WhatsApp) — no bottom tab bar there; it only reappears once the user
  // backs out to the chat list itself.
  const isChatConversation = pathname.startsWith("/chats/");

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <TopNav />
      <div className={cn("min-h-0 flex-1 overflow-y-auto lg:pb-0", !isChatConversation && "pb-28")}>
        {children}
      </div>
      {!isChatConversation && <BottomTabBar />}
    </div>
  );
}
