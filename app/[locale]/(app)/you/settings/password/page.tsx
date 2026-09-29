"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { useSession } from "@/lib/auth/use-session";
import { getBrowserClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Method = "password" | "email_link";
type Status = "idle" | "submitting" | "success";

/**
 * Settings → Change password. Accounts with a password confirm the current
 * one (checked server-side by /api/account/password). Google-only accounts
 * have no password to confirm, so they get the reset-password email, which
 * lets them set one; the same email is the "forgot current password" path.
 */
export default function ChangePasswordPage() {
  const t = useTranslations("settings.changePassword");
  const locale = useLocale();
  const { profile } = useSession();
  const [method, setMethod] = useState<Method | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        if (cancelled) return;
        const hasPassword = (data.user?.identities ?? []).some((i) => i.provider === "email");
        setMethod(hasPassword ? "password" : "email_link");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!profile || profile.is_anonymous || !method) return <div className="p-8" />;

  function messageFor(code: string | undefined): string {
    switch (code) {
      case "wrong_password":
        return t("errorWrongPassword");
      case "too_short":
        return t("errorTooShort");
      case "same_password":
        return t("errorSamePassword");
      case "weak_password":
        return t("errorWeak");
      case "rate_limited":
        return t("errorRateLimited");
      default:
        return t("errorGeneric");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (next.length < 8) return setError(t("errorTooShort"));
    if (next !== confirm) return setError(t("errorMismatch"));

    setStatus("submitting");
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { signedOut?: boolean };
        if (data.signedOut) {
          // Supabase ended every session (see the route's fallback), so this
          // browser has to sign in again with the new password.
          window.location.href = locale === "si" ? "/si/login" : "/login";
          return;
        }
        setStatus("success");
        setCurrent("");
        setNext("");
        setConfirm("");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { code?: string };
      setError(messageFor(data.code));
    } catch {
      setError(t("errorGeneric"));
    }
    setStatus("idle");
  }

  async function sendResetEmail() {
    if (!profile?.email) return;
    setSendingEmail(true);
    await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: profile.email, locale }),
    }).catch(() => {});
    setSendingEmail(false);
    setEmailSent(true);
  }

  const emailSentNote = emailSent && (
    <p className="mt-4 text-[15px] text-text-2">{t("emailSent", { email: profile.email ?? "" })}</p>
  );

  return (
    <div className="mx-auto max-w-[720px] px-4 py-5 sm:px-10 sm:py-7">
      <div className="rounded-card border border-white/9 bg-surface p-5 sm:p-10">
        <Link href="/you/settings" className="text-sm font-semibold text-text-5">
          ‹ {t("back")}
        </Link>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-text-1">{t("title")}</h1>

        {method === "email_link" ? (
          <>
            <p className="mt-3 text-base text-text-2">{t("googleOnly")}</p>
            {emailSent ? (
              emailSentNote
            ) : (
              <Button size="lg" className="mt-6" disabled={sendingEmail} onClick={sendResetEmail}>
                {sendingEmail ? t("sendingLink") : t("sendLink")}
              </Button>
            )}
          </>
        ) : status === "success" ? (
          <p className="mt-4 text-[15px] text-text-2">{t("success")}</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
            <div>
              <label htmlFor="current-password" className="text-sm font-semibold text-text-3">
                {t("currentLabel")}
              </label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className="mt-2.5"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="text-sm font-semibold text-text-3">
                {t("newLabel")}
              </label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                placeholder={t("newPlaceholder")}
                className="mt-2.5"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="text-sm font-semibold text-text-3">
                {t("confirmLabel")}
              </label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-2.5"
              />
            </div>
            {error && <p className="text-sm text-danger-menu">{error}</p>}
            <Button type="submit" size="lg" disabled={status === "submitting"} className="mt-1 w-full">
              {t("submit")}
            </Button>
            {emailSent ? (
              emailSentNote
            ) : (
              <button
                type="button"
                onClick={sendResetEmail}
                disabled={sendingEmail}
                aria-busy={sendingEmail}
                className="cursor-pointer text-center text-[15px] font-semibold text-wordmark underline-offset-4 transition-opacity hover:underline hover:opacity-85 disabled:cursor-default disabled:no-underline disabled:opacity-60"
              >
                {sendingEmail ? t("sendingLink") : t("forgot")}
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
