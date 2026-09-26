"use client";
/* eslint-disable @next/next/no-location-assign-relative-destination -- every navigation here follows an identity change (new session, or a sign-out) and is deliberately a hard one so all state re-fetches, same as login/confirm */

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/auth/session";
import { getPendingCompanion, clearPendingCompanion } from "@/lib/pending-companion";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { cn } from "@/lib/utils";

interface OAuthFinishProps {
  locale: "en" | "si";
  next: string;
}

type Status = "checking" | "needsAge" | "saving" | "error";

// Outside next-intl's tree (see app/auth/finish/page.tsx) — same small
// inline dictionary approach as ConfirmInterstitial.
const STRINGS = {
  en: {
    title: "One last step",
    body: "Chèri is for adults only. Please confirm your age to finish signing in.",
    ageConfirm: "I confirm I am 18 years of age or older, and I accept the",
    terms: "Terms",
    and: "and",
    privacy: "Privacy Policy",
    ageRequired: "Please tick the box above to confirm you're 18 or older, then continue.",
    continue: "Continue",
    signOut: "I'm under 18 — sign out",
    finishing: "Signing you in…",
    error: "Something went wrong. Please try again.",
  },
  si: {
    title: "අවසාන පියවර",
    body: "Chèri වැඩිහිටියන් සඳහා පමණි. පිවිසීම සම්පූර්ණ කිරීමට කරුණාකර ඔබේ වයස තහවුරු කරන්න.",
    ageConfirm: "මට වයස අවුරුදු 18 හෝ ඊට වැඩි බව තහවුරු කරමි, තවද මම එකඟ වෙමි",
    terms: "නියම",
    and: "සහ",
    privacy: "පෞද්ගලිකත්ව ප්‍රතිපත්තිය",
    ageRequired: "ඔබට වයස අවුරුදු 18 හෝ ඊට වැඩි බව තහවුරු කිරීමට ඉහත කොටුව සලකුණු කර, පසුව ඉදිරියට යන්න.",
    continue: "ඉදිරියට",
    signOut: "මට වයස 18ට අඩුයි — ඉවත් වන්න",
    finishing: "පිවිසෙමින්…",
    error: "යමක් වැරදුණි. කරුණාකර නැවත උත්සාහ කරන්න.",
  },
} as const;

export function OAuthFinish({ locale, next }: OAuthFinishProps) {
  const t = STRINGS[locale];
  const localePrefix = locale === "si" ? "/si" : "";
  const [status, setStatus] = useState<Status>("checking");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [showAgeRequired, setShowAgeRequired] = useState(false);
  const startedRef = useRef(false);

  // Hard navigation, not a router push — identity just changed, so every
  // consumer should re-fetch under the new session (same as login/confirm).
  async function complete(userId: string) {
    const pending = getPendingCompanion();
    if (pending) {
      try {
        const supabase = getSupabaseClient();
        const { data: companion, error: companionError } = await supabase
          .from("companions")
          .insert({
            user_id: userId,
            name: pending.name,
            personality: pending.personality,
            backstory: pending.backstory,
            avatar: AVATAR_OPTIONS[pending.avatarIndex],
          })
          .select()
          .single();
        if (!companionError && companion) {
          await supabase.from("conversations").insert({ user_id: userId, companion_id: companion.id });
          clearPendingCompanion();
          window.location.href = `${localePrefix}/chats/${companion.id}`;
          return;
        }
      } catch (err) {
        console.error("Pending-companion creation after Google sign-in failed:", err);
      }
    }
    window.location.href = `${localePrefix}${next}`;
  }

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    (async () => {
      const supabase = getSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || user.is_anonymous) {
        window.location.href = `${localePrefix}/login`;
        return;
      }
      const { data: profileRow } = await supabase
        .from("profiles")
        .select("age_confirmed_at")
        .eq("id", user.id)
        .maybeSingle();
      if (profileRow?.age_confirmed_at) {
        await complete(user.id);
      } else {
        setStatus("needsAge");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on mount, guarded by startedRef
  }, []);

  async function handleContinue() {
    if (!ageConfirmed) {
      setShowAgeRequired(true);
      return;
    }
    setStatus("saving");
    const supabase = getSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      window.location.href = `${localePrefix}/login`;
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ age_confirmed_at: new Date().toISOString() })
      .eq("id", user.id);
    if (error) {
      console.error("Age confirmation save failed:", error.message);
      setStatus("error");
      return;
    }
    await complete(user.id);
  }

  async function handleSignOut() {
    await getSupabaseClient().auth.signOut();
    window.location.href = `${localePrefix}/`;
  }

  if (status === "checking") {
    return (
      <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 text-center">
        <p className="text-base text-text-2">{t.finishing}</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[480px] rounded-card border border-white/9 bg-surface p-8 sm:p-10">
      <h1 className="font-display text-2xl font-bold tracking-tight text-text-1">{t.title}</h1>
      <p className="mt-3 text-base text-text-2">{t.body}</p>

      <button
        type="button"
        onClick={() => {
          setAgeConfirmed((v) => !v);
          setShowAgeRequired(false);
        }}
        className={cn(
          "mt-6 flex w-full items-start gap-3.5 rounded-menu border bg-cherry/7 p-4.5 text-left transition-colors",
          showAgeRequired ? "border-danger-menu" : "border-cherry/32"
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-check font-bold text-white",
            ageConfirmed ? "gradient-primary" : "border-2 border-white/20"
          )}
        >
          {ageConfirmed && "✓"}
        </span>
        <span className="text-[15px] leading-relaxed text-[#F0DDE9]">
          {t.ageConfirm}{" "}
          <a href={`${localePrefix}/terms`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold text-[#FF7FBB]">
            {t.terms}
          </a>{" "}
          {t.and}{" "}
          <a href={`${localePrefix}/privacy`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold text-[#FF7FBB]">
            {t.privacy}
          </a>
          .
        </span>
      </button>

      {showAgeRequired && (
        <p role="alert" className="mt-3 text-sm text-danger-menu">
          {t.ageRequired}
        </p>
      )}
      {status === "error" && <p className="mt-3 text-sm text-danger-menu">{t.error}</p>}

      <Button type="button" size="lg" className="mt-6 w-full" disabled={status === "saving"} onClick={handleContinue}>
        {status === "saving" ? t.finishing : t.continue}
      </Button>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={status === "saving"}
        className="mt-4 w-full text-center text-sm font-semibold text-text-5 hover:text-text-2"
      >
        {t.signOut}
      </button>
    </div>
  );
}
