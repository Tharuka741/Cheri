"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { Logo } from "@/components/ui/logo";
import { useSession } from "@/lib/auth/use-session";
import { NotificationButton } from "./notification-button";
import { CoinBalancePill } from "@/components/coins/coin-balance-pill";
import { navPill, raisedPill } from "./nav-pill";
import { cn } from "@/lib/utils";

/**
 * Mobile/tablet-only top header (TopNav takes over at lg): the logo, plus
 * the notification bell — or a small Sign up pill for signed-out and
 * anonymous visitors, who have no notifications. No background of its own;
 * like TopNav, its controls turn into dark pills once the page scrolls.
 */
export function MobileTopBar({ scrolled = false }: { scrolled?: boolean }) {
  const t = useTranslations("nav");
  const { profile } = useSession();
  const signedIn = !!profile && !profile.is_anonymous;

  return (
    <header className="absolute inset-x-0 top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between px-3 pt-[env(safe-area-inset-top)] lg:hidden">
      <Link href="/" aria-label="Chèri" className={cn("rounded-full py-1 pl-1 pr-3", navPill(scrolled))}>
        <Logo size={40} priority wordmarkClassName="text-[26px]" />
      </Link>
      {signedIn ? (
        <div className="flex items-center gap-2">
          <CoinBalancePill compact className={raisedPill(scrolled)} />
          <NotificationButton compact className={raisedPill(scrolled)} />
        </div>
      ) : (
        <Link
          href="/signup"
          className="rounded-full gradient-primary px-4 py-1.5 font-sans text-[13px] font-semibold text-white shadow-[0_4px_16px_rgba(255,46,147,0.35)]"
        >
          {t("signUp")}
        </Link>
      )}
    </header>
  );
}
