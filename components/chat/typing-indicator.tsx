import { Avatar } from "@/components/ui/avatar";
import { useTranslations } from "next-intl";

export function TypingIndicator({ name, avatar }: { name: string; avatar?: string | null }) {
  const t = useTranslations("chat");

  return (
    <div className="flex animate-fade-in items-end gap-2.5">
      <Avatar src={avatar} size={36} />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 rounded-[24px_24px_24px_8px] border border-white/7 bg-white/7 px-4.5 py-3.5">
          <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-sweetheart" />
          <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-sweetheart/60 [animation-delay:150ms]" />
          <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-sweetheart/30 [animation-delay:300ms]" />
        </div>
        <span className="px-1 text-xs text-text-5">{t("typing", { name })}</span>
      </div>
    </div>
  );
}
