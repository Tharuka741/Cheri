"use client";

import { useMemo, useState } from "react";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import * as messagesDb from "@/lib/db/messages";
import { signOut } from "@/lib/auth/session";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Companion } from "@/types/database";
import { Avatar } from "@/components/ui/avatar";
import { PersonalityBadge } from "@/components/ui/personality-badge";
import { StatTile } from "@/components/ui/stat-tile";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { initialOf } from "@/lib/utils";
import { useRefreshable } from "@/lib/use-refreshable";

export default function YouPage() {
  const t = useTranslations("you");
  const { profile } = useSession();
  const router = useRouter();
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);

  const [{ companions, messageCount }] = useRefreshable(
    async () => {
      if (!profile) return { companions: [] as Companion[], messageCount: 0 };
      // messagesDb.countMine() is RLS-scoped directly (via the denormalized
      // user_id column on messages) — no need to enumerate companions ->
      // conversation ids first the way the old localStorage version had to.
      const [list, total] = await Promise.all([companionsDb.listMine(), messagesDb.countMine()]);
      return { companions: list, messageCount: total };
    },
    [profile?.id],
    { companions: [] as Companion[], messageCount: 0 }
  );

  // Captured once at mount rather than called inline during render, since
  // Date.now() is impure and this page doesn't need a live-ticking value.
  const [now] = useState(() => Date.now());
  const daysActive = useMemo(() => {
    if (!profile) return 1;
    const joinedTime = new Date(profile.created_at).getTime();
    return Math.max(1, Math.ceil((now - joinedTime) / (1000 * 60 * 60 * 24)));
  }, [profile, now]);

  if (!profile) {
    return <div className="p-8" />;
  }

  const joinedDate = new Date(profile.created_at);

  async function handleDeleteAll() {
    // delete_all_my_data() is SECURITY INVOKER (see supabase/migrations) —
    // ordinary RLS stays active inside it, so it can only ever delete rows
    // already scoped to the caller's own auth.uid(); cascades handle
    // conversations/messages. Awaited before signing out and navigating
    // away, so there's no race where the user is signed out before the
    // delete request actually lands.
    const supabase = getBrowserClient();
    const { error } = await supabase.rpc("delete_all_my_data");
    if (error) {
      console.error("delete_all_my_data failed:", error.message);
    }
    await signOut();
    setDeleteAllOpen(false);
    router.push("/");
  }

  return (
    <div className="animate-fade-in px-5 py-7 sm:px-10">
      <div className="flex items-center gap-4.5">
        <Avatar initial={initialOf(profile.email ?? "?")} size={74} ring />
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">{t("title")}</h1>
          <div className="mt-1.5 text-base text-text-4">
            {profile.email} ·{" "}
            {t("joined", {
              date: joinedDate.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
            })}
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-4.5">
        <StatTile value={companions.length} label={t("statCompanions")} />
        <StatTile value={messageCount} label={t("statMessages")} />
        <StatTile value={daysActive} label={t("statDays")} />
      </div>

      <div className="mt-9 flex items-center justify-between">
        <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-text-5">
          {t("yourCompanions")}
        </div>
        <Link href="/create" className="font-sans text-sm font-semibold text-wordmark">
          {t("newCompanion")}
        </Link>
      </div>

      <div className="mt-4.5 grid grid-cols-2 gap-4.5 lg:grid-cols-4">
        {companions.map((companion) => (
          <Link
            key={companion.id}
            href={`/chats/${companion.id}`}
            className="overflow-hidden rounded-tile border border-white/8 bg-white/[0.03]"
          >
            <div className="relative h-[150px] w-full bg-avatar-bg">
              <Image
                src={companion.avatar}
                alt={companion.name}
                fill
                sizes="(max-width: 1023px) 50vw, 25vw"
                className="object-cover"
              />
            </div>
            <div className="p-4">
              <div className="text-base font-semibold text-text-1">{companion.name}</div>
              <div className="mt-1">
                <PersonalityBadge personality={companion.personality} />
              </div>
            </div>
          </Link>
        ))}
        <Link
          href="/create"
          className="flex min-h-[210px] flex-col items-center justify-center gap-3 rounded-tile border border-dashed border-white/16 text-text-3"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full gradient-primary text-xl text-white">
            +
          </span>
          {t("createAnother")}
        </Link>
      </div>

      <div className="mt-9 grid grid-cols-1 gap-4.5 lg:grid-cols-2">
        <div className="rounded-tile border border-white/8 bg-white/[0.03] p-2">
          <QuickLink label={t("menuMyCompanions")} href="/chats" tint="rose" />
          <QuickLink label={t("menuSettings")} href="/you/settings" tint="violet" />
          <QuickLink label={t("menuPrivacy")} href="/privacy" tint="rose" />
          <QuickLink label={t("menuHelp")} href="/support" tint="violet" />
        </div>

        <div className="rounded-tile border border-[rgba(255,90,90,0.3)] bg-[rgba(255,90,90,0.06)] p-6">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF8080]">
            {t("dangerTitle")}
          </div>
          <div className="mt-2 font-display text-xl font-semibold text-danger-title">{t("dangerHeading")}</div>
          <p className="mt-2 text-[15px] leading-relaxed text-danger-body">{t("dangerBody")}</p>
          <button
            type="button"
            onClick={() => setDeleteAllOpen(true)}
            className="mt-5 rounded-full border border-[rgba(255,107,107,0.6)] bg-[rgba(255,107,107,0.12)] px-5 py-2.5 text-sm font-semibold text-[#FF8F8F]"
          >
            {t("dangerCta")}
          </button>
        </div>
      </div>

      <ConfirmationDialog
        open={deleteAllOpen}
        onClose={() => setDeleteAllOpen(false)}
        onConfirm={handleDeleteAll}
        severity="severe"
        title={t("deleteAllTitle")}
        description={t("deleteAllBody")}
        confirmLabel={t("deleteAllConfirm")}
        requireTypedConfirmation="DELETE"
      />
    </div>
  );
}

function QuickLink({ label, href, tint }: { label: string; href: string; tint: "rose" | "violet" }) {
  return (
    <Link href={href} className="flex items-center gap-3.5 rounded-[16px] px-3.5 py-3 hover:bg-white/4">
      <span
        className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-icon"
        style={{ backgroundColor: tint === "rose" ? "rgba(255,46,147,0.16)" : "rgba(155,54,232,0.18)" }}
      >
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tint === "rose" ? "#FF7FBB" : "#C79BF5" }} />
      </span>
      <span className="flex-1 text-base font-semibold text-text-1">{label}</span>
      <span className="text-text-7">›</span>
    </Link>
  );
}
