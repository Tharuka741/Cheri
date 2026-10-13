import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { getFeaturedCompanions } from "@/lib/featured-companions";
import { LEGAL_PAGES } from "@/lib/legal";
import type { AppLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { AmbientBackdrop } from "@/components/landing/ambient-backdrop";
import { LandingHeader } from "@/components/landing/landing-header";
import { HeroChat } from "@/components/landing/hero-chat";
import { Reveal } from "@/components/landing/reveal";
import {
  LanguageDemo,
  MemoryDemo,
  TextsFirstDemo,
} from "@/components/landing/feature-demos";
import { PersonalityPicker } from "@/components/landing/personality-picker";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  return { title: t("metaTitle"), description: t("metaDescription") };
}

const COPYRIGHT_YEAR = new Date().getFullYear();

const primaryCta =
  "gradient-primary inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 font-sans text-[15.5px] font-semibold text-white shadow-cta transition-transform duration-300 hover:scale-[1.04] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const secondaryCta =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/4 px-7 py-4 font-sans text-[15.5px] font-semibold text-text-1 backdrop-blur-md transition-colors duration-300 hover:border-white/25 hover:bg-white/8 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cherry";
const eyebrow =
  "font-mono text-[11.5px] font-semibold uppercase tracking-[0.22em] text-wordmark";
const sectionTitle =
  "font-display text-[clamp(2.1rem,5.2vw,3.6rem)] font-bold leading-[1.02] tracking-[-0.02em] text-text-1 text-balance";

