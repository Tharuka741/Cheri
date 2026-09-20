import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({
  size = 40,
  showWordmark = true,
  wordmarkClassName,
  priority = false,
}: {
  size?: number;
  showWordmark?: boolean;
  wordmarkClassName?: string;
  /** Set when this instance renders above the fold (nav/header logos) — it's
   * routinely the LCP element there, and lazy-loading it just delays paint. */
  priority?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Image
        src="/logo-nobg.png"
        alt="Chèri"
        width={size}
        height={size}
        priority={priority}
        className="shrink-0 object-contain drop-shadow-[0_4px_14px_rgba(255,46,147,0.45)]"
        style={{ width: size, height: size }}
      />
      {showWordmark && (
        <span className={cn("font-display text-2xl font-bold text-wordmark", wordmarkClassName)}>Chèri</span>
      )}
    </div>
  );
}
