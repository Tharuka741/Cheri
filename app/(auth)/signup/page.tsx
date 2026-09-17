"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import * as profiles from "@/lib/db/profiles";
import { createSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

export default function SignupPage() {
  const t = useTranslations("auth.signup");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ageConfirmed) return;

    if (profiles.getByEmail(email.trim())) {
      setError(t("alreadyRegistered"));
      return;
    }

    const profile = profiles.create({ email: email.trim(), ageConfirmed: true });
    createSession(profile);
    router.push("/chats");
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
          onClick={() => setAgeConfirmed((v) => !v)}
          className="flex items-start gap-3.5 rounded-menu border border-cherry/32 bg-cherry/7 p-4.5 text-left"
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

        <Button type="submit" size="lg" disabled={!ageConfirmed} className="mt-1 w-full">
          {t("submit")}
        </Button>
        <div className="text-center text-[15px] text-text-5">
          {t("haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-wordmark">
            {t("signIn")}
          </Link>
        </div>
      </form>
    </div>
  );
}
