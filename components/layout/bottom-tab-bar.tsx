"use client";

import { Link, usePathname } from "@/lib/i18n/navigation";
import { NavIcon, type NavIconName } from "./nav-icon";
import { Avatar } from "@/components/ui/avatar";
import { useSession } from "@/lib/auth/use-session";
import { useTotalUnreadCount } from "@/lib/chat/use-total-unread";
import { initialOf } from "@/lib/utils";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; icon: NavIconName }[] = [
  { href: "/", icon: "explore" },
  { href: "/create", icon: "create" },
  { href: "/chats", icon: "chats" },
];

export function BottomTabBar() {
  const pathname = usePathname();
  const { profile } = useSession();
  const unreadCount = useTotalUnreadCount(profile?.id);

  return (
    <nav className="fixed inset-x-0 bottom-4 z-40 flex justify-center lg:hidden">
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[rgba(30,19,36,0.86)] px-4 py-2.5 backdrop-blur-2xl">
        {ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex h-11 w-11 items-center justify-center rounded-full transition-colors",
                active && "gradient-primary"
              )}
            >
              <NavIcon name={item.icon} stroke={active ? "#ffffff" : "#7E7186"} className="h-5 w-5" />
              {item.icon === "chats" && unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full gradient-primary ring-2 ring-[rgba(30,19,36,0.86)]" />
              )}
            </Link>
          );
        })}
        {profile && !profile.is_anonymous && (
          <Link
            href="/you"
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full transition-colors",
              pathname.startsWith("/you") && "gradient-primary"
            )}
          >
            <Avatar initial={initialOf(profile.email ?? "?")} size={26} ring />
          </Link>
        )}
      </div>
    </nav>
  );
}
