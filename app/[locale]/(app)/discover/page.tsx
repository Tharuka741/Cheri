"use client";

import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { PERSONALITIES } from "@/lib/personalities";
import type { PersonalityId } from "@/types/database";
import { PersonalityDiscoverCard } from "@/components/ui/personality-discover-card";
import { buttonClasses } from "@/components/ui/button";

const TAGS: Partial<Record<PersonalityId, string[]>> = {
  sweetheart: ["Warm", "Affectionate", "Reassuring"],
  companion: ["Easy-going", "Always around"],
};

export default function DiscoverPage() {
  const t = useTranslations("discover");

  return (
    <div className="animate-fade-in px-5 py-7 sm:px-10">
      <h1 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-[40px]">{t("title")}</h1>
      <p className="mt-2 text-base text-text-4">{t("subtitle")}</p>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {PERSONALITIES.map((personality) => (
          <PersonalityDiscoverCard
            key={personality.id}
            personality={personality}
            featured={personality.id === "sweetheart"}
            tags={TAGS[personality.id]}
          />
        ))}
      </div>

      <div className="mt-8 flex flex-col items-start gap-5 rounded-feature border border-white/9 bg-[linear-gradient(90deg,rgba(255,31,143,.14),rgba(160,50,232,.1))] p-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-display text-2xl font-semibold text-text-1">{t("ctaTitle")}</div>
          <p className="mt-1.5 text-base text-text-4">{t("ctaSubtitle")}</p>
        </div>
        <Link href="/create" className={buttonClasses("primary")}>
          {t("ctaButton")}
        </Link>
      </div>
    </div>
  );
}
