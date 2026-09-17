"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { useTransition } from "react";
import { changeLocale } from "@/lib/i18n/locale-client";
import type { AppLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export function LanguageToggle({ compact = true, className }: { compact?: boolean; className?: string }) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  function select(next: AppLocale) {
    if (next === locale || pending) return;
    startTransition(() => changeLocale(next, router, pathname));
  }

  return (
    <div
      className={cn(
        "flex rounded-full border border-white/8 bg-white/6 font-sans font-semibold",
        compact ? "p-1 text-[13px]" : "p-1",
        className
      )}
    >
      <button
        type="button"
        onClick={() => select("en")}
        className={cn(
          "rounded-full px-4 py-2 transition-colors",
          locale === "en" ? "bg-cherry text-white" : "text-text-4"
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => select("si")}
        className={cn(
          "rounded-full px-4 py-2 font-sinhala transition-colors",
          locale === "si" ? "bg-cherry text-white" : "text-text-4"
        )}
      >
        සිංහල
      </button>
    </div>
  );
}
