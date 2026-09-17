import { Link } from "@/lib/i18n/navigation";
import type { Personality } from "@/lib/personalities";
import { PersonalityIcon } from "./personality-icon";
import { buttonClasses } from "./button";
import { cn } from "@/lib/utils";

export function PersonalityDiscoverCard({
  personality,
  featured = false,
  tags,
}: {
  personality: Personality;
  featured?: boolean;
  tags?: string[];
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-feature border p-6",
        featured
          ? "border-cherry/30 bg-[linear-gradient(150deg,rgba(255,46,147,.16),rgba(255,255,255,.03))]"
          : "border-white/8 bg-white/[0.03]"
      )}
    >
      <div className="flex items-start justify-between">
        <div
          className="flex h-[52px] w-[52px] items-center justify-center rounded-full"
          style={{
            backgroundImage: `linear-gradient(140deg, ${personality.gradient[0]}, ${personality.gradient[1]})`,
          }}
        >
          <PersonalityIcon icon={personality.icon} className="h-[54%] w-[54%]" />
        </div>
        {featured && (
          <span className="rounded-full border border-white/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FFA7D1]">
            Most chosen
          </span>
        )}
      </div>

      <div className="mt-5 font-display text-2xl font-semibold text-text-1">{personality.name}</div>

      {tags && tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className={cn(
                "rounded-full px-3 py-1 text-sm",
                featured ? "bg-white/8 text-text-1" : "bg-white/6 text-text-3"
              )}
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-5 border-t border-white/8 pt-5 text-[15px] leading-snug text-text-1/90">
        <span className={personality.quoteLocale === "si" ? "font-sinhala" : undefined}>
          &ldquo;{personality.quote}&rdquo;
        </span>
      </div>

      <Link
        href={`/create?personality=${personality.id}`}
        className={cn(buttonClasses(featured ? "primary" : "secondary", "sm"), "mt-6 w-full")}
      >
        Create with this personality
      </Link>
    </div>
  );
}