export default async function WelcomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const companions = getFeaturedCompanions(locale as AppLocale);
  const si = locale === "si";

  return (
    <div
      className="landing-motion relative min-h-screen overflow-x-clip font-sans text-text-1"
      // Outfit/Manrope have no Sinhala glyphs: fall through to Noto Sans Sinhala, not the OS font.
      style={
        {
          "--font-display": "var(--font-outfit), var(--font-noto-sinhala)",
          "--font-sans": "var(--font-manrope), var(--font-noto-sinhala)",
        } as React.CSSProperties
      }
    >
      <AmbientBackdrop />
      <LandingHeader />

      <main id="main">
        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="relative mx-auto grid min-h-[100svh] max-w-6xl items-center gap-14 px-4 pb-20 pt-28 sm:px-6 lg:grid-cols-[1.3fr_0.9fr] lg:gap-8 lg:pt-24">
          <div className="text-center lg:text-left">
            <p className={cn(eyebrow, "animate-fade-slide-up")}>
              {t("hero.eyebrow")}
            </p>
            <h1
              className={cn(
                "mt-6 font-display font-bold tracking-[-0.035em] text-text-1",
                si
                  ? "text-[clamp(2.8rem,8vw,5.6rem)] leading-[1.12]"
                  : "text-[clamp(3.4rem,8.4vw,6.6rem)] leading-[0.92]",
              )}
            >
              <span
                className="animate-fade-slide-up block"
                style={{ animationDelay: "80ms" }}
              >
                {t("hero.titleA")}
              </span>
              <span className="text-gradient-cherry animate-shimmer block pb-2 drop-shadow-[0_0_44px_rgba(255,46,147,0.45)]">
                {t("hero.titleB")}
              </span>
            </h1>
            <p
              className="animate-fade-slide-up mx-auto mt-7 max-w-[34rem] text-[17px] leading-relaxed text-text-3 sm:text-[18.5px] lg:mx-0"
              style={{ animationDelay: "220ms" }}
            >
              {t("hero.body")}
            </p>
            <div
              className="animate-fade-slide-up mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
              style={{ animationDelay: "320ms" }}
            >
              <Link href="/create" className={primaryCta}>
                {t("hero.ctaPrimary")}
                <span aria-hidden>→</span>
              </Link>
              <a href="#originals" className={secondaryCta}>
                {t("hero.ctaSecondary")}
              </a>
            </div>
            <p
              className="animate-fade-in mt-6 text-[13px] text-text-7"
              style={{ animationDelay: "500ms" }}
            >
              {t("hero.note")}
            </p>
          </div>

          <div
            className="animate-fade-slide-up relative"
            style={{ animationDelay: "350ms" }}
          >
            <HeroChat />
          </div>

          <a
            href="#originals"
            aria-label={t("hero.scroll")}
            className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-text-7 hover:text-text-3 lg:flex"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.25em]">
              {t("hero.scroll")}
            </span>
            <span className="h-10 w-px overflow-hidden bg-white/10">
              <span className="block h-1/2 w-full bg-wordmark motion-safe:animate-bounce" />
            </span>
          </a>
        </section>

        {/* ── Chèri Originals ──────────────────────────────── */}
        <section
          id="originals"
          className="relative scroll-mt-20 py-20 sm:py-28"
        >
          <Reveal className="mx-auto max-w-6xl px-4 text-center sm:px-6">
            <p className={eyebrow}>{t("originals.eyebrow")}</p>
            <h2 className={cn(sectionTitle, "mx-auto mt-4 max-w-3xl")}>
              {t("originals.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[17px] text-text-4">
              {t("originals.body")}
            </p>
          </Reveal>

          <Reveal delay={120} className="group/marquee relative mt-14">
            <div
              className="overflow-hidden"
              style={{
                maskImage:
                  "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)",
                WebkitMaskImage:
                  "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)",
              }}
            >
              <ul className="animate-marquee flex w-max gap-4 py-6 group-hover/marquee:[animation-play-state:paused] group-focus-within/marquee:[animation-play-state:paused] sm:gap-5">
                {[...companions, ...companions].map((c, i) => (
                  <li key={`${c.id}-${i}`} aria-hidden={i >= companions.length}>
                    <Link
                      href={`/companions/${c.id}`}
                      tabIndex={i >= companions.length ? -1 : undefined}
                      className="group relative block h-[320px] w-[230px] overflow-hidden rounded-[26px] border border-white/8 bg-avatar-bg transition-all duration-500 hover:-translate-y-2 hover:border-cherry/50 hover:shadow-[0_30px_60px_-24px_rgba(255,46,147,0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cherry sm:h-[360px] sm:w-[260px]"
                    >
                      <Image
                        src={c.avatar}
                        alt={c.name}
                        fill
                        sizes="260px"
                        className="object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_38%,rgba(8,5,10,0.94))]" />
                      <div className="absolute inset-x-0 bottom-0 p-5">
                        <span className="inline-block rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-semibold text-white/85 backdrop-blur-md">
                          {c.tag}
                        </span>
                        <p className="mt-2 font-display text-[22px] font-bold leading-tight text-white">
                          {c.name}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-white/70">
                          {c.greeting}
                        </p>
                        <span className="mt-3 inline-flex translate-y-2 items-center gap-1 text-[13px] font-semibold text-wordmark opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                          {t("originals.cta")} →
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>

        {/* ── What makes her different ─────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <Reveal className="max-w-3xl">
            <p className={eyebrow}>{t("features.eyebrow")}</p>
            <h2 className={cn(sectionTitle, "mt-4")}>{t("features.title")}</h2>
          </Reveal>

          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              {
                title: t("features.memoryTitle"),
                body: t("features.memoryBody"),
                demo: <MemoryDemo />,
              },
              {
                title: t("features.langTitle"),
                body: t("features.langBody"),
                demo: <LanguageDemo />,
              },
              {
                title: t("features.firstTitle"),
                body: t("features.firstBody"),
                demo: <TextsFirstDemo />,
              },
            ].map((f, i) => (
              <Reveal key={f.title} delay={i * 120} className="h-full">
                <article className="group relative flex h-full flex-col overflow-hidden rounded-[28px] border border-white/8 bg-white/[0.03] p-6 transition-colors duration-500 hover:border-white/15 sm:p-7">
                  <div className="pointer-events-none absolute -top-24 left-1/2 size-56 -translate-x-1/2 rounded-full bg-cherry/20 opacity-0 blur-3xl transition-opacity duration-700 group-hover:opacity-100" />
                  <div className="relative grid min-h-[190px] place-items-center rounded-[20px] border border-white/6 bg-canvas/60 p-5">
                    {f.demo}
                  </div>
                  <h3 className="relative mt-7 font-display text-[24px] font-semibold text-text-1">
                    {f.title}
                  </h3>
                  <p className="relative mt-2.5 text-[15.5px] leading-relaxed text-text-4">
                    {f.body}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── Personalities ────────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <Reveal className="mx-auto mb-14 max-w-3xl text-center">
            <p className={eyebrow}>{t("personalities.eyebrow")}</p>
            <h2 className={cn(sectionTitle, "mt-4")}>
              {t("personalities.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[17px] text-text-4">
              {t("personalities.body")}
            </p>
          </Reveal>
          <Reveal delay={100}>
            <PersonalityPicker />
          </Reveal>
        </section>

        {/* ── Getting started (a real sequence, hence the numbers) ── */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <Reveal className="max-w-3xl">
            <p className={eyebrow}>{t("steps.eyebrow")}</p>
            <h2 className={cn(sectionTitle, "mt-4")}>{t("steps.title")}</h2>
          </Reveal>
          <div className="relative mt-14">
            <div
              aria-hidden
              className="absolute left-0 right-0 top-[52px] hidden h-px bg-gradient-to-r from-cherry/0 via-cherry/40 to-violet/0 md:block"
            />
            <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8">
              {(["s1", "s2", "s3"] as const).map((s, i) => (
                <Reveal as="li" key={s} delay={i * 140} className="relative">
                  <span
                    className="block font-display text-[104px] font-bold leading-none text-transparent"
                    style={{ WebkitTextStroke: "1.5px rgba(255,79,163,0.55)" }}
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-display text-[23px] font-semibold text-text-1">
                    {t(`steps.${s}Title`)}
                  </h3>
                  <p className="mt-2 max-w-xs text-[15.5px] leading-relaxed text-text-4">
                    {t(`steps.${s}Body`)}
                  </p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Privacy ──────────────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <Reveal>
            <div className="flex flex-col items-start gap-5 rounded-[28px] border border-white/8 bg-white/[0.03] p-7 sm:flex-row sm:items-center sm:gap-7 sm:p-9">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-cherry/12 text-wordmark">
                <svg
                  viewBox="0 0 24 24"
                  className="size-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                </svg>
              </span>
              <div>
                <h3 className="font-display text-[24px] font-semibold text-text-1">
                  {t("privacy.title")}
                </h3>
                <p className="mt-1.5 max-w-2xl text-[15.5px] leading-relaxed text-text-4">
                  {t("privacy.body")}
                </p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ── Final call ───────────────────────────────────── */}
        <section className="relative px-4 pb-28 pt-24 text-center sm:px-6 sm:pt-32">
          <Reveal className="mx-auto max-w-3xl">
            <div className="relative mx-auto grid size-40 place-items-center">
              <span className="animate-ripple absolute inset-0 rounded-full border border-cherry/40" />
              <span
                className="animate-ripple absolute inset-0 rounded-full border border-violet/40"
                style={{ animationDelay: "1.4s" }}
              />
              <span className="animate-breathe absolute inset-6 rounded-full bg-cherry/25 blur-2xl" />
              <Image
                src="/logo-nobg.png"
                alt=""
                width={104}
                height={104}
                className="relative drop-shadow-[0_10px_30px_rgba(255,46,147,0.55)]"
              />
            </div>
            <h2 className={cn(sectionTitle, "mt-8")}>{t("final.title")}</h2>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/create" className={primaryCta}>
                {t("final.ctaPrimary")}
                <span aria-hidden>→</span>
              </Link>
              <Link href="/" className={secondaryCta}>
                {t("final.ctaSecondary")}
              </Link>
            </div>
            <p className="mx-auto mt-8 max-w-md text-[13px] leading-relaxed text-text-7">
              {t("final.ageNote")}
            </p>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-white/6 px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between gap-4 md:justify-start md:gap-6">
            <Logo size={30} wordmarkClassName="text-xl" />
            <LanguageToggle />
          </div>
          {/* Policy names stay English, like the policy pages themselves (§33). */}
          <nav className="flex flex-wrap gap-x-5 gap-y-2" lang="en">
            {LEGAL_PAGES.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                className="text-sm text-text-6 transition-colors hover:text-text-2"
              >
                {p.tab}
              </Link>
            ))}
          </nav>
        </div>
        <p className="mx-auto mt-6 max-w-6xl text-[13px] text-text-8" lang="en">
          © {COPYRIGHT_YEAR} Lif3 Style Solutions LLC. Chèri™. All rights
          reserved.
        </p>
      </footer>
    </div>
  );
}
