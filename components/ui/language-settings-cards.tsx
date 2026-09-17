"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { useTransition } from "react";
import { changeLocale } from "@/lib/i18n/locale-client";
import type { AppLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export function LanguageSettingsCards() {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("settings");
  const [pending, startTransition] = useTransition();

  function select(next: AppLocale) {
    if (next === locale || pending) return;
    startTransition(() => changeLocale(next, router, pathname));
  }

  const options: { id: AppLocale; title: string; description: string; sinhala?: boolean }[] = [
    {
      id: "en",
      title: "English",
      description: t("languageEnglishDesc"),
    },
    {
      id: "si",
      title: "සිංහල",
      description: t("languageSinhalaDesc"),
      sinhala: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      {options.map((option) => {
        const selected = option.id === locale;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => select(option.id)}
            className={cn(
              "rounded-input border p-5 text-left transition-colors",
              selected ? "border-cherry/50 bg-cherry/10" : "border-white/10 bg-white/[0.03]"
            )}
          >
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  "text-lg font-semibold text-text-1",
                  option.sinhala && "font-sinhala"
                )}
              >
                {option.title}
              </span>
              <span
                className={cn(
                  "flex h-[22px] w-[22px] items-center justify-center rounded-full",
                  selected ? "gradient-primary" : "border-2 border-[#4D3F55]"
                )}
              >
                {selected && (
                  <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="white" strokeWidth={3}>
                    <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
            </div>
            <p
              className={cn(
                "mt-2 text-sm leading-relaxed text-text-4",
                option.sinhala && "font-sinhala"
              )}
            >
              {option.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}
