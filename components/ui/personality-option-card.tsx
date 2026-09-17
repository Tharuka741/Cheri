"use client";

import type { Personality } from "@/lib/personalities";
import { PersonalityIcon } from "./personality-icon";
import { cn } from "@/lib/utils";

export function PersonalityOptionCard({
  personality,
  selected,
  onSelect,
}: {
  personality: Personality;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex items-center gap-3 rounded-feature border p-4 text-left transition-colors",
        selected
          ? "border-cherry/55 bg-cherry/12 shadow-[0_0_0_4px_rgba(255,46,147,0.1)]"
          : "border-white/8 bg-white/[0.03] hover:border-white/16"
      )}
    >
      <div
        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full"
        style={{
          backgroundImage: `linear-gradient(140deg, ${personality.gradient[0]}, ${personality.gradient[1]})`,
        }}
      >
        <PersonalityIcon icon={personality.icon} className="h-[54%] w-[54%]" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-display text-[19px] font-semibold text-text-1">{personality.name}</div>
        <div
          className={cn(
            "mt-0.5 font-mono text-xs tracking-[0.06em]",
            selected ? "text-text-1" : "text-text-5"
          )}
        >
          {personality.traits}
        </div>
      </div>
      <div
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
          selected ? "gradient-primary text-white" : "border-2 border-[#4D3F55]"
        )}
      >
        {selected && (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3}>
            <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </button>
  );
}
