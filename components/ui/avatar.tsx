import Image from "next/image";
import { cn } from "@/lib/utils";

interface AvatarProps {
  src?: string | null;
  alt?: string;
  initial?: string;
  size?: number;
  ring?: boolean;
  className?: string;
}

export function Avatar({ src, alt = "", initial, size = 48, ring = false, className }: AvatarProps) {
  const inner = (
    <div
      className="relative overflow-hidden rounded-full bg-avatar-bg"
      style={{ width: "100%", height: "100%" }}
    >
      {src ? (
        <Image src={src} alt={alt} fill sizes={`${size}px`} className="object-cover" />
      ) : initial ? (
        <div className="flex h-full w-full items-center justify-center font-display text-[0.4em] font-bold text-sweetheart">
          {initial}
        </div>
      ) : (
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg,#2A1B33 0 5px,#33203E 5px 10px)",
          }}
        />
      )}
    </div>
  );

  if (!ring) {
    return (
      <div className={cn("shrink-0 rounded-full", className)} style={{ width: size, height: size, fontSize: size }}>
        {inner}
      </div>
    );
  }

  return (
    <div
      className={cn("shrink-0 rounded-full p-[2px] gradient-ring", className)}
      style={{ width: size, height: size, fontSize: size }}
    >
      {inner}
    </div>
  );
}
