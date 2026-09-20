"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import * as profiles from "@/lib/db/profiles";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { createSession } from "@/lib/auth/session";
import { getPendingCompanion, clearPendingCompanion } from "@/lib/pending-companion";
import { resolveClaimedChatPath } from "@/lib/guest";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-[1000px]" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const t = useTranslations("auth.login");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // `next` preserves a deep link (e.g. a Featured Companion selection)
  // across sign-in — set by proxy.ts when it bounces a protected route here.
  // Also forwarded onto the signup link below, so switching forms here
  // doesn't drop it.
  const next = searchParams.get("next");
  const validNext = next && next.startsWith("/") ? next : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const profile = profiles.getByEmail(email.trim());
    if (!profile) {
      setError(t("notFound"));
      return;
    }
    createSession(profile);
    // Any guest-owned preview companion(s) from this browser (Featured
    // Companion previews) become this account's for real, right now. If one
    // duplicates a companion this account already claimed in an earlier
    // session, it's discarded rather than reassigned — survivorByDiscardedId
    // lets us redirect to the survivor instead of a now-deleted companion.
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
    <div className="w-full max-w-[1000px] overflow-hidden rounded-card border border-white/9 bg-surface lg:grid lg:grid-cols-[.9fr_1.1fr]">
      <div className="hidden flex-col justify-between bg-[radial-gradient(500px_400px_at_20%_10%,rgba(160,50,232,.34),transparent_70%),linear-gradient(180deg,rgba(255,46,147,.12),transparent)] p-10 lg:flex">
        <Logo size={72} wordmarkClassName="text-4xl" priority />
        <div>
          <div className="font-display text-[34px] font-bold leading-tight tracking-tight text-text-1">
            {t("panelTitle")}
          </div>
          <p className="mt-3.5 text-base leading-relaxed text-text-2">{t("panelBody")}</p>
        </div>
        <div className="font-mono text-[11px] font-semibold tracking-[0.18em] text-text-5">
          18+ ADULT COMPANIONSHIP
        </div>
      </div>

      <div className="p-8 sm:p-14">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">{t("title")}</h1>
        <p className="mt-3 text-base text-text-2">{t("subtitle")}</p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4.5">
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
            <div className="flex justify-between">
              <label className="text-sm font-semibold text-text-3">{t("passwordLabel")}</label>
              <span className="text-sm font-semibold text-wordmark">{t("forgot")}</span>
            </div>
            <Input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-2.5"
            />
          </div>

          {error && <p className="text-sm text-danger-menu">{error}</p>}

          <Button type="submit" size="lg" className="mt-1.5 w-full">
            {t("submit")}
          </Button>
          <div className="text-center text-[15px] text-text-5">
            {t("noAccount")}{" "}
            <Link
              href={validNext ? `/signup?next=${encodeURIComponent(validNext)}` : "/signup"}
              className="font-semibold text-wordmark"
            >
              {t("createOne")}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
