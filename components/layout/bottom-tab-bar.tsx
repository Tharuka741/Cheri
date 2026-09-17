"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavIcon, type NavIconName } from "./nav-icon";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; icon: NavIconName }[] = [
  { href: "/chats", icon: "chats" },
  { href: "/discover", icon: "discover" },
  { href: "/you", icon: "you" },
];

export function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-4 z-40 flex justify-center lg:hidden">
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[rgba(30,19,36,0.86)] px-4 py-2.5 backdrop-blur-2xl">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-full transition-colors",
                active && "gradient-primary"
              )}
            >
              <NavIcon name={item.icon} stroke={active ? "#ffffff" : "#7E7186"} className="h-5 w-5" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
