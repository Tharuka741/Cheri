import { getPersonality } from "@/lib/personalities";
import type { PersonalityId } from "@/types/database";
import { cn } from "@/lib/utils";

export function PersonalityBadge({
  personality,
  className,
}: {
  personality: PersonalityId;
  className?: string;
}) {
  const p = getPersonality(personality);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
        className
      )}
      style={{ backgroundColor: `${p.tint}29`, color: p.tint }}
    >
      {p.name.toUpperCase()}
    </span>
  );
}
