"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export function NotificationButton() {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/6 text-text-3 hover:bg-white/10"
      >
        <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth={1.85}>
          <path d="M6 9.6c0-3.6 2.5-6.2 6-6.2s6 2.6 6 6.2c0 4.4 1.4 5.8 2 6.4H4c.6-.6 2-2 2-6.4Z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.2 19a2 2 0 0 0 3.6 0" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-[calc(100%+10px)] z-20 w-72 origin-top-right animate-scale-in rounded-menu border border-white/12 bg-[rgba(32,20,38,0.94)] p-4 shadow-modal backdrop-blur-2xl">
            <p className="text-sm text-text-4">{t("noNotifications")}</p>
          </div>
        </>
      )}
    </div>
  );
}
