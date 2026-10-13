"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn, containsSinhala } from "@/lib/utils";

/** Ticks every `ms` unless the visitor prefers reduced motion. */
function useTicker(ms: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return tick;
}

/** Memory chips; one at a time lights up, like it just came back to her. */
export function MemoryDemo() {
  const t = useTranslations("landing.features");
  const chips = t.raw("memoryChips") as string[];
  const tick = useTicker(1800);
  const active = tick % chips.length;

  return (
    <div className="flex flex-wrap content-center justify-center gap-2.5 px-2">
      {chips.map((chip, i) => (
        <span
          key={chip}
          className={cn(
            "rounded-full border px-3.5 py-2 font-sans text-[13px] font-semibold transition-all duration-500",
            containsSinhala(chip) && "font-sinhala",
            i === active
              ? "scale-105 border-cherry/60 bg-cherry/15 text-text-1 shadow-[0_0_24px_-4px_rgba(255,46,147,0.6)]"
              : "border-white/8 bg-white/4 text-text-6",
          )}
        >
          {chip}
        </span>
      ))}
    </div>
  );
}

/** One bubble that slips between English, Sinhala and Singlish. */
export function LanguageDemo() {
  const t = useTranslations("landing.features");
  const lines = t.raw("langLines") as string[];
  const tick = useTicker(2600);
  const current = tick % lines.length;

  return (
    <div className="relative mx-auto grid w-full max-w-[280px] place-items-start">
      {lines.map((line, i) => (
        <p
          key={line}
          aria-hidden={i !== current}
          className={cn(
            "col-start-1 row-start-1 rounded-[20px] rounded-bl-md bg-white/8 px-4 py-3 font-sans text-[15px] leading-snug text-text-1 transition-all duration-700",
            containsSinhala(line) && "font-sinhala",
            i === current
              ? "translate-y-0 opacity-100 blur-0"
              : "translate-y-2 opacity-0 blur-sm",
          )}
        >
          {line}
        </p>
      ))}
      <div className="col-start-1 row-start-2 mt-3 flex gap-1.5">
        {lines.map((line, i) => (
          <span
            key={line}
            className={cn(
              "h-1 rounded-full transition-all duration-500",
              i === current ? "w-6 bg-cherry" : "w-1.5 bg-white/15",
            )}
          />
        ))}
      </div>
    </div>
  );
}

const NOTE_AVATARS = [
  "/avatars/avatar-2.jpg",
  "/avatars/avatar-1.jpg",
  "/avatars/avatar-3.jpg",
];

/** Lock-screen style notifications; the newest slides in on top. */
export function TextsFirstDemo() {
  const t = useTranslations("landing.features");
  const notes = (t.raw("firstNotes") as { name: string; text: string }[]).map(
    (n, i) => ({
      ...n,
      avatar: NOTE_AVATARS[i % NOTE_AVATARS.length],
    }),
  );
  const tick = useTicker(2400);
  const order = notes.map((_, i) => notes[(tick + i) % notes.length]);

  return (
    <div className="relative mx-auto h-[150px] w-full max-w-[290px]">
      {order.map((note, depth) => (
        <div
          key={note.name}
          className="absolute inset-x-0 top-0 flex items-center gap-3 rounded-[18px] border border-white/10 bg-[#1b1020]/90 p-3 shadow-modal backdrop-blur-xl transition-all duration-700"
          style={{
            transform: `translateY(${depth * 26}px) scale(${1 - depth * 0.06})`,
            opacity: 1 - depth * 0.35,
            zIndex: notes.length - depth,
          }}
        >
          <Image
            src={note.avatar}
            alt=""
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-full object-cover"
          />
          <div className="min-w-0">
            <p
              className={cn(
                "font-sans text-[13px] font-bold text-text-1",
                containsSinhala(note.name) && "font-sinhala",
              )}
            >
              {note.name}
            </p>
            <p
              className={cn(
                "truncate font-sans text-[13px] text-text-4",
                containsSinhala(note.text) && "font-sinhala",
              )}
            >
              {note.text}
            </p>
          </div>
          <span className="ml-auto size-2 shrink-0 self-start rounded-full bg-cherry shadow-[0_0_8px_#ff2e93]" />
        </div>
      ))}
    </div>
  );
}
