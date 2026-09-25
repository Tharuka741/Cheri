"use client";

import { useState } from "react";
import { useRouter } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getSupabaseClient, signOut } from "@/lib/auth/session";

/**
 * Reached only after /auth/confirm's type=recovery verifyOtp() call has
 * already succeeded (see app/api/auth/confirm/route.ts) — the browser
 * already holds a real recovery session's cookies by the time this page
 * loads, which is what makes updateUser({password}) below work without
 * asking for the old password.
 */
export default function ResetPasswordNewPage() {
  const t = useTranslations("auth.resetPasswordNew");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatus("idle");

    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setSubmitting(false);
      setStatus("error");
      return;
    }

    setStatus("success");
    // The recovery session isn't necessarily one we want to leave the user
    // signed into indefinitely from just clicking an email link — sign out
    // and send them to a normal sign-in with the new password, consistent
    // with how password-reset flows conventionally behave.
    await signOut();
    setTimeout(() => {
      router.push("/login");
    }, 1500);
  }

  return (
    <div className="w-full max-w-[440px] rounded-card border border-white/9 bg-surface p-8 sm:p-12">
      <h1 className="font-display text-2xl font-bold tracking-tight text-text-1 sm:text-3xl">{t("title")}</h1>
      <p className="mt-3 text-base text-text-2">{t("subtitle")}</p>

      {status === "success" ? (
        <p className="mt-6 text-[15px] text-text-2">{t("success")}</p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
          <div>
            <label className="text-sm font-semibold text-text-3">{t("passwordLabel")}</label>
            <Input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("passwordPlaceholder")}
              className="mt-2.5"
            />
          </div>
          {status === "error" && <p className="text-sm text-danger-menu">{t("genericError")}</p>}
          <Button type="submit" size="lg" disabled={submitting} className="mt-1 w-full">
            {t("submit")}
          </Button>
        </form>
      )}
    </div>
  );
}
