"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/lib/i18n/navigation";
import { onNotification, type UnreadNotification } from "@/lib/chat/notifications";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const AUTO_DISMISS_MS = 5000;
const EXIT_ANIMATION_MS = 220;
const MAX_VISIBLE = 3;
/** How far a toast has to be dragged sideways / upward to dismiss it. */
const SWIPE_DISMISS_X = 80;
const SWIPE_DISMISS_Y = 40;
/** Movement below this still counts as a tap (opens the chat). */
const TAP_SLOP = 8;

interface Toast extends UnreadNotification {
  toastId: string;
  leaving: boolean;
  /** Where it flies off to when dismissed: swiped away, or the default fade. */
  exit: { x: number; y: number } | null;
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

  const dismiss = useCallback((toastId: string, exit: Toast["exit"] = null) => {
    setToasts((prev) => prev.map((t) => (t.toastId === toastId ? { ...t, leaving: true, exit } : t)));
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

      // Positioned inside AppShell (absolute), which follows the visible
      // screen — on iOS with the keyboard open, `fixed` placed the toast
      // above the top of what's visible, so it never appeared while typing.
      const shell = document.querySelector("[data-app-shell]")?.getBoundingClientRect() ?? {
        top: 0,
        bottom: window.innerHeight,
        height: window.innerHeight,
      };

      if (bellIsVisible && rect) {
        // Same "flip upward if there's more room above than below" rule
        // DropdownPortal uses, for the same reason. Horizontally it's
        // always flush against the right edge of the screen (see
        // PROGRESS.md) rather than aligned under the bell itself — the
        // bell's rect only decides the vertical position here.
        const bellTop = rect.top - shell.top;
        const bellBottom = rect.bottom - shell.top;
        const openUpward = shell.height - bellBottom < bellTop;
        setAnchor({
          top: openUpward ? undefined : bellBottom + 12,
          bottom: openUpward ? shell.height - bellTop + 12 : undefined,
        });
      } else {
        setAnchor(null);
      }

      const toastId = `${notification.companionId}-${notification.latestMessageId}`;
      setToasts((prev) => [
        { ...notification, toastId, leaving: false, exit: null },
        ...prev.filter((t) => t.companionId !== notification.companionId),
      ].slice(0, MAX_VISIBLE));
    });
  }, [dismiss]);

  if (toasts.length === 0) return null;

  return (
    <div
      className={cn(
        "absolute z-[110] flex flex-col gap-2.5",
        anchor
          ? "right-0 w-[380px] max-w-[92vw] items-end"
          : "inset-x-4 top-[calc(1rem+env(safe-area-inset-top))] mx-auto max-w-sm items-stretch lg:hidden"
      )}
      style={anchor ? { top: anchor.top, bottom: anchor.bottom } : undefined}
    >
      {toasts.map((toast) => (
        <ToastCard
          key={toast.toastId}
          toast={toast}
          onDismiss={(exit) => dismiss(toast.toastId, exit)}
          onOpen={() => {
            dismiss(toast.toastId);
            router.push(`/chats/${toast.companionId}`);
          }}
        />
      ))}
    </div>
  );
}

/**
 * One toast. Tap opens the chat; the × or a swipe (sideways either way, or
 * up) closes it. It auto-dismisses after AUTO_DISMISS_MS, but the timer is
 * paused while a finger (or pointer) is on it, so it can't vanish mid-swipe.
 */
function ToastCard({
  toast,
  onDismiss,
  onOpen,
}: {
  toast: Toast;
  onDismiss: (exit: Toast["exit"]) => void;
  onOpen: () => void;
}) {
  const t = useTranslations("notifications");
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const startRef = useRef<{ x: number; y: number; id: number } | null>(null);
  // Set once the pointer has moved past TAP_SLOP, so the click that follows
  // a swipe doesn't also open the chat.
  const draggedRef = useRef(false);
  const [held, setHeld] = useState(false);

  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });
  useEffect(() => {
    if (held || toast.leaving) return;
    const timer = window.setTimeout(() => onDismissRef.current(null), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [held, toast.leaving]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (toast.leaving || (e.pointerType === "mouse" && e.button !== 0)) return;
    startRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    draggedRef.current = false;
    setHeld(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const start = startRef.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!draggedRef.current && Math.hypot(dx, dy) < TAP_SLOP) return;
    if (!draggedRef.current) {
      draggedRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    // Sideways follows the finger; downward is resisted (nothing to dismiss
    // into), upward follows it.
    setDrag({ x: dx, y: dy < 0 ? dy : dy * 0.2 });
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const start = startRef.current;
    if (!start || start.id !== e.pointerId) return;
    startRef.current = null;
    setHeld(false);
    const d = drag;
    setDrag(null);
    if (cancelled || !d) return;
    const width = e.currentTarget.offsetWidth;
    if (Math.abs(d.x) > SWIPE_DISMISS_X) {
      onDismiss({ x: Math.sign(d.x) * (width + 40), y: d.y });
    } else if (d.y < -SWIPE_DISMISS_Y) {
      onDismiss({ x: d.x, y: -(e.currentTarget.offsetHeight + 40) });
    }
    // Otherwise it springs back (drag cleared above).
  }

  const offset = toast.leaving ? toast.exit : drag;
  const fade = drag ? Math.max(0.35, 1 - Math.abs(drag.x) / 260 - Math.max(0, -drag.y) / 160) : 1;

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => {
        if (!startRef.current) setHeld(false);
      }}
      className={cn(
        "relative w-full touch-none select-none rounded-menu border border-white/14 shadow-modal backdrop-blur-2xl",
        drag ? "transition-none" : "transition-[translate,opacity] duration-200 ease-out",
        toast.leaving ? (toast.exit ? "opacity-0" : "-translate-y-1.5 opacity-0") : "animate-fade-slide-up"
      )}
      style={{
        backgroundImage:
          "linear-gradient(135deg, rgba(255,46,147,0.2), rgba(155,54,232,0.14) 55%, rgba(32,20,38,0.94) 100%)",
        ...(offset ? { translate: `${offset.x}px ${offset.y}px` } : null),
        ...(drag ? { opacity: fade } : null),
      }}
    >
      <button
        type="button"
        onClick={() => {
          if (draggedRef.current) return;
          onOpen();
        }}
        className="flex w-full items-start gap-3 rounded-menu p-3.5 pr-12 text-left"
      >
        <Avatar src={toast.companionAvatar} size={38} ring />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full gradient-primary" />
            <span className="truncate text-[14px] font-semibold text-text-1">{toast.companionName}</span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-text-3">{toast.preview}</p>
        </div>
      </button>
      <button
        type="button"
        aria-label={t("dismissToast")}
        onClick={() => onDismiss(null)}
        className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full text-text-4 transition-colors hover:bg-white/10 hover:text-text-1"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2}>
          <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
