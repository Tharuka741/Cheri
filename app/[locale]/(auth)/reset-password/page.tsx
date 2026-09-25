"use client";

import { useState } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/auth/session";

export default function ResetPasswordPage() {
  const t = useTranslations("auth.resetPassword");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    const supabase = getSupabaseClient();
    const origin = window.location.origin;
    // `type` is NOT set here — it comes from the email template itself
    // (the Recovery template hardcodes `&type=recovery` when it appends
    // `{{ .TokenHash }}` to this URL; see the required dashboard template
    // change documented in the migration report). This is only the
    // `{{ .RedirectTo }}` half.
    const redirectParams = new URLSearchParams({ locale });
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${origin}/auth/confirm?${redirectParams.toString()}`,
    });

    // Deliberately doesn't distinguish "no account for that email" from
    // "email sent" in the UI — the same enumeration-safety reasoning as any
    // password-reset flow (Supabase's own resetPasswordForEmail() doesn't
    // error for an unknown email either, for the same reason).
    setSubmitting(false);
    setSent(true);
  }

  if (sent) {
    return (
      <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 text-center sm:p-12">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-1">{t("checkEmailTitle")}</h1>
        <p className="mt-3 text-base text-text-2">{t("checkEmailBody", { email })}</p>
        <Link href="/login" className="mt-6 inline-block font-semibold text-wordmark">
          {t("backToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 sm:p-12">
      <h1 className="font-display text-2xl font-bold tracking-tight text-text-1 sm:text-3xl">{t("title")}</h1>
      <p className="mt-3 text-base text-text-2">{t("subtitle")}</p>

      <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
        <div>
          <label className="text-sm font-semibold text-text-3">{t("emailLabel")}</label>
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-2.5"
          />
        </div>
        <Button type="submit" size="lg" disabled={submitting} className="mt-1 w-full">
          {t("submit")}
        </Button>
        <div className="text-center text-[15px] text-text-5">
          <Link href="/login" className="font-semibold text-wordmark">
            {t("backToLogin")}
          </Link>
        </div>
      </form>
    </div>
  );
}
