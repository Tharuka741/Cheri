"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn, containsSinhala } from "@/lib/utils";

type Line = {
  from: "her" | "me";
  key: "m1" | "m2" | "m3" | "m4" | "m5" | "m6";
};

// She opens the conversation (the product's whole point), then a short,
// real-feeling exchange that shows memory (m4) and Singlish (m2/m6).
const SCRIPT: Line[] = [
  { from: "her", key: "m1" },
  { from: "me", key: "m2" },
  { from: "her", key: "m3" },
  { from: "her", key: "m4" },
  { from: "me", key: "m5" },
  { from: "her", key: "m6" },
];

const HOLD_MS = 5200;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** A chat thread that writes itself on a loop: typing dots, staggered texts, a "Seen" receipt. */
export function HeroChat() {
  const t = useTranslations("landing.demo");
  const [count, setCount] = useState(0);
  const [typing, setTyping] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      // Show the whole thread at once, no typing sequence.
      const id = setTimeout(() => setCount(SCRIPT.length), 0);
      return () => clearTimeout(id);
    }
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms);
      });

    async function run() {
      while (!cancelled) {
        setFading(false);
        setCount(0);
        await wait(700);
        for (let i = 0; i < SCRIPT.length && !cancelled; i++) {
          const line = SCRIPT[i];
          const length = t(line.key).length;
          if (line.from === "her") {
            await wait(i === 0 ? 300 : 650);
            setTyping(true);
            await wait(Math.min(2200, Math.max(950, length * 32)));
            setTyping(false);
          } else {
            await wait(1300);
          }
          if (cancelled) return;
          setCount(i + 1);
        }
        await wait(HOLD_MS);
        setFading(true);
        await wait(700);
      }
    }
    run();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [t]);

  const shown = SCRIPT.slice(0, count);
  const lastMeIndex = shown.map((l) => l.from).lastIndexOf("me");
  // "Seen" sits under her latest-read message from you, once she has started answering it.
  const showSeen =
    lastMeIndex >= 0 && (typing || lastMeIndex < shown.length - 1);
  const remembered = count >= 4;

  return (
    <div className="relative mx-auto w-full max-w-[400px]">
      {/* Memory chip that pops when she brings up Monday. */}
      <div
        aria-hidden
        className={cn(
          "absolute -bottom-4 -left-3 z-20 hidden rounded-full border border-white/12 bg-[#1b1020]/90 px-3.5 py-2 font-sans text-[12px] font-semibold text-text-2 shadow-modal backdrop-blur-xl transition-all duration-700 sm:-left-10 sm:block",
          remembered && !fading
            ? "translate-x-0 opacity-100"
            : "-translate-x-3 opacity-0",
        )}
      >
        <span className="mr-1.5 inline-block size-2 rounded-full bg-cherry align-middle shadow-[0_0_10px_#ff2e93]" />
        <span className={cn(containsSinhala(t("memory")) && "font-sinhala")}>
          {t("memory")}
        </span>
      </div>

      <div className="animate-bob relative overflow-hidden rounded-[30px] border border-white/10 bg-[#140c1a]/80 shadow-preview backdrop-blur-2xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(255,46,147,0.16),transparent)]" />
        {/* Header */}
        <div className="relative flex items-center gap-3 border-b border-white/6 px-5 py-4">
          <div className="relative">
            <Image
              src="/avatars/avatar-2.jpg"
              alt=""
              width={44}
              height={44}
              priority
              className="size-11 rounded-full object-cover ring-2 ring-cherry/60"
            />
            <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#140c1a] bg-[#3ddc84]" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-[17px] font-semibold text-text-1">
              {t("name")}
            </p>
            <p
              className={cn(
                "font-sans text-[12.5px] transition-colors",
                typing ? "text-wordmark" : "text-text-6",
              )}
            >
              {typing ? t("typing") : t("online")}
            </p>
          </div>
        </div>

        {/* Thread — fixed height, newest at the bottom, older lines fade out under the header. */}
        <div
          className={cn(
            "relative flex h-[380px] flex-col justify-end gap-2 px-4 pb-5 pt-6 transition-opacity duration-700 sm:h-[400px]",
            fading ? "opacity-0" : "opacity-100",
          )}
          style={{
            maskImage: "linear-gradient(to bottom, transparent 0, #000 64px)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0, #000 64px)",
          }}
          aria-live="off"
        >
          {shown.map((line, i) => {
            const text = t(line.key);
            const mine = line.from === "me";
            const groupedWithNext = shown[i + 1]?.from === line.from;
            return (
              <div
                key={line.key}
                className={cn(
                  "flex flex-col",
                  mine ? "items-end" : "items-start",
                )}
              >
                <p
                  className={cn(
                    "animate-fade-slide-up max-w-[82%] px-4 py-2.5 font-sans text-[14.5px] leading-snug",
                    containsSinhala(text) && "font-sinhala",
                    mine
                      ? "gradient-primary rounded-[20px] rounded-br-md text-white shadow-[0_10px_24px_-12px_rgba(255,31,143,0.9)]"
                      : "rounded-[20px] rounded-bl-md bg-white/8 text-text-1",
                    groupedWithNext &&
                      (mine ? "rounded-br-[20px]" : "rounded-bl-[20px]"),
                  )}
                >
                  {text}
                </p>
                {mine && i === lastMeIndex && showSeen && (
                  <span className="animate-fade-in mt-1 pr-1 font-sans text-[11px] text-text-7">
                    {t("seen")} ✓✓
                  </span>
                )}
              </div>
            );
          })}
          {typing && (
            <div className="animate-fade-in flex w-fit items-center gap-1 rounded-[20px] rounded-bl-md bg-white/8 px-4 py-3.5">
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className="size-1.5 animate-bounce rounded-full bg-text-4"
                  style={{
                    animationDelay: `${d * 140}ms`,
                    animationDuration: "1s",
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
