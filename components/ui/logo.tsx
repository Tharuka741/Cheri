import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({
  size = 40,
  showWordmark = true,
  wordmarkClassName,
}: {
  size?: number;
  showWordmark?: boolean;
  wordmarkClassName?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex shrink-0 items-center justify-center rounded-icon bg-white shadow-logo"
        style={{ width: size, height: size }}
      >
        <Image src="/logo.png" alt="Chèri" width={size * 0.82} height={size * 0.82} className="object-contain" />
      </div>
      {showWordmark && (
        <span className={cn("font-display text-2xl font-bold text-wordmark", wordmarkClassName)}>Chèri</span>
      )}
    </div>
  );
}
