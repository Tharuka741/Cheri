"use client";

import { Suspense, useEffect, useMemo, useReducer, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { Link, useRouter, usePathname } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { PersonalityId } from "@/types/database";
import type { AppLocale } from "@/lib/i18n/config";
import { isPersonalityId, getPersonalities } from "@/lib/personalities";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import { savePendingCompanion } from "@/lib/pending-companion";
import { WizardShell } from "@/components/wizard/wizard-shell";
import { PersonalityOptionCard } from "@/components/ui/personality-option-card";
import { PersonalityBadge } from "@/components/ui/personality-badge";
import { Input, Textarea } from "@/components/ui/input";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageGlow } from "@/components/ui/page-glow";

type Step = 1 | 2 | 3 | 4 | "complete";

interface WizardState {
  step: Step;
  name: string;
  personalityId: PersonalityId | null;
  backstory: string;
  avatarIndex: number | null;
  companionId: string | null;
}

type Action =
  | { type: "SET_STEP"; step: Step }
  | { type: "SET_NAME"; name: string }
  | { type: "SET_PERSONALITY"; personalityId: PersonalityId }
  | { type: "SET_BACKSTORY"; backstory: string }
  | { type: "SET_AVATAR"; index: number }
  | { type: "COMPLETE"; companionId: string };

function reducer(state: WizardState, action: Action): WizardState {
  switch (action.type) {
    case "SET_STEP":
      return { ...state, step: action.step };
    case "SET_NAME":
      return { ...state, name: action.name };
    case "SET_PERSONALITY":
      return { ...state, personalityId: action.personalityId };
    case "SET_BACKSTORY":
      return { ...state, backstory: action.backstory };
    case "SET_AVATAR":
      return { ...state, avatarIndex: action.index };
    case "COMPLETE":
      return { ...state, step: "complete", companionId: action.companionId };
    default:
      return state;
  }
}

export default function CreatePage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <CreateWizard />
    </Suspense>
  );
}

