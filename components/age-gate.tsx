"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/lib/i18n/navigation";
import { isLegalPath } from "@/lib/legal";
import { AGE_GATE_ATTR, UNDERAGE_EXIT_URL, confirmAge } from "@/lib/age-gate";

/**
 * Full-screen 18+ gate. Always rendered in the HTML; hidden by CSS once
 * <html> carries `data-age-ok` (set before paint by AGE_GATE_BOOT_SCRIPT,
 * or by confirmAge()). Not shown on the policy pages, which the gate itself
 * links to and which have to be readable before agreeing to them.
 */
export function AgeGate() {
  const t = useTranslations("ageGate");
  const locale = useLocale();
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDivElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const hidden = isLegalPath(pathname);

  // Focus the main button and keep Tab inside the gate while it's showing.
  useEffect(() => {
    if (hidden || document.documentElement.hasAttribute(AGE_GATE_ATTR)) return;
    enterRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || document.documentElement.hasAttribute(AGE_GATE_ATTR)) return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("a[href], button");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialogRef.current?.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hidden]);

  if (hidden) return null;

  const prefix = locale === "en" ? "" : `/${locale}`;

  return (
    <div
      data-age-gate
      className="fixed inset-0 z-[1000] grid place-items-center overflow-y-auto bg-canvas/80 px-4 py-[max(1.5rem,env(safe-area-inset-top))] backdrop-blur-2xl"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,31,143,0.22),rgba(160,50,232,0.12)_45%,transparent_70%)]"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="age-gate-title"
        aria-describedby="age-gate-body"
        className="animate-scale-in relative w-full max-w-[440px] rounded-card border border-white/10 bg-modal/85 p-7 text-center shadow-modal sm:p-9"
      >
        <h2 id="age-gate-title" className="font-display text-[28px] font-bold leading-tight text-text-1">
          {t("title")}
        </h2>
        <p id="age-gate-body" className="mt-3 font-sans text-[15px] leading-relaxed text-text-3">
          {t("body")}
        </p>

        <button
          ref={enterRef}
          type="button"
          onClick={confirmAge}
          className="gradient-primary mt-7 w-full rounded-full px-6 py-4 font-sans text-[15.5px] font-semibold text-white shadow-cta transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {t("enter")}
        </button>
        <button
          type="button"
          onClick={() => window.location.replace(UNDERAGE_EXIT_URL)}
          className="mt-3 w-full rounded-full border border-white/12 px-6 py-3.5 font-sans text-[15px] font-semibold text-text-3 transition-colors hover:border-white/25 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cherry"
        >
          {t("leave")}
        </button>

        <p className="mt-6 font-sans text-[12.5px] leading-relaxed text-text-7">
          {t.rich("agree", {
            terms: (chunks) => (
              <a href={`${prefix}/terms`} target="_blank" rel="noopener" className="text-text-4 underline underline-offset-2 hover:text-text-2">
                {chunks}
              </a>
            ),
            privacy: (chunks) => (
              <a href={`${prefix}/privacy`} target="_blank" rel="noopener" className="text-text-4 underline underline-offset-2 hover:text-text-2">
                {chunks}
              </a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
