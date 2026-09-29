"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { useSession } from "@/lib/auth/use-session";
import { LanguageSettingsCards } from "@/components/ui/language-settings-cards";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { getPreferences, setPreferences, type Preferences } from "@/lib/preferences";

export default function SettingsPage() {
  const t = useTranslations("settings");
  const { profile, signOut } = useSession();
  const [prefs, setPrefs] = useState<Preferences>(() => getPreferences());

  // Settings is a permanent-account-only page — an anonymous session has no
  // email/account to show here (same distinction used throughout — see
  // lib/auth/use-session.ts).
  if (!profile || profile.is_anonymous) return <div className="p-8" />;

  function updatePref(patch: Partial<Preferences>) {
    setPrefs(setPreferences(patch));
  }

  async function handleSignOut() {
    await signOut();
    // Hard navigation, not router.push — identity just changed, so every
    // consumer should re-fetch under the signed-out session rather than
    // trust anything cached from before (same deliberate pattern used
    // after every identity transition in this app).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  return (
    <div className="mx-auto max-w-[720px] px-4 py-5 sm:px-10 sm:py-7">
      <div className="rounded-card border border-white/9 bg-surface p-5 sm:p-10">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text-1">{t("title")}</h1>

        <SectionLabel>{t("language")}</SectionLabel>
        <LanguageSettingsCards />
        <p className="mt-3 text-[13px] leading-relaxed text-text-7">{t("languageNote")}</p>

        <SectionLabel>{t("account")}</SectionLabel>
        <div className="rounded-feature border border-white/8 bg-white/[0.03]">
          <AccountRow label={t("accountEmail")} value={profile.email ?? ""} />
          <AccountRow
            label={t("accountAgeConfirmed")}
            value={
              profile.age_confirmed_at
                ? `18+ · ${new Date(profile.age_confirmed_at).toLocaleDateString(undefined, {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}`
                : "—"
            }
          />
          <AccountRow label={t("accountChangePassword")} chevron href="/you/settings/password" />
          <AccountRow label={t("accountSignOut")} chevron onClick={handleSignOut} last />
        </div>

        <SectionLabel>{t("preferences")}</SectionLabel>
        <div className="flex flex-col gap-3">
          <ToggleRow
            title={t("blurAvatars")}
            subtitle={t("blurAvatarsDesc")}
            checked={prefs.blurAvatars}
            onChange={(v) => updatePref({ blurAvatars: v })}
          />
          <ToggleRow
            title={t("typingIndicator")}
            subtitle={t("typingIndicatorDesc")}
            checked={prefs.typingIndicator}
            onChange={(v) => updatePref({ typingIndicator: v })}
          />
        </div>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3.5 mt-9 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-text-5">
      {children}
    </div>
  );
}

function AccountRow({
  label,
  value,
  chevron,
  onClick,
  href,
  last,
}: {
  label: string;
  value?: string;
  chevron?: boolean;
  onClick?: () => void;
  href?: string;
  last?: boolean;
}) {
  const className = `flex w-full items-center justify-between px-5 py-4 text-left ${
    !last ? "border-b border-white/7" : ""
  }`;
  const content = (
    <>
      <span className="text-base font-medium text-[#E8DFEC]">{label}</span>
      {value && <span className="text-sm text-text-5">{value}</span>}
      {chevron && !value && <span className="text-text-7">›</span>}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }
  const Component = onClick ? "button" : "div";
  return (
    <Component onClick={onClick} className={className}>
      {content}
    </Component>
  );
}

function ToggleRow({
  title,
  subtitle,
  checked,
  onChange,
}: {
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-menu border border-white/8 bg-white/[0.03] px-5 py-4.5">
      <div className="pr-4">
        <div className="text-base font-medium text-text-1">{title}</div>
        <div className="mt-1 text-sm text-text-5">{subtitle}</div>
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}
