"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useSession } from "@/lib/auth/use-session";
import { LEGAL_PAGES } from "@/lib/legal";
import { cn } from "@/lib/utils";

const COPYRIGHT_YEAR = new Date().getFullYear();

const legalTab = (key: (typeof LEGAL_PAGES)[number]["key"]) => LEGAL_PAGES.find((p) => p.key === key)!;

/**
 * The site menu — also the site's footer, since there's no page footer.
 * Desktop: a side panel opened from the button left of TopNav's logo.
 * Mobile: a sheet opened from BottomTabBar's "More" item, which also
 * carries the account links (the tab bar has no avatar chip anymore).
 *
 * Portaled to document.body for the same reason as DropdownPortal: the
 * desktop trigger lives inside TopNav's backdrop-filter header.
 */
export function SiteMenu({
  variant,
  open,
  onClose,
  anchorRef,
  triggerRef,
  onNavigateTo,
}: {
  variant: "side" | "sheet";
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  /** The button that toggles the menu — it handles its own clicks. */
  triggerRef: RefObject<HTMLElement | null>;
  /** Called with the destination when a menu link is clicked, before the
   * route actually changes — lets the tab bar highlight it immediately. */
  onNavigateTo?: (href: string) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top?: number; bottom?: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      // Side: flush under the header. Sheet: just above the tab bar.
      setPosition(variant === "side" ? { top: rect.bottom } : { bottom: window.innerHeight - rect.top + 12 });
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    // Any press outside the menu closes it — including on the nav bar that
    // sits above the blur, whose links then still go ahead with the click.
    // The backdrop closes via its own onClick instead, so a tap on the
    // blurred page only closes the menu and doesn't also hit what's beneath.
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current?.contains(target) ||
        backdropRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open, anchorRef, triggerRef, variant, onClose]);

  if (!open || !position || typeof document === "undefined") return null;

  // The nav that opened the menu sits above both layers (z-[102], set by
  // TopNav/BottomTabBar while open), so it stays sharp and clickable. That
  // only works if they share a stacking context: AppShell is `fixed` (its
  // own stacking context), so the menu is portaled into it, not <body>.
  return createPortal(
    <>
      <div
        ref={backdropRef}
        className="fixed inset-0 z-[100] bg-black/35 backdrop-blur-xl animate-fade-in"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        className={cn(
          "fixed z-[101] flex flex-col overflow-y-auto overscroll-contain border-white/10 bg-[rgba(22,14,27,0.96)] shadow-modal",
          variant === "side"
            ? "bottom-0 left-0 w-[320px] rounded-r-[28px] border-y border-r animate-slide-in-left"
            : "right-4 left-4 ml-auto max-w-[360px] origin-bottom-right rounded-card border animate-scale-in"
        )}
        style={
          variant === "side"
            ? { top: position.top }
            : { bottom: position.bottom, maxHeight: `calc(100dvh - ${position.bottom}px - 16px)` }
        }
      >
        <SiteMenuContent
          variant={variant}
          onNavigate={(href) => {
            if (href) onNavigateTo?.(href);
            onClose();
          }}
        />
      </div>
    </>,
    document.querySelector("[data-app-shell]") ?? document.body
  );
}

