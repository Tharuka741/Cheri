"use client";

import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { buttonClasses } from "@/components/ui/button";

export function MarketingHeader() {
  const t = useTranslations("landing.nav");

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between glass-panel border-b border-white/7 px-6 py-5 md:px-14">
      <Link href="/">
        <Logo size={40} priority />
      </Link>
      <nav className="hidden items-center gap-9 font-sans text-[15px] font-medium text-text-3 md:flex">
        <span>{t("howItWorks")}</span>
        <span>{t("personalities")}</span>
        <span>{t("privacy")}</span>
      </nav>
      <div className="flex items-center gap-4">
        <LanguageToggle className="hidden sm:flex" />
        <Link href="/login" className="hidden font-sans text-[15px] font-semibold text-text-1 sm:block">
          {t("signIn")}
        </Link>
        <Link href="/signup" className={buttonClasses("primary", "sm")}>
          {t("getStarted")}
        </Link>
      </div>
    </header>
  );
}
