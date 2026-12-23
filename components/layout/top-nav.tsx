"use client";

import { useCallback, useRef, useState } from "react";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { UserMenu } from "./user-menu";
import { SiteMenu, MenuIcon } from "./site-menu";
import { NotificationButton } from "./notification-button";
import { CoinBalancePill } from "@/components/coins/coin-balance-pill";
import { NotificationBadge } from "@/components/ui/notification-badge";
import { buttonClasses } from "@/components/ui/button";
import { useSession } from "@/lib/auth/use-session";
import { useTotalUnreadCount } from "@/lib/chat/use-total-unread";
import { cn } from "@/lib/utils";
import { navPill, raisedPill } from "./nav-pill";

const ITEMS: { href: string; labelKey: "explore" | "create" | "chats" }[] = [
  { href: "/", labelKey: "explore" },
  { href: "/create", labelKey: "create" },
  { href: "/chats", labelKey: "chats" },
];

/** `scrolled`: the page has scrolled, so controls get dark pills (see nav-pill.ts). */
export function TopNav({ scrolled = false }: { scrolled?: boolean }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { profile } = useSession();
  const unreadCount = useTotalUnreadCount();
  // Open state is tied to the route it was opened on, so navigating
  // anywhere (menu link, nav link, back button) closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpenOn(null), []);

  return (
    <header
      ref={headerRef}
      className={cn(
        // No background of its own: it floats over the page (AppShell pads
        // the content by this height), and its controls turn into pills once
        // the page scrolls.
        "absolute inset-x-0 top-0 hidden h-[68px] grid-cols-[1fr_auto_1fr] items-center px-7 lg:grid",
        // Stays above the site menu's blur backdrop while it's open.
        menuOpen ? "z-[102]" : "z-30"
      )}
    >
      <div className={cn("flex items-center gap-3 justify-self-start rounded-full py-1 pl-1 pr-4", navPill(scrolled))}>
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
          aria-label={t(menuOpen ? "closeMenu" : "openMenu")}
          aria-expanded={menuOpen}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full transition-colors",
            menuOpen ? "bg-white/14 text-text-1" : "bg-white/7 text-text-3 hover:bg-white/10 hover:text-text-1"
          )}
        >
          <MenuIcon name="sidebar" className="h-5 w-5" />
        </button>
        <Link href="/">
          <Logo size={42} priority />
        </Link>
      </div>
      <SiteMenu variant="side" open={menuOpen} onClose={closeMenu} anchorRef={headerRef} triggerRef={toggleRef} />

      <nav className={cn("flex items-center gap-1.5 justify-self-center rounded-full p-1", navPill(scrolled))}>
        {ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-4 py-2 font-sans text-[15px] transition-colors",
                active ? "bg-white/10 font-semibold text-text-1" : "font-medium text-text-4 hover:text-text-2"
              )}
            >
              {t(item.labelKey)}
              {item.labelKey === "chats" && <NotificationBadge count={unreadCount} />}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-3.5 justify-self-end">
        <LanguageToggle className={raisedPill(scrolled)} />
        {profile && !profile.is_anonymous ? (
          <>
            <CoinBalancePill className={raisedPill(scrolled)} />
            <NotificationButton className={raisedPill(scrolled)} />
            <UserMenu profile={profile} className={raisedPill(scrolled)} />
          </>
        ) : (
          // An anonymous session (a guest previewing a Featured Companion)
          // is intentionally treated the same as no session at all here —
          // it has no email/settings to show, and Log in/Sign up are still
          // exactly the right calls to action (sign up converts the
          // preview into a real account; log in claims it into an
          // existing one). See lib/auth/use-session.ts.
          <>
            <Link
              href="/login"
              className={cn("rounded-full px-4 py-2 font-sans text-[15px] font-semibold text-text-1", navPill(scrolled))}
            >
              {t("logIn")}
            </Link>
            <Link href="/signup" className={buttonClasses("primary", "sm")}>
              {t("signUp")}
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
