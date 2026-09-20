"use client";

import { useEffect, useState } from "react";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { onDataChanged } from "@/lib/db/storage";
import { GUEST_USER_ID } from "@/lib/guest";
import type { Companion, Message } from "@/types/database";
import { Avatar } from "@/components/ui/avatar";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { formatRelativeDay, cn, containsSinhala } from "@/lib/utils";
import { getPersonality } from "@/lib/personalities";
import { useRefreshable } from "@/lib/use-refreshable";

interface Row {
  companion: Companion;
  lastMessage: Message | null;
}

export function ChatList({ className }: { className?: string }) {
  const t = useTranslations("chats");
  const { profile } = useSession();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Companion | null>(null);

  // Signed out, this shows the visitor's own guest-owned preview
  // companion(s) (see lib/guest.ts) instead of nothing — they can only ever
  // reach this list already viewing one of those, so an empty sidebar next
  // to a real conversation read as broken rather than intentional.
  const [rows, reload] = useRefreshable<Row[]>(() => {
    const ownerId = profile ? profile.id : GUEST_USER_ID;
    return companionsDb.listByUser(ownerId).map((companion) => {
      const conversation = conversationsDb.getByCompanion(companion.id);
      const lastMessage = conversation ? messagesDb.lastByConversation(conversation.id) : null;
      return { companion, lastMessage };
    });
  }, [profile?.id]);

  // Companion/message mutations can happen from the conversation pane sitting
  // right next to this list (send, clear, delete) — stay in sync with those.
  useEffect(() => onDataChanged(reload), [reload]);

  const filtered = query.trim()
    ? rows.filter((r) => r.companion.name.toLowerCase().includes(query.trim().toLowerCase()))
    : rows;

  function handleDelete() {
    if (!deleteTarget) return;
    companionsDb.removeCascade(deleteTarget.id);
    setDeleteTarget(null);
    reload();
  }

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex items-center justify-between px-5 pb-4 pt-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text-1">{t("title")}</h1>
          <div className="mt-1 text-[13px] text-text-5">{t("companionCount", { count: rows.length })}</div>
        </div>
        <Link
          href="/create"
          className="flex h-10 w-10 items-center justify-center rounded-full gradient-primary text-xl text-white shadow-cta"
          aria-label={t("emptyCta")}
        >
          +
        </Link>
      </div>

      <div className="px-5 pb-4">
        <div className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 px-4 py-2.5">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="#8E8096" strokeWidth={1.85}>
            <path d="M10.7 4.3a6.4 6.4 0 1 0 0 12.8 6.4 6.4 0 0 0 0-12.8Z" />
            <path d="M15.4 15.4 20 20" strokeLinecap="round" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full bg-transparent text-sm text-text-1 placeholder:text-text-7 outline-none"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {rows.length === 0 ? null : filtered.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-text-5">{t("noResults", { query })}</p>
        ) : (
          <div className="flex flex-col gap-1">
            {filtered.map(({ companion, lastMessage }) => (
              <ChatListRow
                key={companion.id}
                companion={companion}
                lastMessage={lastMessage}
                active={pathname === `/chats/${companion.id}`}
                onDelete={() => setDeleteTarget(companion)}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        severity="danger"
        title={t("deleteTitle", { name: deleteTarget?.name ?? "" })}
        description={t("deleteBody")}
        confirmLabel={t("deleteConfirm")}
      />
    </div>
  );
}

function ChatListRow({
  companion,
  lastMessage,
  active,
  onDelete,
}: {
  companion: Companion;
  lastMessage: Message | null;
  active: boolean;
  onDelete: () => void;
}) {
  const t = useTranslations("chats");
  const [menuOpen, setMenuOpen] = useState(false);
  const personality = getPersonality(companion.personality);
  const isSinhala = lastMessage ? containsSinhala(lastMessage.content) : false;

  return (
    <div
      className={cn(
        "group relative flex items-start gap-3 rounded-row px-3 py-3 transition-colors",
        active ? "bg-white/8" : "hover:bg-white/4"
      )}
    >
      <Link href={`/chats/${companion.id}`} className="flex min-w-0 flex-1 items-start gap-3">
        <Avatar src={companion.avatar} size={46} ring={active} />
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[15px] font-semibold text-text-1">{companion.name}</span>
            {lastMessage && (
              <span className="shrink-0 text-[11px] text-text-7">{formatRelativeDay(lastMessage.created_at)}</span>
            )}
          </div>
          <div className={cn("mt-0.5 truncate text-[13px] text-text-4", isSinhala && "font-sinhala")}>
            {lastMessage?.content ?? personality.tagline}
          </div>
        </div>
      </Link>
      <div className="relative shrink-0 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex h-7 w-6 items-center justify-center text-text-7"
        >
          ⋯
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-8 z-20 w-52 origin-top-right animate-scale-in rounded-menu border border-white/12 bg-[rgba(32,20,38,0.94)] p-2 shadow-modal backdrop-blur-2xl">
              <Link
                href={`/chats/${companion.id}`}
                className="block rounded-[14px] px-4 py-2.5 text-left text-sm font-medium text-[#E8DFEC] hover:bg-white/8"
              >
                {t("menuOpen")}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
                className="w-full rounded-[14px] px-4 py-2.5 text-left text-sm font-semibold text-[#FF6B6B] hover:bg-white/8"
              >
                {t("menuDelete")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
