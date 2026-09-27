"use client";

import { useState } from "react";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Companion } from "@/types/database";
import { Avatar } from "@/components/ui/avatar";
import { getPersonality } from "@/lib/personalities";
import type { AppLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export function ChatHeader({
  companion,
  onClear,
  onDelete,
}: {
  companion: Companion;
  onClear: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("chat");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const personality = getPersonality(companion.personality, locale);

  return (
    <div className="relative z-10 flex items-center justify-between gap-3 px-4 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-8 sm:pt-5">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/chats"
          aria-label={t("backToChats")}
          className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center text-text-3 lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>

        <div className="flex min-w-0 items-center gap-2.5 rounded-full border border-white/8 bg-[rgba(32,20,38,0.72)] py-1.5 pl-1.5 pr-4 backdrop-blur-xl">
          <Avatar src={companion.avatar} size={36} ring />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold leading-tight text-text-1">{companion.name}</div>
            <div className="truncate text-xs leading-tight text-text-5">{personality.name}</div>
          </div>
        </div>
      </div>

      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/8 bg-[rgba(32,20,38,0.72)] text-text-2 backdrop-blur-xl"
        >
          ⋮
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-[calc(100%+8px)] z-20 w-[260px] origin-top-right animate-scale-in rounded-menu border border-white/12 bg-[rgba(32,20,38,0.94)] p-2 shadow-modal backdrop-blur-2xl">
              <MenuItem
                label={t("menuProfile")}
                onClick={() => {
                  setMenuOpen(false);
                  router.push(`/profile/${companion.id}`);
                }}
              />
              {/* Chèri Originals (Featured Companions) can't be edited —
                  see PROGRESS.md §18 — so this shortcut only makes sense
                  for a user's own wizard-created companion. */}
              {!companion.featured_companion_id && (
                <MenuItem
                  label={t("menuBackstory")}
                  onClick={() => {
                    setMenuOpen(false);
                    router.push(`/profile/${companion.id}?edit=1`);
                  }}
                />
              )}
              <MenuItem
                label={t("menuClear")}
                highlighted
                onClick={() => {
                  setMenuOpen(false);
                  onClear();
                }}
              />
              <div className="my-1.5 h-px bg-white/8" />
              <MenuItem
                label={t("menuDelete")}
                destructive
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MenuItem({
  label,
  onClick,
  highlighted,
  destructive,
}: {
  label: string;
  onClick?: () => void;
  highlighted?: boolean;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-[14px] px-4 py-3 text-left text-[15px] font-medium transition-colors",
        destructive ? "font-semibold text-[#FF6B6B]" : "text-[#E8DFEC]",
        highlighted && "bg-white/6",
        "hover:bg-white/8"
      )}
    >
      {label}
    </button>
  );
}
