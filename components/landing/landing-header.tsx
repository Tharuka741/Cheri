"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { cn } from "@/lib/utils";

/** Transparent over the hero; picks up a glass bar once the page scrolls. */
export function LandingHeader() {
  const t = useTranslations("landing.nav");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500",
        "pt-[env(safe-area-inset-top)]",
        scrolled
          ? "border-b border-white/6 bg-canvas/70 backdrop-blur-xl"
          : "border-b border-transparent",
      )}
    >
      <a
        href="#main"
        className="sr-only rounded-full bg-cherry px-4 py-2 font-sans text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        {t("skip")}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6">
        <Link
          href="/welcome"
          aria-label="Chèri"
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cherry"
        >
          <Logo size={36} priority wordmarkClassName="text-[24px]" />
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3">
          <LanguageToggle className="hidden sm:flex" />
          <Link
            href="/login"
            className="hidden rounded-full px-4 py-2.5 font-sans text-sm font-semibold text-text-3 transition-colors hover:text-text-1 sm:block"
          >
            {t("login")}
          </Link>
          <Link
            href="/create"
            className="gradient-primary rounded-full px-4 py-2.5 font-sans text-sm font-semibold text-white shadow-cta transition-transform hover:scale-[1.04] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-5"
          >
            {t("start")}
          </Link>
        </nav>
      </div>
    </header>
  );
}
