"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "@/components/auth/google-button";
import { getSupabaseClient } from "@/lib/auth/session";
import { resolveClaimedChatPath } from "@/lib/guest";
import { getPendingCompanion, clearPendingCompanion } from "@/lib/pending-companion";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import { AVATAR_OPTIONS } from "@/lib/avatars";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-[1000px]" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const t = useTranslations("auth.login");
  const tGoogle = useTranslations("auth.google");
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invalidCredentials, setInvalidCredentials] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendStatus, setResendStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [submitting, setSubmitting] = useState(false);

  // `next` preserves a deep link (e.g. a Featured Companion selection)
  // across sign-in — set by proxy.ts when it bounces a protected route
  // here. Also forwarded onto the signup link below, so switching forms
  // here doesn't drop it.
  const next = searchParams.get("next");
  const validNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  const signupHref = validNext ? `/signup?next=${encodeURIComponent(validNext)}` : "/signup";
  // Set by /auth/callback when the Google round trip didn't produce a session
  // (consent cancelled, provider error, expired code).
  const oauthError = searchParams.get("oauth_error") === "1";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInvalidCredentials(false);
    setNeedsVerification(false);
    setSubmitting(true);

    const supabase = getSupabaseClient();

    // Existing-account-login guest claim (approved architecture, kept
    // exactly as reviewed — a short-lived, single-use token minted while
    // still authenticated as the CURRENT session, redeemed only after a
    // real signInWithPassword succeeds). Minting always self-scopes to the
    // caller's own session server-side — if there's no session, or it's
    // already a permanent account, the RPC rejects it and this stays null,
    // which is fine, there's nothing to claim in that case.
    let loginClaimToken: string | null = null;
    const { data: preLoginUser } = await supabase.auth.getUser();
    if (preLoginUser.user?.is_anonymous) {
      const { data: token, error: mintError } = await supabase.rpc("begin_guest_claim_for_login");
      if (mintError) {
        console.error("begin_guest_claim_for_login failed:", mintError.message);
      }
      loginClaimToken = token ?? null;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setSubmitting(false);
      if (signInError.code === "email_not_confirmed") {
        setNeedsVerification(true);
      } else {
        // One message for both a wrong password and an unknown email —
        // Supabase deliberately doesn't distinguish them (invalid_credentials).
        setInvalidCredentials(true);
      }
      return;
    }

    let discardMap: Record<string, string> = {};
    if (loginClaimToken) {
      const { data: claimResult, error: claimError } = await supabase.rpc("claim_via_login_token", {
        p_token: loginClaimToken,
      });
      if (claimError) {
        console.error("claim_via_login_token failed:", claimError.message);
      }
      discardMap = (claimResult as { discardMap?: Record<string, string> } | null)?.discardMap ?? {};
    }

    // A completed-but-unsigned-up wizard takes priority over `next` — it's
    // the more specific "what the user was just doing". Only reachable via
    // login (not signup's own equivalent branch) when someone finished the
    // wizard signed out, then chose "sign in" instead of creating a new
    // account — the pending draft is still sitting in localStorage either
    // way.
    const pending = getPendingCompanion();
    if (pending) {
      try {
        const companion = await companionsDb.create({
          name: pending.name,
          personality: pending.personality,
          backstory: pending.backstory,
          avatar: AVATAR_OPTIONS[pending.avatarIndex],
        });
        await conversationsDb.create({ companionId: companion.id });
        clearPendingCompanion();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate hard navigation after an identity change, see below
        window.location.href = `/chats/${companion.id}`;
        return;
      } catch (err) {
        console.error("Pending-companion creation failed:", err);
      }
    }

    // Hard navigation (not router.push) after a real identity change —
    // every consumer should re-fetch under the new session rather than
    // trust anything cached from before.
    window.location.href = resolveClaimedChatPath(validNext ?? "/chats", new Map(Object.entries(discardMap)));
  }

  async function handleResend() {
    setResendStatus("sending");
    const supabase = getSupabaseClient();
    const { error: resendError } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    setResendStatus(resendError ? "idle" : "sent");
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
              <Link
                href={validNext ? `/reset-password?next=${encodeURIComponent(validNext)}` : "/reset-password"}
                className="text-sm font-semibold text-wordmark"
              >
                {t("forgot")}
              </Link>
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

          {invalidCredentials && (
            <p className="text-sm text-danger-menu">
              {t.rich("invalidCredentials", {
                link: (chunks) => (
                  <Link href={signupHref} className="font-semibold text-wordmark underline">
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          )}
          {oauthError && !invalidCredentials && <p className="text-sm text-danger-menu">{tGoogle("error")}</p>}
          {needsVerification && (
            <div className="text-sm text-danger-menu">
              <p>{t("emailNotConfirmed")}</p>
              <button
                type="button"
                onClick={handleResend}
                disabled={resendStatus !== "idle"}
                className="mt-1 font-semibold text-wordmark underline disabled:opacity-60"
              >
                {resendStatus === "sent" ? t("resendSent") : t("resend")}
              </button>
            </div>
          )}

          <Button type="submit" size="lg" className="mt-1.5 w-full" disabled={submitting}>
            {t("submit")}
          </Button>
          <GoogleButton next={validNext} />
          <div className="text-center text-[15px] text-text-5">
            {t("noAccount")}{" "}
            <Link
              href={signupHref}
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
