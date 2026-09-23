import { cn } from "@/lib/utils";

/** Small count pill — same visual language as chat-list.tsx's per-conversation unread badge, reused wherever an aggregate unread count needs to show (nav items, etc). Renders nothing at 0. */
export function NotificationBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full gradient-primary px-1.5 text-[11px] font-semibold text-white",
        className
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
