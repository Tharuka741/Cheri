"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { NavIcon, type NavIconName } from "./nav-icon";
import { SiteMenu, MenuIcon } from "./site-menu";
import { useTotalUnreadCount } from "@/lib/chat/use-total-unread";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; icon: NavIconName; labelKey: "explore" | "create" | "chats" }[] = [
  { href: "/", icon: "explore", labelKey: "explore" },
  { href: "/create", icon: "create", labelKey: "create" },
  { href: "/chats", icon: "chats", labelKey: "chats" },
];

export function BottomTabBar() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const unreadCount = useTotalUnreadCount();
  // Tied to the route it was opened on, so navigating closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const moreRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpenOn(null), []);

  // Where the user just tapped, so the highlight moves there immediately
  // instead of falling back to the current page until the new route
  // renders. Dropped as soon as the route actually changes (adjusting
  // state during render — React's recommended pattern, no effect needed).
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setPendingHref(null);
  }
  const currentPath = pendingHref ?? pathname;

  const itemIndex = ITEMS.findIndex((item) =>
    item.href === "/" ? currentPath === "/" : currentPath === item.href || currentPath.startsWith(`${item.href}/`)
  );
  // While More is open it's the only active item.
  const activeIndex = menuOpen || currentPath.startsWith("/you") ? ITEMS.length : itemIndex;

  return (
    <nav
      className={cn(
        "fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden",
        // Stays above the site menu's blur backdrop while it's open.
        menuOpen ? "z-[102]" : "z-40"
      )}
    >
      <div className="relative mx-auto flex max-w-xl rounded-[30px] border border-white/10 bg-[rgba(30,19,36,0.9)] p-1.5 shadow-[0_10px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
        {/* One highlight pill that slides between items (hidden on pages with no tab). */}
        <span
          aria-hidden
          className="absolute bottom-1.5 left-1.5 top-1.5 rounded-[24px] gradient-primary shadow-[0_6px_20px_rgba(255,46,147,0.35)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{
            width: `calc((100% - 12px) / ${ITEMS.length + 1})`,
            transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
            opacity: activeIndex < 0 ? 0 : 1,
          }}
        />
        {ITEMS.map((item, i) => {
          const active = activeIndex === i;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setPendingHref(item.href)}
              aria-current={active ? "page" : undefined}
              className={tabClasses(active)}
            >
              <span className="relative">
                <NavIcon name={item.icon} stroke="currentColor" className="h-6 w-6" />
                {item.icon === "chats" && unreadCount > 0 && (
                  <span
                    className={cn(
                      "absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full ring-2",
                      active ? "bg-white ring-cherry" : "gradient-primary ring-[rgba(30,19,36,0.9)]"
                    )}
                  />
                )}
              </span>
              <span className="max-w-full truncate leading-none">{t(item.labelKey)}</span>
            </Link>
          );
        })}
        {/* "More" replaces the old avatar chip — You/Settings/Sign out now live in its menu. */}
        <button
          ref={moreRef}
          type="button"
          onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
          aria-expanded={menuOpen}
          className={tabClasses(activeIndex === ITEMS.length)}
        >
          <MenuIcon name="more" className="h-6 w-6" />
          <span className="max-w-full truncate leading-none">{t("more")}</span>
        </button>
      </div>
      <SiteMenu
        variant="sheet"
        open={menuOpen}
        onClose={closeMenu}
        anchorRef={moreRef}
        triggerRef={moreRef}
        onNavigateTo={setPendingHref}
      />
    </nav>
  );
}

function tabClasses(active: boolean) {
  return cn(
    "relative z-10 flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[24px] px-1 py-2.5 font-sans text-[12.5px] transition-colors duration-200",
    active ? "font-semibold text-white" : "font-medium text-text-5 active:text-text-2"
  );
}
