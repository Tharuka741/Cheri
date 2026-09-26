"use client";

import { useEffect, useRef } from "react";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { LEGAL_PAGES } from "@/lib/legal";
import { cn } from "@/lib/utils";

const EN_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Title, last-updated date, and the tab links shared by every policy page.
 * English-only on purpose — see lib/legal.ts.
 */
export function LegalHeader() {
  const pathname = usePathname();
  const current = LEGAL_PAGES.find((p) => p.href === pathname) ?? LEGAL_PAGES[0];
  const navRef = useRef<HTMLElement>(null);

  // On narrow screens the tab row scrolls horizontally — keep the active tab
  // centred in it (scrollLeft only, so the page itself never jumps).
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    nav.scrollLeft = active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [current.href]);

  // Formatted by hand rather than Intl so server and client always agree.
  const [year, month, day] = current.lastUpdated.split("-").map(Number);
  const lastUpdated = `${day} ${EN_MONTHS[month - 1]} ${year}`;

  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-text-1 sm:text-5xl">
        {current.title}
      </h1>
      <p className="mt-4 font-sans text-sm font-semibold text-text-2 sm:text-base">
        Last updated: {lastUpdated}
      </p>

      <nav
        ref={navRef}
        aria-label="Policies"
        className="mt-10 flex max-w-full gap-x-7 gap-y-3 overflow-x-auto px-1 pb-1 sm:mt-14 sm:flex-wrap sm:justify-center sm:gap-x-10"
      >
        {LEGAL_PAGES.map((page) => {
          const active = page.href === current.href;
          return (
            <Link
              key={page.href}
              href={page.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 whitespace-nowrap font-sans text-[15px] underline underline-offset-[6px] transition-colors sm:text-lg",
                active
                  ? "font-semibold text-text-1 decoration-cherry decoration-2"
                  : "text-text-7 decoration-text-8/60 hover:text-text-3"
              )}
            >
              {page.tab}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
