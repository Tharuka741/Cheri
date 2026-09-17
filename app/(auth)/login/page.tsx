"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import * as profiles from "@/lib/db/profiles";
import { createSession } from "@/lib/auth/session";

export default function LoginPage() {
  const t = useTranslations("auth.login");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const profile = profiles.getByEmail(email.trim());
    if (!profile) {
      setError(t("notFound"));
      return;
    }
    createSession(profile);
    router.push("/chats");
  }

  return (
    <div className="w-full max-w-[1000px] overflow-hidden rounded-card border border-white/9 bg-surface lg:grid lg:grid-cols-[.9fr_1.1fr]">
      <div className="hidden flex-col justify-between bg-[radial-gradient(500px_400px_at_20%_10%,rgba(160,50,232,.34),transparent_70%),linear-gradient(180deg,rgba(255,46,147,.12),transparent)] p-10 lg:flex">
        <Logo size={36} />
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
            <Link href="/signup" className="font-semibold text-wordmark">
              {t("createOne")}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
