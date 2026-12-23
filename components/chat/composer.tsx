"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { MAX_USER_MESSAGE_LENGTH } from "@/lib/coins/packs";

const MAX_HEIGHT_PX = 160;
/** The character counter appears from here on. */
const COUNTER_FROM = MAX_USER_MESSAGE_LENGTH - 100;

export function Composer({
  companionName,
  onSend,
  outOfCoins = false,
  lowBalance = null,
}: {
  companionName: string;
  /** Replaces the input with "You're out of Coins · Get more". The chat stays readable. */
  outOfCoins?: boolean;
  /** When set (balance at or below the low threshold), a small "N Coins left" note shows above the input. */
  lowBalance?: number | null;
  // No `disabled`-while-replying gate on purpose: the user can send another
  // message (or several) while the companion is still generating a reply —
  // see lib/chat/service.ts's per-companion generation queue, which is what
  // makes this safe (it never races or loses a message).
  onSend: (content: string) => void;
}) {
  const t = useTranslations("chat");
  const tCoins = useTranslations("coins");
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function resize(el: HTMLTextAreaElement) {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }

  function submit() {
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > MAX_USER_MESSAGE_LENGTH) return;
    onSend(trimmed);
    setValue("");
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submit();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  if (outOfCoins) {
    return (
      <div className="px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-8 sm:pb-6 sm:pt-4">
        <div className="flex items-center justify-between gap-3 rounded-[28px] border border-[rgba(255,46,147,0.32)] bg-[rgba(255,46,147,0.08)] px-5 py-3 backdrop-blur-xl">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text-1">{tCoins("outOfCoins")}</p>
            <p className="text-xs text-text-5">{tCoins("outOfCoinsBody", { name: companionName })}</p>
          </div>
          <Link
            href="/coins"
            className="shrink-0 rounded-full gradient-primary px-4 py-2 text-sm font-semibold text-white transition-transform hover:scale-[1.03]"
          >
            {tCoins("getMore")}
          </Link>
        </div>
      </div>
    );
  }

  const showCounter = value.length >= COUNTER_FROM;

  return (
    // On phones: clears the home-indicator area at rest, and while typing
    // (focus-within, keyboard open) drops that inset and the disclaimer so
    // more of the conversation stays visible above the keyboard.
    <div className="group px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 max-lg:focus-within:pb-2 sm:px-8 sm:pb-6 sm:pt-4">
      {lowBalance !== null && (
        <p className="mb-2 text-center text-xs text-text-5">
          {tCoins("lowBalance", { count: lowBalance })}
          {" · "}
          <Link href="/coins" className="font-semibold text-[#FF7FBB] underline-offset-2 hover:underline">
            {tCoins("getMore")}
          </Link>
        </p>
      )}
      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-3 rounded-[28px] bg-white/[0.06] px-3 py-2 backdrop-blur-xl"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            resize(e.target);
          }}
          onKeyDown={handleKeyDown}
          maxLength={MAX_USER_MESSAGE_LENGTH}
          enterKeyHint="send"
          placeholder={t("placeholder", { name: companionName })}
          className="max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-[15px] leading-relaxed text-text-1 placeholder:text-text-7 outline-none"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          // Tapping Send would otherwise blur the textarea and close the
          // phone keyboard after every message.
          onPointerDown={(e) => e.preventDefault()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full gradient-ring text-white transition-opacity disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
            <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </form>
      {showCounter && (
        <p
          className={`mt-1.5 text-right text-[11px] tabular-nums ${value.length >= MAX_USER_MESSAGE_LENGTH ? "text-danger-body" : "text-text-7"}`}
          aria-live="polite"
        >
          {value.length}/{MAX_USER_MESSAGE_LENGTH}
        </p>
      )}
      <p className="mt-2 text-center text-[11px] text-text-8 max-lg:group-focus-within:hidden sm:mt-3 sm:text-xs">{t("disclaimer")}</p>
    </div>
  );
}
