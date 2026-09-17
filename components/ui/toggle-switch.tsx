"use client";

import { cn } from "@/lib/utils";

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  className?: string;
}

export function ToggleSwitch({ checked, onChange, label, className }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-[30px] w-[52px] shrink-0 rounded-full transition-colors",
        checked ? "gradient-primary" : "bg-white/12",
        className
      )}
    >
      <span
        className={cn(
          "absolute top-[3px] h-6 w-6 rounded-full transition-all",
          checked ? "right-[3px] bg-white" : "left-[3px] bg-text-6"
        )}
      />
    </button>
  );
}
