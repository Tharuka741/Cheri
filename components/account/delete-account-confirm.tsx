"use client";

import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { getBrowserClient } from "@/lib/supabase/client";
import { clearLocalAccountData } from "@/lib/account/clear-local";

type Status = "idle" | "loading" | "error" | "done";

// Outside next-intl's tree (see app/auth/delete-account/page.tsx), so a
// small inline dictionary — same approach as ConfirmInterstitial.
const STRINGS = {
  en: {
    confirmTitle: "Delete your account?",
    confirmBody:
      "This permanently deletes your Chèri account, your companions and all your conversations. It can't be undone.",
    confirmCta: "Delete my account",
    deleting: "Deleting…",
    invalidTitle: "This link doesn't work",
    invalidBody: "It may have expired or already been used. You can request a new one from your account page.",
    genericFailure: "Something went wrong. Please try again.",
    doneTitle: "Your account has been deleted",
    doneBody: "Your account, companions and conversations have been permanently deleted.",
    home: "Back to Chèri",
  },
  si: {
    confirmTitle: "ඔබේ ගිණුම මකන්නද?",
    confirmBody: "මෙය ඔබේ Chèri ගිණුම, සහකරුවන් සහ සියලු සංවාද ස්ථිරවම මකා දමයි. එය ආපසු හැරවිය නොහැක.",
    confirmCta: "මගේ ගිණුම මකන්න",
    deleting: "මකමින්…",
    invalidTitle: "මෙම සබැඳිය ක්‍රියා නොකරයි",
    invalidBody: "එය කල් ඉකුත් වී හෝ දැනටමත් භාවිතා කර තිබිය හැක. ඔබේ ගිණුම් පිටුවෙන් අලුත් එකක් ඉල්ලන්න.",
    genericFailure: "යමක් වැරදුණි. කරුණාකර නැවත උත්සාහ කරන්න.",
    doneTitle: "ඔබේ ගිණුම මකා දමා ඇත",
    doneBody: "ඔබේ ගිණුම, සහකරුවන් සහ සංවාද ස්ථිරවම මකා දමා ඇත.",
    home: "Chèri වෙත ආපසු",
  },
} as const;

export function DeleteAccountConfirm({ token, done, locale }: { token: string | null; done: boolean; locale: "en" | "si" }) {
  const t = STRINGS[locale];
  const [status, setStatus] = useState<Status>(done ? "done" : "idle");
  const [failure, setFailure] = useState<"invalid" | "generic" | null>(null);
  const homeHref = locale === "si" ? "/si" : "/";

  async function handleConfirm() {
    if (!token) return;
    setStatus("loading");
    try {
      const res = await fetch("/api/account/delete/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFailure(data.code === "invalid_token" ? "invalid" : "generic");
        setStatus("error");
        return;
      }
      // Sign out + clear local data only if this browser was signed in as
      // the account that was just deleted — not whoever else uses it.
      const {
        data: { session },
      } = await getBrowserClient().auth.getSession();
      if (session?.user.id === data.userId) {
        await clearLocalAccountData();
      }
      setStatus("done");
    } catch {
      setFailure("generic");
      setStatus("error");
    }
  }

  const card = "w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 text-center";

  if (status === "done") {
    return (
      <div className={card}>
        <h1 className="font-display text-2xl font-bold text-text-1">{t.doneTitle}</h1>
        <p className="mt-3 text-base text-text-2">{t.doneBody}</p>
        {/* Plain <a>: a full page load, so nothing from the old session lingers. */}
        <a href={homeHref} className={buttonClasses("primary", "lg", "mt-6 w-full")}>
          {t.home}
        </a>
      </div>
    );
  }

  if (!token || (status === "error" && failure === "invalid")) {
    return (
      <div className={card}>
        <h1 className="font-display text-2xl font-bold text-text-1">{t.invalidTitle}</h1>
        <p className="mt-3 text-base text-text-2">{t.invalidBody}</p>
      </div>
    );
  }

  return (
    <div className={card}>
      <h1 className="font-display text-2xl font-bold text-text-1">{t.confirmTitle}</h1>
      <p className="mt-3 text-base text-text-2">{t.confirmBody}</p>
      {status === "error" && <p className="mt-3 text-sm text-danger-menu">{t.genericFailure}</p>}
      <Button
        type="button"
        size="lg"
        variant="destructive-solid"
        className="mt-6 w-full"
        disabled={status === "loading"}
        onClick={handleConfirm}
      >
        {status === "loading" ? t.deleting : t.confirmCta}
      </Button>
    </div>
  );
}
