"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { buttonClasses } from "@/components/ui/button";
import { getBrowserClient } from "@/lib/supabase/client";
import { clearLocalAccountData, deletedLandingUrl } from "@/lib/account/clear-local";

const CONFIRM_WORD = "DELETE";

type Method = "password" | "email_link";
type Status = "idle" | "submitting" | "email_sent";

/**
 * Delete-account dialog for /you. Accounts with a password type DELETE and
 * re-enter it; accounts without one (Google sign-in) type DELETE and get
 * an emailed confirmation link. The method shown here is only a UI choice —
 * the server decides for itself from the account's identities.
 */
export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("you.deleteAccount");
  const locale = useLocale();
  const [method, setMethod] = useState<Method | null>(null);
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  // Looked up once when the page mounts (not when the dialog opens), so the
  // right fields are already there by the time it's opened.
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

  if (!open) return null;

  function close() {
    if (status === "submitting") return;
    setTyped("");
    setPassword("");
    setError(null);
    setStatus("idle");
    onClose();
  }

  function messageFor(code: string | undefined): string {
    switch (code) {
      case "wrong_password":
        return t("errorWrongPassword");
      case "rate_limited":
        return t("errorRateLimited");
      case "email_failed":
        return t("errorEmailFailed");
      default:
        return t("errorGeneric");
    }
  }

  async function handleConfirm() {
    if (typed !== CONFIRM_WORD || !method || status !== "idle") return;
    if (method === "password" && !password) return;
    setError(null);
    setStatus("submitting");
    try {
      const res =
        method === "password"
          ? await fetch("/api/account/delete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ password }),
            })
          : await fetch("/api/account/delete/request", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ locale }),
            });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("idle");
        setError(messageFor(data.code));
        return;
      }
      if (method === "email_link") {
        setStatus("email_sent");
        return;
      }
      await clearLocalAccountData();
      // Hard navigation: the identity is gone, nothing cached should survive.
      window.location.href = deletedLandingUrl(locale);
    } catch {
      setStatus("idle");
      setError(t("errorGeneric"));
    }
  }

  const confirmDisabled =
    !method || typed !== CONFIRM_WORD || (method === "password" && !password) || status !== "idle";

  // Portaled to <body>, same reason as ConfirmationDialog.
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-[rgba(6,3,8,0.72)] sm:items-center">
      <div className="w-full animate-sheet-up rounded-t-sheet border border-[rgba(255,107,107,0.45)] bg-[rgba(32,20,38,0.98)] p-6 shadow-modal sm:w-[480px] sm:animate-scale-in sm:rounded-card sm:p-7">
        <div className="mx-auto mb-5 h-[5px] w-11 rounded-full bg-white/16 sm:hidden" />
        <h3 className="font-display text-2xl font-semibold leading-tight text-danger-title">{t("title")}</h3>

        {status === "email_sent" ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-text-2">{t("emailSent")}</p>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={close} className={buttonClasses("secondary", "default", "w-full sm:w-auto")}>
                {t("close")}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-text-2">{t("body")}</p>
            {method === "email_link" && (
              <p className="mt-3 text-[15px] leading-relaxed text-text-2">{t("emailLinkNote")}</p>
            )}

            <div className="mt-4 flex flex-col gap-3">
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={t("typePlaceholder", { word: CONFIRM_WORD })}
                aria-label={t("typePlaceholder", { word: CONFIRM_WORD })}
                autoComplete="off"
              />
              {method === "password" && (
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("passwordPlaceholder")}
                  aria-label={t("passwordPlaceholder")}
                  autoComplete="current-password"
                />
              )}
            </div>

            {error && <p className="mt-3 text-sm text-danger-menu">{error}</p>}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={close}
                disabled={status === "submitting"}
                className={buttonClasses("secondary", "default", "w-full sm:w-auto")}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={confirmDisabled}
                className={buttonClasses("destructive-translucent", "default", "w-full sm:w-auto")}
              >
                {status === "submitting"
                  ? t("working")
                  : method === "email_link"
                    ? t("sendLink")
                    : t("confirm")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
