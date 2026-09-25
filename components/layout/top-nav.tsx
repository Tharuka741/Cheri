"use client";

import { Link, usePathname } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { UserMenu } from "./user-menu";
import { NotificationButton } from "./notification-button";
import { NotificationBadge } from "@/components/ui/notification-badge";
import { buttonClasses } from "@/components/ui/button";
import { useSession } from "@/lib/auth/use-session";
import { useTotalUnreadCount } from "@/lib/chat/use-total-unread";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; labelKey: "explore" | "create" | "chats" }[] = [
  { href: "/", labelKey: "explore" },
  { href: "/create", labelKey: "create" },
  { href: "/chats", labelKey: "chats" },
];

export function TopNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { profile } = useSession();
  const unreadCount = useTotalUnreadCount(profile?.id);

  return (
    <header className="hidden shrink-0 grid-cols-[1fr_auto_1fr] items-center glass-panel border-b border-white/7 px-7 py-2.5 lg:grid">
      <Link href="/" className="justify-self-start">
        <Logo size={42} priority />
      </Link>

      <nav className="flex items-center gap-1.5 justify-self-center">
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
        <LanguageToggle />
        {profile && !profile.is_anonymous ? (
          <>
            <NotificationButton />
            <UserMenu profile={profile} />
          </>
        ) : (
          // An anonymous session (a guest previewing a Featured Companion)
          // is intentionally treated the same as no session at all here —
          // it has no email/settings to show, and Log in/Sign up are still
          // exactly the right calls to action (sign up converts the
          // preview into a real account; log in claims it into an
          // existing one). See lib/auth/use-session.ts.
          <>
            <Link href="/login" className="font-sans text-[15px] font-semibold text-text-1">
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
