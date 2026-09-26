"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/auth/session";
import { getPendingCompanion, clearPendingCompanion } from "@/lib/pending-companion";
import { AVATAR_OPTIONS } from "@/lib/avatars";

interface ConfirmInterstitialProps {
  tokenHash: string | null;
  type: string | null;
  locale: string;
  next: string | null;
}

type Status = "idle" | "loading" | "error" | "done";

// This route is deliberately NOT under app/[locale]/ (see app/auth/confirm/
// page.tsx's own doc comment) — it can't use next-intl's routing-bound
// translation loading, but it still needs to honor the `locale` query
// param threaded through from wherever the email link was generated
// (/api/auth/signup, /reset-password). A small inline dictionary is the
// pragmatic, scoped way to keep this locale-aware without wiring next-intl
// into a route outside its normal tree.
const STRINGS = {
  en: {
    invalidTitle: "Invalid confirmation link",
    invalidBody:
      "This link is missing required parameters. If you copied it manually, use the original link from your email instead.",
    errorTitle: "Couldn't verify your email",
    errorExpired: "This link has expired. Sign up again to get a new one, or log in if you've already verified.",
    errorGeneric: "This link may have already been used, or is no longer valid.",
    genericFailure: "Something went wrong. Please try again.",
    confirmTitleSignup: "Confirm your email",
    confirmBodySignup: "Click below to finish verifying your email and complete your account.",
    confirmCtaSignup: "Confirm email",
    confirmTitleRecovery: "Confirm password reset",
    confirmBodyRecovery: "Click below to continue resetting your password.",
    confirmCtaRecovery: "Continue",
    confirming: "Confirming…",
  },
  si: {
    invalidTitle: "වලංගු නොවන තහවුරු කිරීමේ සබැඳිය",
    invalidBody:
      "මෙම සබැඳියේ අවශ්‍ය පරාමිතීන් අස්ථානගතව ඇත. ඔබ එය අතින් පිටපත් කළේ නම්, කරුණාකර ඔබේ විද්‍යුත් තැපෑලේ මුල් සබැඳිය භාවිතා කරන්න.",
    errorTitle: "ඔබේ විද්‍යුත් තැපෑල තහවුරු කළ නොහැකි විය",
    errorExpired: "මෙම සබැඳියේ කාලය ඉකුත් වී ඇත. නැවත ලියාපදිංචි වී අලුත් සබැඳියක් ලබාගන්න, නැතහොත් දැනටමත් තහවුරු කර ඇත්නම් පිවිසෙන්න.",
    errorGeneric: "මෙම සබැඳිය දැනටමත් භාවිතා කර ඇති හෝ තවදුරටත් වලංගු නොවේ.",
    genericFailure: "යමක් වැරදුණි. කරුණාකර නැවත උත්සාහ කරන්න.",
    confirmTitleSignup: "ඔබේ විද්‍යුත් තැපෑල තහවුරු කරන්න",
    confirmBodySignup: "ඔබේ විද්‍යුත් තැපෑල තහවුරු කර ගිණුම සම්පූර්ණ කිරීමට පහත ක්ලික් කරන්න.",
    confirmCtaSignup: "විද්‍යුත් තැපෑල තහවුරු කරන්න",
    confirmTitleRecovery: "මුරපදය යළි පිහිටුවීම තහවුරු කරන්න",
    confirmBodyRecovery: "ඔබේ මුරපදය යළි පිහිටුවීම දිගටම කරගෙන යාමට පහත ක්ලික් කරන්න.",
    confirmCtaRecovery: "ඉදිරියට",
    confirming: "තහවුරු කරමින්…",
  },
} as const;

export function ConfirmInterstitial({ tokenHash, type, locale, next }: ConfirmInterstitialProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const t = STRINGS[locale === "si" ? "si" : "en"];
  const isRecovery = type === "recovery";

  if (!tokenHash || !type) {
    return (
      <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-text-1">{t.invalidTitle}</h1>
        <p className="mt-3 text-base text-text-2">{t.invalidBody}</p>
      </div>
    );
  }

  async function handleConfirm() {
    setStatus("loading");
    try {
      const res = await fetch("/api/auth/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_hash: tokenHash, type, locale, next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setErrorMessage(data.error ?? null);
        return;
      }

      // A completed-but-unsigned-up wizard takes priority over the
      // resolved redirect — the same "more specific than next" rule the
      // login page's own pending-companion branch uses. Only meaningful
      // here for type=signup (the response's redirectTo already points at
      // /reset-password/new for type=recovery, where there's no
      // sensible pending-companion redirect to preempt). This is the
      // correct point to create it: the fetch() response above just set
      // the real permanent session's cookies, so the browser Supabase
      // client now has a genuine authenticated session to create under —
      // creating it any earlier (e.g. at signup-submission time) would
      // have had no real account to attach it to yet.
      if (type === "signup") {
        const pending = getPendingCompanion();
        if (pending) {
          try {
            const supabase = getSupabaseClient();
            const {
              data: { user },
            } = await supabase.auth.getUser();
            if (user) {
              const { data: companion, error: companionError } = await supabase
                .from("companions")
                .insert({
                  user_id: user.id,
                  name: pending.name,
                  personality: pending.personality,
                  backstory: pending.backstory,
                  avatar: AVATAR_OPTIONS[pending.avatarIndex],
                })
                .select()
                .single();
              if (!companionError && companion) {
                await supabase.from("conversations").insert({ user_id: user.id, companion_id: companion.id });
                clearPendingCompanion();
                setStatus("done");
                // Hard navigation, not a client router push — see the
                // deliberate reasoning right below for data.redirectTo.
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                window.location.href = `/chats/${companion.id}`;
                return;
              }
            }
          } catch (err) {
            console.error("Pending-companion creation after verification failed:", err);
            // Falls through to the normal redirectTo below — the pending
            // draft stays saved in localStorage for a later retry.
          }
        }
      }

      setStatus("done");
      // Hard navigation, not a client router push — identity just changed
      // (anonymous or nothing -> a real, verified account), so every
      // consumer should re-fetch under the new session (plan §4).
      window.location.href = data.redirectTo;
    } catch {
      setStatus("error");
      setErrorMessage(null);
    }
  }

  if (status === "error") {
    return (
      <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-text-1">{t.errorTitle}</h1>
        <p className="mt-3 text-base text-text-2">
          {errorMessage?.toLowerCase().includes("expired") ? t.errorExpired : errorMessage ?? t.errorGeneric}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-text-1">
        {isRecovery ? t.confirmTitleRecovery : t.confirmTitleSignup}
      </h1>
      <p className="mt-3 text-base text-text-2">{isRecovery ? t.confirmBodyRecovery : t.confirmBodySignup}</p>
      <Button
        type="button"
        size="lg"
        className="mt-6 w-full"
        disabled={status === "loading" || status === "done"}
        onClick={handleConfirm}
      >
        {status === "loading" ? t.confirming : isRecovery ? t.confirmCtaRecovery : t.confirmCtaSignup}
      </Button>
    </div>
  );
}
