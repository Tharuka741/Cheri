"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "@/components/auth/google-button";
import { cn } from "@/lib/utils";

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-[520px]" />}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const t = useTranslations("auth.signup");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  // Set when "Continue with Google" is pressed with the 18+ box unticked —
  // shows the inline prompt and highlights the checkbox until it's ticked.
  const [googleAgeMissing, setGoogleAgeMissing] = useState(false);

  // `next` preserves a deep link (e.g. a Featured Companion selection)
  // across sign-up — set by proxy.ts when it bounces a protected route here,
  // or forwarded from the login page's own `next` if the user switched forms.
  const next = searchParams.get("next");
  const validNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ageConfirmed) return;
    setError(null);
    setSubmitting(true);

    // The browser never calls supabase.auth.signUp() itself — /api/auth/
    // signup makes that call server-side, so it observes the resulting
    // account id directly instead of trusting a client-supplied one, and
    // registers the anonymous->permanent claim ticket via the service-role
    // client (unreachable by any other caller). Nothing is created/claimed
    // yet at this point — that only happens once the email is actually
    // verified (see /auth/confirm), matching "email verification is
    // required to complete the registered-account flow" and "anonymous
    // data remains available through the anonymous session while
    // verification is pending" exactly.
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim(),
        password,
        ageConfirmed: true,
        locale,
        next: validNext,
      }),
    });

    setSubmitting(false);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error === "User already registered" ? t("alreadyRegistered") : data.error);
      return;
    }

    setCheckEmail(true);
  }

  if (checkEmail) {
    return (
      <div className="w-full max-w-[520px] rounded-card border border-white/9 bg-surface p-8 text-center sm:p-12">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-1">{t("checkEmailTitle")}</h1>
        <p className="mt-3 text-base text-text-2">{t("checkEmailBody", { email })}</p>
        <p className="mt-4 text-sm text-text-5">{t("checkEmailAnonymousNote")}</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[520px] rounded-card border border-white/9 bg-surface p-8 sm:p-12">
      <div className="font-mono text-[11px] font-semibold tracking-[0.18em] text-text-5">{t("eyebrow")}</div>
      <h1 className="mt-4.5 font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">
        {t("title")}
      </h1>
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

        <button
          type="button"
          onClick={() => {
            setAgeConfirmed((v) => !v);
            setGoogleAgeMissing(false);
          }}
          className={cn(
            "flex items-start gap-3.5 rounded-menu border bg-cherry/7 p-4.5 text-left transition-colors",
            googleAgeMissing ? "border-danger-menu" : "border-cherry/32"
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
            {t("ageConfirm")} <span className="font-semibold text-[#FF7FBB]">{t("terms")}</span> {t("and")}{" "}
            <span className="font-semibold text-[#FF7FBB]">{t("privacy")}</span>.
          </span>
        </button>

        {error && <p className="text-sm text-danger-menu">{error}</p>}

        <Button type="submit" size="lg" disabled={!ageConfirmed || submitting} className="mt-1 w-full">
          {t("submit")}
        </Button>
        <GoogleButton
          next={validNext}
          ageConfirmed={ageConfirmed}
          ageMissing={googleAgeMissing}
          onAgeMissing={() => setGoogleAgeMissing(true)}
        />
        <div className="text-center text-[15px] text-text-5">
          {t("haveAccount")}{" "}
          <Link
            href={validNext ? `/login?next=${encodeURIComponent(validNext)}` : "/login"}
            className="font-semibold text-wordmark"
          >
            {t("signIn")}
          </Link>
        </div>
      </form>
    </div>
  );
}
