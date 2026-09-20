import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import type { FeaturedCompanion } from "@/lib/featured-companions";
import { formatCompactNumber } from "@/lib/utils";

export function FeaturedCompanionCard({
  companion,
  originalLabel,
  priority = false,
}: {
  companion: FeaturedCompanion;
  originalLabel: string;
  /** Set on the first visible card — it's routinely the LCP element on
   * Explore once the hero's own image already has priority. */
  priority?: boolean;
}) {
  return (
    <Link
      href={`/companions/${companion.id}`}
      className="group flex flex-col overflow-hidden rounded-tile border border-white/8 bg-avatar-bg shadow-[0_0_0_0_rgba(255,46,147,0)] transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-[0_16px_36px_-14px_rgba(255,46,147,.4)]"
    >
      <div className="relative h-[195px] sm:h-[190px] lg:h-[250px]">
        <div className="absolute inset-0 overflow-hidden bg-avatar-bg">
          <Image
            src={companion.avatar}
            alt={companion.name}
            fill
            sizes="(max-width: 1023px) 45vw, 20vw"
            priority={priority}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-110"
          />
        </div>
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "linear-gradient(180deg,rgba(8,5,10,.55) 0%,transparent 34%,rgba(8,5,10,.78) 100%)",
          }}
        />
        <div
          className="absolute left-3 top-3 text-[13px] font-semibold text-white"
          style={{ textShadow: "0 1px 10px rgba(0,0,0,.8)" }}
        >
          {companion.tag}
        </div>
        <div
          className="absolute bottom-3 right-3 flex items-center gap-2.5 text-[13px] font-semibold text-white"
          style={{ textShadow: "0 1px 10px rgba(0,0,0,.8)" }}
        >
          <span className="inline-flex items-center gap-1">
            <HeartIcon className="h-3.5 w-3.5" />
            {formatCompactNumber(companion.likes)}
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <MessageIcon className="h-3.5 w-3.5" />
            {formatCompactNumber(companion.messages)}
          </span>
        </div>
      </div>

      <div className="p-3 sm:p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-display text-base font-semibold text-text-1 sm:text-lg">{companion.name}</div>
          <span className="hidden h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full border border-white/16 sm:flex">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5 text-text-3">
              <path d="M12 11.6a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2Z" />
              <path d="M5 20c0-3.4 3.1-5.4 7-5.4s7 2 7 5.4" />
            </svg>
          </span>
        </div>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-text-4 sm:text-sm">{companion.greeting}</p>
        <div className="mt-2.5 hidden border-t border-white/7 pt-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-text-7 sm:block">
          {originalLabel}
        </div>
      </div>
    </Link>
  );
}

function HeartIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <path d="M12 20.4s-7.4-4.7-7.4-10.1A4.6 4.6 0 0 1 12 7.1a4.6 4.6 0 0 1 7.4 3.2c0 5.4-7.4 10.1-7.4 10.1Z" />
    </svg>
  );
}

function MessageIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <path d="M20.5 12.1c0 4-3.8 7.3-8.5 7.3-.9 0-1.8-.1-2.6-.3L5 20.8l1.2-3.2a7 7 0 0 1-2.7-5.5c0-4 3.8-7.3 8.5-7.3s8.5 3.3 8.5 7.3Z" />
    </svg>
  );
}
