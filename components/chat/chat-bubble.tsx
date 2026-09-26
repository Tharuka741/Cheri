"use client";

import { useTranslations } from "next-intl";
import type { Message } from "@/types/database";
import { Avatar } from "@/components/ui/avatar";
import { cn, containsSinhala, formatTime } from "@/lib/utils";

export function ChatBubble({
  message,
  companionAvatar,
  pending,
}: {
  message: Message;
  companionAvatar?: string | null;
  /** True for an optimistic bubble shown before the real send has been confirmed persisted — a subtle visual hint only, reconciled/removed the moment the real message arrives (see ChatConversationPage). */
  pending?: boolean;
}) {
  const t = useTranslations("chat");
  const isUser = message.sender === "user";
  const isSinhala = containsSinhala(message.content);

  return (
    <div
      className={cn(
        "flex animate-fade-slide-up items-end gap-2.5",
        isUser ? "flex-row-reverse" : "flex-row",
        pending && "opacity-60"
      )}
    >
      {!isUser && <Avatar src={companionAvatar} size={36} />}
      <div
        className={cn(
          "flex max-w-[min(80%,560px)] flex-col gap-1",
          isUser ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "whitespace-pre-wrap px-4.5 py-3 text-[15px] leading-snug",
            isSinhala && "font-sinhala",
            isUser
              ? "rounded-[24px_24px_8px_24px] bg-[linear-gradient(120deg,#FF2E93,#B733D8)] text-white"
              : "rounded-[24px_24px_24px_8px] border border-white/7 bg-white/7 text-[#EFE7F2]"
          )}
        >
          {message.content}
        </div>
        <span className="px-1 text-xs text-text-7">{pending ? t("sending") : formatTime(message.created_at)}</span>
      </div>
    </div>
  );
}
