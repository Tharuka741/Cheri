"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "@/lib/i18n/navigation";
import { onNotification, type UnreadNotification } from "@/lib/chat/notifications";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const AUTO_DISMISS_MS = 5000;
const EXIT_ANIMATION_MS = 220;
const MAX_VISIBLE = 3;

interface Toast extends UnreadNotification {
  toastId: string;
  leaving: boolean;
}

interface Anchor {
  top?: number;
  bottom?: number;
}

/**
 * Mounted once, globally (see AppShell) — listens for `onNotification`
 * (fired by useUnreadWatcher when a companion message arrives for a
 * conversation the user isn't actively looking at) and shows a brief,
 * dismissible toast, then lets it clear on its own; the message itself
 * lives on in the notification bell's dropdown regardless (both are
 * reads of the same underlying unread-message data — see
 * lib/chat/notifications.ts — so there's nothing to "move" between them).
 *
 * Anchored directly under the real notification bell button
 * (`[data-notification-bell]`, rendered by NotificationButton) via
 * getBoundingClientRect() at the moment each toast arrives — deliberately
 * not prop-drilled, so this component stays decoupled from wherever
 * NotificationButton happens to live in the tree. There's a bell in TopNav
 * (desktop) and one in MobileTopBar; the hidden one collapses to a
 * zero-size rect, so the visible one is picked. With no visible bell at all
 * (signed out, or an open chat on mobile, where MobileTopBar is hidden) it
 * falls back to a top-of-screen banner instead of anchoring to nothing.
 */
export function NotificationToast() {
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const dismiss = useCallback((toastId: string) => {
    setToasts((prev) => prev.map((t) => (t.toastId === toastId ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.toastId !== toastId));
    }, EXIT_ANIMATION_MS);
  }, []);

  useEffect(() => {
    return onNotification((notification) => {
      // TopNav and MobileTopBar each render a bell; only one is visible at a
      // time (the other is inside a display:none header, so its rect is 0).
      const rect = Array.from(document.querySelectorAll<HTMLElement>("[data-notification-bell]"))
        .map((el) => el.getBoundingClientRect())
        .find((r) => r.width > 0 || r.height > 0);
      const bellIsVisible = !!rect;

      if (bellIsVisible && rect) {
        // Same "flip upward if there's more room above than below" rule
        // DropdownPortal uses, for the same reason. Horizontally it's
        // always flush against the right edge of the screen (see
        // PROGRESS.md) rather than aligned under the bell itself — the
        // bell's rect only decides the vertical position here.
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUpward = spaceBelow < rect.top;
        setAnchor({
          top: openUpward ? undefined : rect.bottom + 12,
          bottom: openUpward ? window.innerHeight - rect.top + 12 : undefined,
        });
      } else {
        setAnchor(null);
      }

      const toastId = `${notification.companionId}-${notification.latestMessageId}`;
      setToasts((prev) => [
        { ...notification, toastId, leaving: false },
        ...prev.filter((t) => t.companionId !== notification.companionId),
      ].slice(0, MAX_VISIBLE));

      window.setTimeout(() => dismiss(toastId), AUTO_DISMISS_MS);
    });
  }, [dismiss]);

  if (toasts.length === 0) return null;

  return (
    <div
      className={cn(
        "fixed z-[110] flex flex-col gap-2.5",
        anchor
          ? "right-0 w-[380px] max-w-[92vw] items-end"
          : "inset-x-4 top-4 w-[calc(100vw-32px)] max-w-sm items-stretch lg:hidden"
      )}
      style={anchor ? { top: anchor.top, bottom: anchor.bottom } : undefined}
    >
      {toasts.map((toast) => (
        <button
          key={toast.toastId}
          type="button"
          onClick={() => {
            dismiss(toast.toastId);
            router.push(`/chats/${toast.companionId}`);
          }}
          className={cn(
            "flex w-full items-start gap-3 rounded-menu border border-white/14 p-3.5 text-left shadow-modal backdrop-blur-2xl transition-all duration-200 ease-out",
            toast.leaving ? "-translate-y-1.5 opacity-0" : "animate-fade-slide-up opacity-100"
          )}
          style={{
            backgroundImage:
              "linear-gradient(135deg, rgba(255,46,147,0.2), rgba(155,54,232,0.14) 55%, rgba(32,20,38,0.94) 100%)",
          }}
        >
          <Avatar src={toast.companionAvatar} size={38} ring />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-text-1">{toast.companionName}</div>
            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-text-3">{toast.preview}</p>
          </div>
          <span className="mt-1 h-2 w-2 shrink-0 rounded-full gradient-primary" />
        </button>
      ))}
    </div>
  );
}
