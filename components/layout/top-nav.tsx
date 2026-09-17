"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { UserMenu } from "./user-menu";
import { NotificationButton } from "./notification-button";
import { useSession } from "@/lib/auth/use-session";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; labelKey: "chats" | "discover" | "you" }[] = [
  { href: "/chats", labelKey: "chats" },
  { href: "/discover", labelKey: "discover" },
  { href: "/you", labelKey: "you" },
];

export function TopNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { profile } = useSession();

  if (!profile) return null;

  return (
    <header className="hidden shrink-0 grid-cols-[1fr_auto_1fr] items-center glass-panel border-b border-white/7 px-8 py-3.5 lg:grid">
      <Link href="/chats" className="justify-self-start">
        <Logo size={34} />
      </Link>

      <nav className="flex items-center gap-1.5 justify-self-center">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-full px-4 py-2 font-sans text-[15px] transition-colors",
                active ? "bg-white/10 font-semibold text-text-1" : "font-medium text-text-4 hover:text-text-2"
              )}
            >
              {t(item.labelKey)}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-3.5 justify-self-end">
        <LanguageToggle />
        <NotificationButton />
        <UserMenu profile={profile} />
      </div>
    </header>
  );
}
