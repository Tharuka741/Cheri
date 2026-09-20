"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import * as profiles from "@/lib/db/profiles";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { createSession } from "@/lib/auth/session";
import { getPendingCompanion, clearPendingCompanion } from "@/lib/pending-companion";
import { resolveClaimedChatPath } from "@/lib/guest";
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `next` preserves a deep link (e.g. a Featured Companion selection)
  // across sign-up — set by proxy.ts when it bounces a protected route here,
  // or forwarded from the login page's own `next` if the user switched forms.
  const next = searchParams.get("next");
  const validNext = next && next.startsWith("/") ? next : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ageConfirmed) return;

    if (profiles.getByEmail(email.trim())) {
      setError(t("alreadyRegistered"));
      return;
    }

    const profile = profiles.create({ email: email.trim(), ageConfirmed: true });
    createSession(profile);
    // Any guest-owned preview companion(s) from this browser (Featured
    // Companion previews) become this account's for real, right now. A
    // brand-new account can't already own a duplicate, but claimGuestCompanions
    // still returns the (empty) discard map — see the login page for where
    // that actually matters.
    const survivorByDiscardedId = companionsDb.claimGuestCompanions(profile.id);

    // A completed-but-unsigned-up wizard takes priority over `next` — it's
    // the more specific "what the user was just doing".
    const pending = getPendingCompanion();
    if (pending) {
      clearPendingCompanion();
      const companion = companionsDb.create({
        userId: profile.id,
        name: pending.name,
        personality: pending.personality,
        backstory: pending.backstory,
        avatar: AVATAR_OPTIONS[pending.avatarIndex],
      });
      conversationsDb.create({ userId: profile.id, companionId: companion.id });
      router.push(`/chats/${companion.id}`);
      return;
    }

    router.push(resolveClaimedChatPath(validNext ?? "/chats", survivorByDiscardedId));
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
