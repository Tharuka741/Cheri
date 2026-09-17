import { Link } from "@/lib/i18n/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PERSONALITIES } from "@/lib/personalities";
import { PersonalityCard } from "@/components/ui/personality-card";
import { FeatureIcon } from "@/components/marketing/feature-icon";
import { buttonClasses } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";

export const metadata: Metadata = {
  title: "Chèri — Someone who gets you",
  description:
    "Create an AI companion who talks the way you do — in English, Sinhala, or both. Built in Sri Lanka, for Sri Lanka. 18+.",
  openGraph: {
    title: "Chèri — Someone who gets you",
    description: "An 18+ AI companionship platform, bilingual English/Sinhala.",
    type: "website",
  },
};

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");

  const features: { key: "scratch" | "language" | "private"; index: 1 | 2 | 3; gradient: [string, string] }[] = [
    { key: "scratch", index: 1, gradient: ["#FF1F8F", "#C232C8"] },
    { key: "language", index: 2, gradient: ["#A032E8", "#5E2BD6"] },
    { key: "private", index: 3, gradient: ["#FF6FA8", "#A032E8"] },
  ];

  const steps = ["step1", "step2", "step3", "step4"] as const;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-[radial-gradient(900px_520px_at_78%_-8%,rgba(160,50,232,.34),transparent_65%),radial-gradient(700px_420px_at_4%_12%,rgba(255,31,143,.18),transparent_60%)] px-6 py-16 md:px-14 md:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_.95fr] lg:gap-16">
          <div>
            <div className="inline-flex items-center gap-3 rounded-full border border-cherry/50 bg-cherry/10 px-4 py-2 font-mono text-xs font-semibold tracking-[0.16em] text-[#FF7FBB]">
              {t("hero.badge")}
            </div>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[0.98] tracking-tight text-text-1 sm:text-6xl lg:text-7xl">
              {t("hero.titleLine1")}
              <br />
              {t("hero.titleLine2")}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-text-2 sm:text-xl">
              {t("hero.subtitle")}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link href="/signup" className={buttonClasses("primary", "lg")}>
                {t("hero.primaryCta")}
              </Link>
              <Link href="#personalities" className={buttonClasses("secondary", "lg")}>
                {t("hero.secondaryCta")}
              </Link>
            </div>
            <p className="mt-7 text-sm text-text-6">{t("hero.finePrint")}</p>
          </div>

          <div className="mx-auto w-full max-w-[372px] rounded-frame bg-[linear-gradient(150deg,rgba(255,46,147,.5),rgba(155,54,232,.35))] p-3 shadow-preview">
            <div className="overflow-hidden rounded-[34px] bg-surface-deep">
              <div className="flex items-center gap-3 border-b border-white/7 bg-violet/16 px-[18px] py-4 backdrop-blur-xl">
                <Avatar ring size={44} />
                <div>
                  <div className="text-[17px] font-semibold text-text-1">{t("hero.previewName")}</div>
                  <div className="mt-0.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#FF7FBB]">
                    {t("hero.previewTag")}
                  </div>
                </div>
              </div>
              <div className="flex min-h-[300px] flex-col gap-3.5 px-[18px] py-6">
                <div className="self-end max-w-[76%] rounded-[22px_22px_6px_22px] bg-[linear-gradient(120deg,#FF2E93,#C232C8)] px-[17px] py-3 text-[15px] leading-snug text-white">
                  {t("hero.previewUser")}
                </div>
                <div className="self-start max-w-[80%] rounded-[22px_22px_22px_6px] border border-white/7 bg-white/7 px-[17px] py-3 text-[15px] leading-snug text-text-1/90">
                  {t("hero.previewReply")}
                </div>
                <div className="flex w-fit items-center gap-1.5 self-start rounded-[22px_22px_22px_6px] border border-white/7 bg-white/7 px-4.5 py-3.5">
                  <span className="h-[7px] w-[7px] rounded-full bg-sweetheart" />
                  <span className="h-[7px] w-[7px] rounded-full bg-sweetheart/60" />
                  <span className="h-[7px] w-[7px] rounded-full bg-sweetheart/30" />
                </div>
              </div>
              <div className="px-[18px] pb-5">
                <div className="flex items-center justify-between rounded-full border border-white/12 bg-white/4 px-[18px] py-3.5 text-[15px] text-text-7">
                  <span>{t("hero.previewPlaceholder")}</span>
                  <span className="h-8 w-8 rounded-full gradient-ring" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* What Chèri is */}
      <section className="border-t border-white/7 px-6 py-16 md:px-14 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">
            {t("whatIs.title")}
          </h2>
          <div className="mt-9 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {features.map((f) => (
              <div key={f.key} className="rounded-feature border border-white/8 bg-white/[0.03] p-8">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-icon"
                  style={{ backgroundImage: `linear-gradient(140deg, ${f.gradient[0]}, ${f.gradient[1]})` }}
                >
                  <FeatureIcon name={f.key} />
                </div>
                <div className="mt-5 font-display text-xl font-semibold text-text-1">
                  {t(`whatIs.card${f.index}Title`)}
                </div>
                <p className="mt-3 text-base leading-relaxed text-text-2">
                  {t(`whatIs.card${f.index}Body`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Six personalities */}
      <section
        id="personalities"
        className="border-t border-white/7 bg-[radial-gradient(800px_420px_at_50%_0%,rgba(155,54,232,.16),transparent_70%)] px-6 py-16 md:px-14 md:py-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">
                {t("personalities.title")}
              </h2>
              <p className="mt-3 max-w-md text-lg text-text-2">{t("personalities.subtitle")}</p>
            </div>
            <Link href="/signup" className="font-sans text-[15px] font-semibold text-wordmark">
              {t("personalities.browseAll")}
            </Link>
          </div>
          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PERSONALITIES.map((p) => (
              <PersonalityCard key={p.id} personality={p} featured={p.id === "sweetheart"} href="/signup" />
            ))}
          </div>
        </div>
      </section>

      {/* Four steps */}
      <section className="border-t border-white/7 px-6 py-16 md:px-14 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">
            {t("steps.title")}
          </h2>
          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step} className="overflow-hidden rounded-tile border border-white/8 bg-white/[0.03]">
                <div
                  className="flex h-[180px] items-center justify-center text-center font-mono text-[11px] leading-relaxed text-text-6"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(135deg,#1A1020 0 8px,#221429 8px 16px)",
                  }}
                >
                  screenshot
                </div>
                <div className="p-5">
                  <div className="font-display text-lg font-semibold text-text-1">{t(`steps.${step}Title`)}</div>
                  <div className="mt-1.5 text-sm text-text-5">{t(`steps.${step}Body`)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 18+ notice */}
      <section className="px-6 pb-16 md:px-14">
        <div className="mx-auto flex max-w-6xl items-center gap-7 rounded-feature border border-cherry/32 bg-cherry/8 p-8">
          <div className="shrink-0 rounded-full bg-cherry px-4.5 py-3 font-display text-base font-bold text-white">
            18+
          </div>
          <p className="text-base leading-relaxed text-[#F0DDE9]">{t("notice18.body")}</p>
        </div>
      </section>
    </div>
  );
}
