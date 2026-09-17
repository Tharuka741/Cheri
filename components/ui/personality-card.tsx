import { Link } from "@/lib/i18n/navigation";
import type { Personality } from "@/lib/personalities";
import { PersonalityIcon } from "./personality-icon";
import { cn } from "@/lib/utils";

/** Landing-page "Six personalities" showcase card: icon, name, tagline. */
export function PersonalityCard({
  personality,
  featured = false,
  href,
}: {
  personality: Personality;
  featured?: boolean;
  href?: string;
}) {
  const content = (
    <div
      className={cn(
        "rounded-feature border p-7",
        featured
          ? "border-cherry/28 bg-[linear-gradient(150deg,rgba(255,46,147,.14),rgba(255,255,255,.03))]"
          : "border-white/8 bg-white/[0.03]"
      )}
    >
      <div
        className="flex h-[52px] w-[52px] items-center justify-center rounded-full"
        style={{ backgroundImage: `linear-gradient(140deg, ${personality.gradient[0]}, ${personality.gradient[1]})` }}
      >
        <PersonalityIcon icon={personality.icon} className="h-[54%] w-[54%]" />
      </div>
      <div className="mt-5 font-display text-2xl font-semibold text-text-1">{personality.name}</div>
      <div
        className="mt-2.5 text-base leading-snug"
        style={{ color: featured ? "#FFA7D1" : "#B4A6BC" }}
      >
        {personality.tagline}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block transition-transform hover:-translate-y-0.5">
        {content}
      </Link>
    );
  }

  return content;
}
