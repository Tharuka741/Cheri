"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { getPersonalities } from "@/lib/personalities";
import type { AppLocale } from "@/lib/i18n/config";
import { cn, containsSinhala } from "@/lib/utils";

/**
 * The six personalities. Cycles on its own until the visitor picks one;
 * the orb, glow and sample line all take that personality's colours.
 */
export function PersonalityPicker() {
  const t = useTranslations("landing.personalities");
  const locale = useLocale() as AppLocale;
  const personalities = useMemo(() => getPersonalities(locale), [locale]);
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (
      touched ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = setInterval(
      () => setIndex((i) => (i + 1) % personalities.length),
      3800,
    );
    return () => clearInterval(id);
  }, [touched, personalities.length]);

  const p = personalities[index];
  const [from, to] = p.gradient;

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
      {/* Orb + sample line */}
      <div className="relative mx-auto grid aspect-square w-full max-w-[420px] place-items-center">
        <div
          aria-hidden
          className="absolute inset-[8%] rounded-full opacity-70 blur-3xl transition-[background] duration-1000"
          style={{
            background: `radial-gradient(circle, ${from}, ${to} 55%, transparent 72%)`,
          }}
        />
        <div
          aria-hidden
          className="animate-breathe absolute inset-[18%] rounded-full transition-[background] duration-1000"
          style={{
            background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.35), transparent 34%), linear-gradient(140deg, ${from}, ${to})`,
            boxShadow: `0 40px 120px -30px ${from}, inset 0 -20px 60px rgba(0,0,0,0.35)`,
          }}
        />
        <div className="relative z-10 max-w-[78%] text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/70">
            {t("sample")}
          </p>
          <p
            key={p.id}
            className={cn(
              "animate-fade-slide-up mt-3 font-display text-[22px] font-semibold leading-tight text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.45)] sm:text-[26px]",
              p.quoteLocale === "si" && "font-sinhala",
            )}
          >
            “{p.quote}”
          </p>
        </div>
      </div>

      {/* List */}
      <div>
        <ul
          className="flex flex-col gap-1.5"
          role="listbox"
          aria-label={t("eyebrow")}
        >
          {personalities.map((item, i) => {
            const selected = i === index;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setTouched(true);
                    setIndex(i);
                  }}
                  onMouseEnter={() => {
                    setTouched(true);
                    setIndex(i);
                  }}
                  className={cn(
                    "group flex w-full items-center gap-4 rounded-[18px] border px-4 py-3.5 text-left transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cherry",
                    selected
                      ? "border-white/12 bg-white/6"
                      : "border-transparent hover:bg-white/3",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "size-3 shrink-0 rounded-full transition-transform duration-300",
                      selected && "scale-125",
                    )}
                    style={{
                      background: `linear-gradient(140deg, ${item.gradient[0]}, ${item.gradient[1]})`,
                      boxShadow: selected
                        ? `0 0 16px ${item.gradient[0]}`
                        : undefined,
                    }}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block font-display text-[19px] font-semibold transition-colors sm:text-[21px]",
                        selected
                          ? "text-text-1"
                          : "text-text-6 group-hover:text-text-3",
                        containsSinhala(item.name) && "font-sinhala",
                      )}
                    >
                      {item.name}
                    </span>
                    <span
                      className={cn(
                        "grid font-sans text-[14px] text-text-4 transition-all duration-300",
                        selected
                          ? "mt-1 grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0",
                        containsSinhala(item.tagline) && "font-sinhala",
                      )}
                    >
                      <span className="overflow-hidden">{item.tagline}</span>
                    </span>
                  </span>
                  <span
                    className={cn(
                      "hidden font-mono text-[10.5px] uppercase tracking-[0.14em] transition-opacity sm:block",
                      selected ? "opacity-100" : "opacity-0",
                      containsSinhala(item.traits) &&
                        "font-sinhala normal-case tracking-normal",
                    )}
                    style={{ color: item.tint }}
                  >
                    {item.traits}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <Link
          href={`/create?personality=${p.id}`}
          className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-sans text-[15px] font-semibold text-white transition-[transform,background] duration-500 hover:scale-[1.03] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          style={{
            background: `linear-gradient(90deg, ${from}, ${to})`,
            boxShadow: `0 22px 44px -20px ${from}`,
          }}
        >
          <span className={cn(containsSinhala(p.name) && "font-sinhala")}>
            {t("cta", { name: p.name })}
          </span>
          <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}
