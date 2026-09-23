"use client";

import { useLocale } from "next-intl";
import { getPersonality } from "@/lib/personalities";
import type { PersonalityId } from "@/types/database";
import type { AppLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export function PersonalityBadge({
  personality,
  className,
}: {
  personality: PersonalityId;
  className?: string;
}) {
  const locale = useLocale() as AppLocale;
  const p = getPersonality(personality, locale);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
        className
      )}
      style={{ backgroundColor: `${p.tint}29`, color: p.tint }}
    >
      {p.name.toUpperCase()}
    </span>
  );
}
