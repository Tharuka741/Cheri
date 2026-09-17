"use client";

import { usePathname } from "@/lib/i18n/navigation";
import { ChatList } from "@/components/chat/chat-list";
import { useCompanionCount } from "@/lib/chat/use-companion-count";
import { cn } from "@/lib/utils";

export default function ChatsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const companionCount = useCompanionCount();
  // A companion is open (e.g. /chats/abc123) vs. the bare /chats list route.
  const isConversationOpen = pathname !== "/chats";

  // On mobile there's only room for one pane. Normally that's the list at
  // /chats and the conversation at /chats/[id] — but with zero companions
  // there's nothing to list, so the detail pane's "create your first
  // companion" prompt takes over instead of an empty list.
  const showListOnMobile = !isConversationOpen && companionCount > 0;
  const showDetailOnMobile = isConversationOpen || companionCount === 0;

  return (
    <div className="flex h-full">
      {/*
        These two panes are deliberately `block`/`hidden lg:block`, not
        `flex`/`hidden lg:flex`: each wraps a single child, and making the
        wrapper itself a flex container would turn that child into a flex
        item sized by shrink-to-fit content instead of stretching to fill
        the pane — which is exactly what left a large dead gap next to a
        narrower-than-expected conversation.
      */}
      <div
        className={cn(
          "w-full shrink-0 border-r border-white/7 lg:block lg:w-[360px]",
          showListOnMobile ? "block" : "hidden lg:block"
        )}
      >
        <ChatList className="h-full w-full" />
      </div>
      <div className={cn("min-w-0 flex-1", showDetailOnMobile ? "block" : "hidden lg:block")}>{children}</div>
    </div>
  );
}
