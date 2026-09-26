"use client";

import { use, useMemo, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import type { Companion, PersonalityId } from "@/types/database";
import type { AppLocale } from "@/lib/i18n/config";
import { AVATAR_OPTIONS } from "@/lib/avatars";
import { getPersonalities } from "@/lib/personalities";
import { Avatar } from "@/components/ui/avatar";
import { PersonalityBadge } from "@/components/ui/personality-badge";
import { PersonalityOptionCard } from "@/components/ui/personality-option-card";
import { StatTile } from "@/components/ui/stat-tile";
import { Input, Textarea } from "@/components/ui/input";
import { Button, buttonClasses } from "@/components/ui/button";
import { useRefreshable } from "@/lib/use-refreshable";
import { cn } from "@/lib/utils";
import { PageGlow } from "@/components/ui/page-glow";

async function messageCountFor(companionId: string): Promise<number> {
  const conversation = await conversationsDb.getByCompanion(companionId);
  if (!conversation) return 0;
  return (await messagesDb.listByConversation(conversation.id)).length;
}

export default function CompanionProfilePage({
  params,
}: {
  params: Promise<{ companionId: string }>;
}) {
  const { companionId } = use(params);
  const t = useTranslations("profile");
  const tChat = useTranslations("chat");
  const tCommon = useTranslations("common");
  const tWizard = useTranslations("wizard");
  const tExplore = useTranslations("explore");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const searchParams = useSearchParams();

  const personalities = useMemo(() => getPersonalities(locale), [locale]);

  const [companion, reloadCompanion, companionLoading] = useRefreshable<Companion | null>(
    () => companionsDb.getById(companionId),
    [companionId],
    null
  );
  const [messageCount] = useRefreshable<number>(() => messageCountFor(companionId), [companionId], 0);

  // Chèri Originals (Featured Companions — see PROGRESS.md §9/§18) are
  // predefined characters; only a user's own wizard-created companions can
  // be edited. Checked up front so the query-param deep link
  // (`?edit=1`, from ChatHeader's "Edit backstory" shortcut) can't force
  // edit mode open for one either.
  const canEdit = !companion?.featured_companion_id;

  const [editing, setEditing] = useState(() => canEdit && searchParams.get("edit") === "1" && !!companion);
  const [name, setName] = useState(() => companion?.name ?? "");
  const [personalityId, setPersonalityId] = useState<PersonalityId | null>(() => companion?.personality ?? null);
  const [backstory, setBackstory] = useState(() => companion?.backstory ?? "");
  const [avatarIndex, setAvatarIndex] = useState<number | null>(() => {
    if (!companion) return null;
    const index = AVATAR_OPTIONS.indexOf(companion.avatar);
    return index === -1 ? 0 : index;
  });

  // RLS is the real access boundary — see chats/[companionId]/page.tsx's
  // identical reasoning, including why this only gates the TRUE initial
  // load (`&& !companion`) rather than every refresh — that file's version
  // of this exact check caused a real, reproduced page-blanking regression
  // once `onDataChanged` started firing on every message send/receive
  // under the Supabase-backed data layer. This page doesn't currently
  // subscribe to `onDataChanged`, so it wasn't hit in practice, but it's
  // the same hook with the same footgun — fixed here too rather than left
  // as a latent copy of the same bug.
  if (companionLoading && !companion) {
    return <div className="p-8" />;
  }

  if (!companion) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="font-display text-2xl font-bold text-text-1">{tChat("notFoundTitle")}</div>
        <p className="text-text-4">{tChat("notFoundBody")}</p>
        <Link href="/chats" className={buttonClasses("secondary")}>
          {tChat("backToChats")}
        </Link>
      </div>
    );
  }

  function startEditing() {
    if (!companion || companion.featured_companion_id) return;
    setName(companion.name);
    setPersonalityId(companion.personality);
    setBackstory(companion.backstory);
    const index = AVATAR_OPTIONS.indexOf(companion.avatar);
    setAvatarIndex(index === -1 ? 0 : index);
    setEditing(true);
  }

  function stopEditing() {
    setEditing(false);
    router.replace(`/profile/${companionId}`, { scroll: false });
  }

  async function handleSave() {
    if (!companion || companion.featured_companion_id || !personalityId || avatarIndex === null) return;
    await companionsDb.update(companion.id, {
      name: name.trim() || companion.name,
      personality: personalityId,
      backstory: backstory.trim(),
      avatar: AVATAR_OPTIONS[avatarIndex],
    });
    reloadCompanion();
    stopEditing();
  }

  const since = new Date(companion.created_at).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });

  return (
    <div className="relative isolate min-h-full">
      <PageGlow className="bg-[radial-gradient(800px_480px_at_30%_0%,rgba(155,54,232,.18),transparent_70%)]" />
      {canEdit && (
        <div className="mx-auto flex max-w-3xl justify-end gap-3 px-5 pt-6 sm:px-8">
          {editing ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={stopEditing} className={buttonClasses("text")}>
                {tCommon("cancel")}
              </button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={!name.trim() || !personalityId || avatarIndex === null}
              >
                {tCommon("save")}
              </Button>
            </div>
          ) : (
            <button type="button" onClick={startEditing} className={buttonClasses("secondary", "sm")}>
              {t("editCta")}
            </button>
          )}
        </div>
      )}

      <div className={cn("mx-auto max-w-2xl px-5 sm:px-8", canEdit ? "pb-8" : "py-10")}>
        {editing ? (
          <div className="flex flex-col gap-7 animate-fade-slide-up">
            <div className="flex justify-center">
              <Avatar src={AVATAR_OPTIONS[avatarIndex ?? 0]} size={110} ring />
            </div>

            <div>
              <FieldLabel>{t("nameLabel")}</FieldLabel>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 24))}
                placeholder={tWizard("namePlaceholder")}
              />
            </div>

            <div>
              <FieldLabel>{t("personalityLabel")}</FieldLabel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {personalities.map((p) => (
                  <PersonalityOptionCard
                    key={p.id}
                    personality={p}
                    selected={personalityId === p.id}
                    onSelect={() => setPersonalityId(p.id)}
                  />
                ))}
              </div>
            </div>

            <div>
              <FieldLabel>{t("avatarLabel")}</FieldLabel>
              <div className="grid grid-cols-3 gap-3.5">
                {AVATAR_OPTIONS.map((src, index) => {
                  const selected = avatarIndex === index;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setAvatarIndex(index)}
                      className={cn(
                        "relative aspect-square overflow-hidden rounded-tile border",
                        selected ? "border-2 border-cherry shadow-[0_0_0_4px_rgba(255,46,147,0.14)]" : "border-white/9"
                      )}
                    >
                      <Image src={src} alt="" fill sizes="(min-width: 1024px) 175px, 30vw" className="object-cover" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full gradient-primary text-white">
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel>{t("backstoryLabel")}</FieldLabel>
              <Textarea
                value={backstory}
                onChange={(e) => setBackstory(e.target.value)}
                placeholder={tWizard("backstoryPlaceholder")}
              />
            </div>
          </div>
        ) : (
          <div className="animate-fade-slide-up">
            <div className="flex flex-col items-center text-center">
              <Avatar src={companion.avatar} size={128} ring />
              <h1 className="mt-5 font-display text-3xl font-bold text-text-1">{companion.name}</h1>
              <div className="mt-2.5">
                <PersonalityBadge personality={companion.personality} />
              </div>

              {companion.featured_companion_id && (
                <div className="mt-4 flex flex-col items-center gap-2.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full gradient-primary px-4 py-1.5 shadow-cta">
                    <SparkleIcon className="h-3.5 w-3.5 text-white" />
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                      {tExplore("originalBadge")}
                    </span>
                  </div>
                  <p className="max-w-xs text-xs leading-relaxed text-text-6">{t("originalNote")}</p>
                </div>
              )}
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4">
              <StatTile value={messageCount} label={t("statMessages")} />
              <StatTile value={since} label={t("statSince")} />
            </div>

            <div className="mt-8">
              <FieldLabel>{t("backstoryLabel")}</FieldLabel>
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-text-2">
                {companion.backstory.trim() || t("backstoryEmpty")}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-text-5">
      {children}
    </div>
  );
}

function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 3.1l1.9 5.5 5.5 1.9-5.5 1.9L12 17.9l-1.9-5.5-5.5-1.9 5.5-1.9L12 3.1Z" />
      <path d="M18.4 16.3l.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6.6-1.8Z" />
    </svg>
  );
}
