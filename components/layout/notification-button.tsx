"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { useCompanionsWithChatMeta } from "@/lib/chat/companions-provider";
import { Avatar } from "@/components/ui/avatar";
import { NotificationBadge } from "@/components/ui/notification-badge";
import { cn, formatRelativeDay } from "@/lib/utils";

/** `compact`: the smaller bell used in the mobile top bar. */
export function NotificationButton({ compact = false, className }: { compact?: boolean; className?: string }) {
  const t = useTranslations("nav");
  const tNotifications = useTranslations("notifications");
  const [open, setOpen] = useState(false);
  const [panelTop, setPanelTop] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Shared across the app (CompanionsProvider) instead of this component's
  // own independent getUnreadNotifications() query.
  const { unreadNotifications: notifications, totalUnreadCount: unreadCount } = useCompanionsWithChatMeta();

  // A floating card, content-sized (not full-height) — but, like the
  // toast, pinned flush against the right edge of the screen rather than
  // aligned under the bell's own edge, so there's no dead space between it
  // and the browser's edge. Only the vertical position comes from the
  // bell's real rect.
  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      setPanelTop((rect?.bottom ?? 0) + 10);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open]);

  return (
    <>
      <button
        // Found by NotificationToast, which anchors to whichever bell is visible
        // (there's one in TopNav and one in MobileTopBar).
        data-notification-bell=""
        ref={buttonRef}
        type="button"
        aria-label={tNotifications("title")}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative flex items-center justify-center rounded-full bg-white/6 text-text-3 hover:bg-white/10",
          compact ? "h-9 w-9" : "h-10 w-10",
          className
        )}
      >
        <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth={1.85}>
          <path d="M6 9.6c0-3.6 2.5-6.2 6-6.2s6 2.6 6 6.2c0 4.4 1.4 5.8 2 6.4H4c.6-.6 2-2 2-6.4Z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.2 19a2 2 0 0 0 3.6 0" strokeLinecap="round" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full gradient-primary ring-2 ring-canvas" />
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[100]" onClick={() => setOpen(false)} />
            <div
              className="fixed right-0 z-[101] w-80 max-w-[calc(100vw-16px)] animate-scale-in rounded-menu border border-white/12 bg-[rgba(32,20,38,0.94)] p-3 shadow-modal backdrop-blur-2xl"
              style={{ top: panelTop }}
            >
              <div className="px-1.5 pb-2.5 font-display text-base font-semibold text-text-1">
                {tNotifications("title")}
              </div>
              {notifications.length === 0 ? (
                <p className="px-1.5 pb-1 text-sm text-text-4">{t("noNotifications")}</p>
              ) : (
                <div className="flex max-h-[360px] flex-col gap-0.5 overflow-y-auto">
                  {notifications.map((n) => (
                    <Link
                      key={n.companionId}
                      href={`/chats/${n.companionId}`}
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-3 rounded-[14px] p-2 transition-colors hover:bg-white/6"
                    >
                      <Avatar src={n.companionAvatar} size={40} ring />
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[14px] font-semibold text-text-1">{n.companionName}</span>
                          <span className="shrink-0 text-[11px] text-text-7">{formatRelativeDay(n.latestAt)}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-text-4">{n.preview}</p>
                      </div>
                      {n.unreadCount > 1 && <NotificationBadge count={n.unreadCount} className="mt-1" />}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </>,
          document.body
        )}
    </>
  );
}