function CreateWizard() {
  const t = useTranslations("wizard");
  const tCommon = useTranslations("common");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { profile } = useSession();

  const personalities = useMemo(() => getPersonalities(locale), [locale]);

  const [state, dispatch] = useReducer(reducer, {
    step: 1,
    name: "",
    personalityId: null,
    backstory: "",
    avatarIndex: null,
    companionId: null,
  });
  // Guards handleCreate() against firing twice from a double-click — the
  // Supabase write is a real network round-trip (unlike the old synchronous
  // localStorage write), so there's now a genuine window where a second
  // click before the button visually updates would create a duplicate
  // companion. companionsDb.create() has no dedup check of its own (unlike
  // getOrCreateFromFeatured), so this has to be prevented here.
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const personalityParam = searchParams.get("personality");
    if (personalityParam && isPersonalityId(personalityParam)) {
      dispatch({ type: "SET_PERSONALITY", personalityId: personalityParam });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state.step === "complete") return;
    const search = new URLSearchParams(searchParams.toString());
    search.set("step", String(state.step));
    router.replace(`${pathname}?${search}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.step]);

  function goTo(step: Step) {
    dispatch({ type: "SET_STEP", step });
  }

  async function handleCreate() {
    if (!state.personalityId || state.avatarIndex === null) return;
    if (creating) return;
    setCreating(true);

    // Signed-out users (including an anonymous session — `profile` alone
    // is non-null for a guest previewing a Featured Companion too, but the
    // wizard deliberately does NOT treat that as "signed in enough",
    // unlike Featured Companion preview) can go through the whole wizard,
    // but nothing is actually created until they have a real, permanent
    // account — the wizard's own hook *is* the four steps of
    // personalization the user just did, so the sign-up prompt belongs
    // right here at the end. The selections ride along via pending-
    // companion storage and get turned into the real companion once a
    // real account exists — after email verification completes (see
    // /api/auth/signup, /auth/confirm) if they sign up, or immediately
    // after a successful login if they already had an account (see the
    // login page's own pending-companion branch).
    if (!profile || profile.is_anonymous) {
      savePendingCompanion({
        name: state.name.trim() || "Companion",
        personality: state.personalityId,
        backstory: state.backstory.trim(),
        avatarIndex: state.avatarIndex,
      });
      router.push("/signup");
      return;
    }

    try {
      const companion = await companionsDb.create({
        name: state.name.trim() || "Companion",
        personality: state.personalityId,
        backstory: state.backstory.trim(),
        avatar: AVATAR_OPTIONS[state.avatarIndex],
      });
      await conversationsDb.create({ companionId: companion.id });
      dispatch({ type: "COMPLETE", companionId: companion.id });
    } finally {
      setCreating(false);
    }
  }

  if (state.step === "complete" && state.companionId && state.personalityId) {
    return (
      <div className="relative isolate flex min-h-full items-center justify-center overflow-x-clip p-6">
        {/* overflow-x-clip (not overflow-hidden) so the glow can still extend up behind the header. */}
        <PageGlow className="animate-breathe bg-[radial-gradient(600px_420px_at_50%_20%,rgba(160,50,232,.4),transparent_70%)]" />

        <div className="relative flex flex-col items-center text-center">
          {/* Avatar, with ripples emanating outward and a couple of floating sparkle accents */}
          <div className="relative flex h-[230px] w-[230px] items-center justify-center">
            <span className="absolute inset-0 rounded-full border border-cherry/40 animate-ripple" />
            <span
              className="absolute inset-0 rounded-full border border-violet/40 animate-ripple"
              style={{ animationDelay: "1.4s" }}
            />

            <span
              className="absolute -left-2 top-6 h-2.5 w-2.5 rounded-full bg-sweetheart animate-float"
              style={{ animationDelay: "0.3s" }}
            />
            <span
              className="absolute -right-3 bottom-16 h-2 w-2 rounded-full bg-violet animate-float"
              style={{ animationDelay: "1.1s" }}
            />
            <span
              className="absolute right-4 top-2 h-1.5 w-1.5 rounded-full bg-cherry animate-float"
              style={{ animationDelay: "2s" }}
            />

            <div className="relative flex h-[230px] w-[230px] animate-pop-in items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(255,46,147,.55),rgba(160,50,232,.35))]">
              <div className="relative h-[170px] w-[170px] overflow-hidden rounded-full ring-4 ring-white/10">
                <Image
                  src={AVATAR_OPTIONS[state.avatarIndex ?? 0]}
                  alt={state.name}
                  fill
                  sizes="170px"
                  className="object-cover"
                />
              </div>

              <div
                className="absolute bottom-2 right-2 flex h-11 w-11 animate-pop-in items-center justify-center rounded-full gradient-primary text-white shadow-cta ring-4 ring-canvas"
                style={{ animationDelay: "0.5s" }}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>

          <h1
            className="mt-8 animate-fade-slide-up font-display text-[34px] font-bold leading-tight tracking-tight text-text-1 sm:text-[46px]"
            style={{ animationDelay: "150ms" }}
          >
            Meet {state.name || "your companion"}
          </h1>

          <div className="mt-3 animate-fade-slide-up" style={{ animationDelay: "250ms" }}>
            <PersonalityBadge personality={state.personalityId} className="!px-4 !py-1.5 !text-xs" />
          </div>

          <p
            className="mt-5 max-w-sm animate-fade-slide-up text-lg leading-relaxed text-[#D9CDDE] sm:text-xl"
            style={{ animationDelay: "350ms" }}
          >
            &ldquo;{t("completionQuote")}&rdquo;
          </p>

          <Link
            href={`/chats/${state.companionId}`}
            className={cn(
              buttonClasses("primary", "lg"),
              "mt-9 w-full max-w-xs animate-fade-slide-up transition-transform hover:scale-[1.03] active:scale-[0.98]"
            )}
            style={{ animationDelay: "450ms" }}
          >
            {t("startChatting")}
          </Link>
        </div>
      </div>
    );
  }

  if (state.step === 1) {
    return (
      <WizardShell
        step={1}
        title={t("step1Title")}
        subtitle={t("step1Subtitle")}
        footer={
          <>
            <button
              type="button"
              onClick={() => router.push(profile && !profile.is_anonymous ? "/chats" : "/")}
              className={buttonClasses("text")}
            >
              {tCommon("cancel")}
            </button>
            <Button onClick={() => goTo(2)} disabled={!state.name.trim()}>
              {tCommon("continue")}
            </Button>
          </>
        }
      >
        <Input
          autoFocus
          value={state.name}
          onChange={(e) => dispatch({ type: "SET_NAME", name: e.target.value.slice(0, 24) })}
          placeholder={t("namePlaceholder")}
          className="text-xl font-medium"
        />
        <div className="mt-3 flex items-center justify-between text-sm text-text-7">
          <span>{t("nameHelper")}</span>
          <span>{state.name.length} / 24</span>
        </div>
      </WizardShell>
    );
  }

  if (state.step === 2) {
    return (
      <WizardShell
        step={2}
        title={t("step2Title")}
        subtitle={t("step2Subtitle")}
        footer={
          <>
            <button type="button" onClick={() => goTo(1)} className={buttonClasses("text")}>
              ← {tCommon("back")}
            </button>
            <Button onClick={() => goTo(3)} disabled={!state.personalityId}>
              {tCommon("continue")}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {personalities.map((p) => (
            <PersonalityOptionCard
              key={p.id}
              personality={p}
              selected={state.personalityId === p.id}
              onSelect={() => dispatch({ type: "SET_PERSONALITY", personalityId: p.id })}
            />
          ))}
        </div>
      </WizardShell>
    );
  }

  if (state.step === 3) {
    const suggestions = [t("suggestion1"), t("suggestion2"), t("suggestion3")];
    return (
      <WizardShell
        step={3}
        title={t("step3Title")}
        subtitle={t("step3Subtitle")}
        footer={
          <div className="flex w-full items-center justify-between">
            <button type="button" onClick={() => goTo(2)} className={buttonClasses("text")}>
              ← {tCommon("back")}
            </button>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => goTo(4)} className={buttonClasses("text")}>
                {tCommon("skip")}
              </button>
              <Button onClick={() => goTo(4)}>{tCommon("continue")}</Button>
            </div>
          </div>
        }
      >
        <Textarea
          value={state.backstory}
          onChange={(e) => dispatch({ type: "SET_BACKSTORY", backstory: e.target.value })}
          placeholder={t("backstoryPlaceholder")}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => dispatch({ type: "SET_BACKSTORY", backstory: s })}
              className="rounded-full border border-white/12 px-3.5 py-1.5 text-[13px] font-medium text-text-3"
            >
              {s}
            </button>
          ))}
        </div>
      </WizardShell>
    );
  }

  return (
    <WizardShell
      step={4}
      title={t("step4Title")}
      subtitle={t("step4Subtitle")}
      footer={
        <>
          <button type="button" onClick={() => goTo(3)} className={buttonClasses("text")}>
            ← {tCommon("back")}
          </button>
          <Button onClick={handleCreate} disabled={state.avatarIndex === null || creating}>
            {t("createCta")}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3.5">
        {AVATAR_OPTIONS.map((src, index) => {
          const selected = state.avatarIndex === index;
          return (
            <button
              key={src}
              type="button"
              onClick={() => dispatch({ type: "SET_AVATAR", index })}
              className={cn(
                "relative aspect-square overflow-hidden rounded-tile border",
                selected ? "border-2 border-cherry shadow-[0_0_0_4px_rgba(255,46,147,0.14)]" : "border-white/9"
              )}
            >
              <Image src={src} alt="" fill sizes="(min-width: 1024px) 175px, 30vw" className="object-cover" />
              {selected && (
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full gradient-primary text-white">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </WizardShell>
  );
}
