"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getPersonalities, getPersonality } from "@/lib/personalities";
import { getFeaturedCompanions, getHeroSlides } from "@/lib/featured-companions";
import type { PersonalityId } from "@/types/database";
import type { AppLocale } from "@/lib/i18n/config";
import { FeaturedCompanionCard } from "@/components/ui/featured-companion-card";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SLIDE_INTERVAL_MS = 4200;

export default function ExplorePage() {
  const t = useTranslations("explore");
  const locale = useLocale() as AppLocale;
  const [filter, setFilter] = useState<PersonalityId | "all">("all");
  const [query, setQuery] = useState("");
  const [slide, setSlide] = useState(0);

  const heroSlides = useMemo(() => getHeroSlides(locale), [locale]);
  const featuredCompanions = useMemo(() => getFeaturedCompanions(locale), [locale]);
  const personalities = useMemo(() => getPersonalities(locale), [locale]);

  useEffect(() => {
    const id = setInterval(() => setSlide((s) => (s + 1) % heroSlides.length), SLIDE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [heroSlides.length]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return featuredCompanions.filter((c) => {
      const matchesFilter = filter === "all" || c.personality === filter;
      const matchesQuery =
        !q || c.name.toLowerCase().includes(q) || c.tag.toLowerCase().includes(q) || c.greeting.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [featuredCompanions, filter, query]);

  return (
    <div className="animate-fade-in px-4 py-5 sm:px-7 sm:py-5">
      {/* Featured banner — fixed-height crossfade carousel, auto-advances.
          264px mobile / 250px sm+ is the settled middle ground between "too
          thin to show the photo" and "crowds out the roster below" — design
          new hero photography to this container height (see the README's
          image-spec note for the recommended source aspect ratio/resolution,
          since width is fluid and object-cover crops it per viewport). */}
      <div className="relative h-[264px] overflow-hidden rounded-[22px] bg-[#140C1A] sm:h-[250px]">
        {heroSlides.map((s, i) => {
          const p = getPersonality(s.personality);
          const active = i === slide;
          return (
            <div
              key={s.id}
              className={cn(
                "absolute inset-0 transition-opacity duration-700",
                active ? "opacity-100" : "pointer-events-none opacity-0"
              )}
            >
              <div className="absolute inset-0 bg-avatar-bg">
                {/* heroImage is deliberately separate from the card's portrait
                    avatar — a portrait stretched across this wide banner
                    looks distorted. null renders a clean gradient-only slide
                    instead; see content/featured-companions/README.md. */}
                {s.heroImage && (
                  <Image
                    src={s.heroImage}
                    alt={s.name}
                    fill
                    sizes="100vw"
                    priority={i === 0}
                    className="object-cover"
                  />
                )}
              </div>
              {/* Scrim is confined to where the text actually sits — bottom
                  band on mobile, left band on desktop — and fades to fully
                  transparent well before the far edge, so most of the photo
                  reads at full, untinted color instead of being washed out
                  edge-to-edge. */}
              <div
                className="absolute inset-0 sm:hidden"
                style={{
                  background: `linear-gradient(0deg,rgba(8,5,10,.85) 0%,${p.gradient[0]}4d 40%,transparent 72%)`,
                }}
              />
              <div
                className="absolute inset-0 hidden sm:block"
                style={{
                  background: `linear-gradient(90deg,rgba(8,5,10,.82) 0%,${p.gradient[0]}59 26%,transparent 56%)`,
                }}
              />

              <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2 sm:inset-x-auto sm:left-11 sm:top-0 sm:bottom-0 sm:max-w-[480px] sm:justify-center sm:gap-0">
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cherry/50 bg-[rgba(8,5,10,.6)] px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FF8FC4] sm:px-3.5 sm:text-[11px] sm:tracking-[0.16em]">
                  <span className="h-1.5 w-1.5 animate-breathe rounded-full bg-cherry" />
                  {s.tag}
                </span>
                <div className="hidden font-mono text-xs font-semibold uppercase tracking-[0.3em] text-[#D9C9DF] sm:mt-2 sm:block">
                  {t("heroEyebrow")}
                </div>
                <h1
                  className="font-display text-[32px] font-bold leading-none tracking-tight text-text-1 sm:mt-1 sm:text-[46px] sm:leading-[0.95]"
                  style={{ textShadow: "0 0 44px rgba(255,46,147,.55)" }}
                >
                  {s.name}
                </h1>
                <p className="max-w-[420px] text-[13px] leading-snug text-[#D5C7DB] sm:mt-2 sm:text-[16px]">
                  {s.greeting}
                </p>
                <Link
                  href={`/companions/${s.id}`}
                  className={cn(buttonClasses("primary"), "mt-1 w-fit px-6.5 py-3 text-sm sm:mt-3 sm:px-7 sm:py-3")}
                >
                  {s.heroCta ?? t("heroCta")}
                </Link>
              </div>
            </div>
          );
        })}

        {/* Mobile controls: dots only, top-right */}
        <div className="absolute right-3.5 top-3.5 flex items-center gap-1.5 sm:hidden">
          {heroSlides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={s.name}
              onClick={() => setSlide(i)}
              className={cn(
                "h-1 rounded-full transition-all",
                i === slide ? "w-5 bg-text-1" : "w-1 bg-white/30"
              )}
            />
          ))}
        </div>

        {/* Desktop controls: dots + arrows, bottom-right */}
        <div className="absolute bottom-[30px] right-9 hidden items-center gap-5 sm:flex">
          <div className="flex items-center gap-2">
            {heroSlides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.name}
                onClick={() => setSlide(i)}
                className={cn(
                  "h-[5px] rounded-full transition-all",
                  i === slide ? "w-7 bg-text-1" : "w-[5px] bg-white/25 hover:bg-white/40"
                )}
              />
            ))}
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              aria-label="Previous"
              onClick={() => setSlide((slide - 1 + heroSlides.length) % heroSlides.length)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/22 bg-[rgba(8,5,10,.45)] text-text-1 backdrop-blur-md hover:bg-white/10"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next"
              onClick={() => setSlide((slide + 1) % heroSlides.length)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/22 bg-[rgba(8,5,10,.45)] text-text-1 backdrop-blur-md hover:bg-white/10"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div className="relative w-full max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-6" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full rounded-full border border-white/10 bg-white/5 py-2.5 pl-10 pr-4.5 text-[15px] text-text-1 placeholder:text-text-6 focus:border-cherry/50 focus:outline-none"
          />
        </div>
        {/* One sideways-scrolling row on phones (it wrapped to three rows);
            bleeds to the screen edges so chips scroll out cleanly. */}
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "shrink-0 rounded-full px-4 py-2.5 text-sm font-medium transition-colors sm:px-5",
              filter === "all" ? "bg-white/10 text-text-1" : "text-text-4 hover:text-text-2"
            )}
          >
            {t("filterAll")}
          </button>
          {personalities.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setFilter(p.id)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2.5 text-sm font-medium transition-colors sm:px-5",
                filter === p.id ? "bg-white/10 text-text-1" : "text-text-4 hover:text-text-2"
              )}
            >
              {p.name.replace(/^The\s+/, "")}
            </button>
          ))}
        </div>
      </div>

      {/* Roster */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-5">
        <Link
          href="/create"
          className="group relative flex flex-col justify-end overflow-hidden rounded-tile border-2 border-cherry/55 shadow-[0_0_0_1px_rgba(255,46,147,.12),0_10px_28px_-10px_rgba(255,46,147,.45)] transition-all duration-300 hover:-translate-y-1 hover:border-cherry hover:shadow-[0_0_0_1px_rgba(255,46,147,.25),0_18px_38px_-10px_rgba(255,46,147,.6)]"
        >
          <Image
            src="/images/image-1.jpg"
            alt=""
            fill
            sizes="(max-width: 1023px) 45vw, 20vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-110"
          />
          {/* Scrim only where the copy sits (bottom) — the badge up top and
              most of the photo stay clear, unlike the old full-tile wash. */}
          <div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(180deg,transparent 0%,transparent 40%,rgba(8,5,10,.92) 100%)",
            }}
          />
          <span className="absolute left-3 top-3 rounded-full bg-cherry px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-white sm:left-3.5 sm:top-3.5 sm:text-[10px]">
            {t("createTileBadge")}
          </span>
          <div className="relative p-3 sm:p-3.5">
            <div
              className="font-display text-base font-bold leading-tight text-text-1 sm:text-lg"
              style={{ textShadow: "0 2px 14px rgba(0,0,0,.85)" }}
            >
              {t("createTileTitle")}
            </div>
            <p
              className="mt-1.5 text-[13px] leading-snug text-[#EADFEA] sm:text-sm"
              style={{ textShadow: "0 1px 10px rgba(0,0,0,.85)" }}
            >
              {t("createTileSubtitle")}
            </p>
            <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full gradient-primary px-3.5 py-2 text-xs font-semibold text-white shadow-cta">
              <PlusIcon className="h-3 w-3" />
              {t("createTileCta")}
            </span>
          </div>
        </Link>

        {visible.map((companion, index) => (
          <FeaturedCompanionCard
            key={companion.id}
            companion={companion}
            originalLabel={t("originalBadge")}
            priority={index === 0}
          />
        ))}
      </div>

      {/* 18+ notice */}
      <div className="mt-6 flex flex-col items-start gap-3.5 rounded-feature border border-cherry/32 bg-cherry/8 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-3.5">
          <div className="shrink-0 rounded-full bg-cherry px-3.5 py-2.5 font-display text-sm font-bold text-white">
            18+
          </div>
          <p className="text-sm leading-relaxed text-[#F0DDE9]">{t("noticeBody")}</p>
        </div>
        <Link href="/terms" className="shrink-0 font-sans text-sm font-semibold text-wordmark">
          {t("readRules")} →
        </Link>
      </div>
    </div>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className={className}>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M20 20l-4.35-4.35" strokeLinecap="round" />
    </svg>
  );
}
