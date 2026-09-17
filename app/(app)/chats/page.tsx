"use client";

import { useTranslations } from "next-intl";
import { useCompanionCount } from "@/lib/chat/use-companion-count";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonalityIcon } from "@/components/ui/personality-icon";

function ChatBubbleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.85}>
      <path
        d="M20.5 12.1c0 4-3.8 7.3-8.5 7.3-.9 0-1.8-.1-2.6-.3L5 20.8l1.2-3.2a7 7 0 0 1-2.7-5.5c0-4 3.8-7.3 8.5-7.3s8.5 3.3 8.5 7.3Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ChatsPlaceholderPage() {
  const t = useTranslations("chats");
  const companionCount = useCompanionCount();

  return (
    <div className="flex h-full items-center justify-center">
      {companionCount === 0 ? (
        <EmptyState
          tone="accent"
          icon={<PersonalityIcon icon="bolt" className="h-8 w-8" />}
          title={t("emptyTitle")}
          subtitle={t("emptySubtitle")}
          ctaLabel={t("emptyCta")}
          ctaHref="/create"
        />
      ) : (
        <EmptyState
          tone="muted"
          icon={<ChatBubbleIcon />}
          title={t("selectTitle")}
          subtitle={t("selectSubtitle")}
          ctaLabel={t("selectCta")}
          ctaHref="/discover"
        />
      )}
    </div>
  );
}