function SiteMenuContent({
  variant,
  onNavigate,
}: {
  variant: "side" | "sheet";
  onNavigate: (href?: string) => void;
}) {
  const t = useTranslations("menu");
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const { profile, signOut } = useSession();
  const signedIn = !!profile && !profile.is_anonymous;

  async function handleSignOut() {
    onNavigate();
    await signOut();
    // Hard navigation — identity just changed (same as UserMenu).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  const item = (href: string, label: string) => (
    <Link
      key={href}
      href={href}
      onClick={() => onNavigate(href)}
      className="block rounded-[14px] px-3 py-2.5 font-sans text-[15px] font-medium text-[#E8DFEC] transition-colors hover:bg-white/7"
    >
      {label}
    </Link>
  );

  const divider = <div className="my-3 h-px bg-white/8" />;

  return (
    // shrink-0: as a flex item of the scrolling panel this would otherwise be
    // squeezed to the panel's height, collapsing rows like the truncated
    // email line (overflow hidden) to a sliver on short phone screens.
    <div className="flex min-h-full shrink-0 flex-col px-4 py-5">
      {variant === "sheet" && (
        <>
          <SectionLabel>{t("account")}</SectionLabel>
          {signedIn ? (
            <>
              <div className="shrink-0 truncate px-3 pb-1.5 text-sm text-text-6">{profile.email}</div>
              {item("/you", tNav("you"))}
              {item("/coins", tNav("coins"))}
              {item("/you/settings", tNav("settings"))}
              <button
                type="button"
                onClick={handleSignOut}
                className="block w-full rounded-[14px] px-3 py-2.5 text-left font-sans text-[15px] font-semibold text-danger-menu hover:bg-white/7"
              >
                {tCommon("signOut")}
              </button>
            </>
          ) : (
            <>
              {item("/login", tNav("logIn"))}
              {item("/signup", tNav("signUp"))}
            </>
          )}
          <div className="flex items-center justify-between gap-3 px-3 pt-2">
            <span className="font-sans text-[15px] font-medium text-[#E8DFEC]">{t("language")}</span>
            <LanguageToggle />
          </div>
          {divider}
        </>
      )}

      <SectionLabel>{t("companions")}</SectionLabel>
      {item("/", t("explore"))}
      {item("/create", t("create"))}
      {item("/chats", t("chats"))}
      {divider}

      {/* Policy page names stay English — the policies are English-only (see lib/legal.ts). */}
      {item(legalTab("safety").href, legalTab("safety").tab)}
      {item(legalTab("support").href, legalTab("support").tab)}
      {divider}

      <footer className="mt-auto px-3 pt-1">
        {/* Same contact details as the policy pages (content/legal/*.md). */}
        <div>
          <div className="pb-1.5 font-sans text-[13px] font-semibold uppercase tracking-[0.12em] text-text-7">
            {t("contact")}
          </div>
          <a
            href="mailto:support@cheriai.co"
            className="flex items-center gap-2.5 py-1 font-sans text-sm text-text-2 transition-colors hover:text-text-1"
          >
            <ContactIcon name="mail" />
            support@cheriai.co
          </a>
          <a
            href="tel:+15595231395"
            className="flex items-center gap-2.5 py-1 font-sans text-sm text-text-2 transition-colors hover:text-text-1"
          >
            <ContactIcon name="phone" />
            +1 (559) 523-1395
          </a>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
          {[
            { href: legalTab("terms").href, label: "Terms of Service" },
            { href: legalTab("privacy").href, label: legalTab("privacy").tab },
            { href: legalTab("support").href, label: legalTab("support").tab },
            { href: legalTab("refund").href, label: legalTab("refund").tab },
          ].map((l) => (
            <Link
              key={l.label}
              href={l.href}
              onClick={() => onNavigate(l.href)}
              className="font-sans text-sm text-text-6 transition-colors hover:text-text-2"
            >
              {l.label}
            </Link>
          ))}
        </div>
        {/* Legal entity line — English-only, not translated. */}
        <p className="mt-4 font-sans text-sm text-text-7">
          © {COPYRIGHT_YEAR} Lif3 Style Solutions LLC. Chèri™. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

function ContactIcon({ name }: { name: "mail" | "phone" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-text-6"
      aria-hidden
    >
      {name === "mail" ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </>
      ) : (
        <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
      )}
    </svg>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 pb-1.5 font-sans text-[13px] font-semibold uppercase tracking-[0.12em] text-text-7">
      {children}
    </div>
  );
}

export function MenuIcon({ name, className }: { name: "sidebar" | "more"; className?: string }) {
  if (name === "more") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <circle cx="8" cy="8" r="2.1" />
        <circle cx="16" cy="8" r="2.1" />
        <circle cx="8" cy="16" r="2.1" />
        <circle cx="16" cy="16" r="2.1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} className={className}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" />
      <path d="M9.5 4.5v15" />
    </svg>
  );
}
