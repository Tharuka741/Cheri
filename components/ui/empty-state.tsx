import { Link } from "@/lib/i18n/navigation";
import { buttonClasses } from "./button";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  subtitle,
  ctaLabel,
  ctaHref,
  tone = "accent",
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  ctaHref?: string;
  /** "accent" = pink gradient icon + filled CTA (a prompt to act, e.g. create a companion).
   *  "muted" = neutral icon + outline CTA (a passive placeholder, e.g. nothing selected yet). */
  tone?: "accent" | "muted";
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 px-8 text-center">
      {icon && (
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full",
            tone === "accent"
              ? "bg-[radial-gradient(circle_at_50%_40%,rgba(255,46,147,.55),rgba(160,50,232,.35))]"
              : "bg-white/6 text-text-4"
          )}
        >
          {icon}
        </div>
      )}
      <div>
        <div className="font-display text-xl font-semibold text-text-1">{title}</div>
        <p className="mt-1.5 max-w-xs text-[15px] text-text-5">{subtitle}</p>
      </div>
      {ctaLabel && ctaHref && (
        <Link href={ctaHref} className={buttonClasses(tone === "accent" ? "primary" : "secondary", "sm")}>
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
