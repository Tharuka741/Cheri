"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { useCoins } from "@/lib/coins/coins-provider";
import { LOW_BALANCE_THRESHOLD } from "@/lib/coins/packs";
import { cn } from "@/lib/utils";
import { CoinIcon } from "./coin-icon";

/** Header balance pill for signed-in (non-guest) accounts. Links to the Coins page. */
export function CoinBalancePill({ compact = false, className }: { compact?: boolean; className?: string }) {
  const t = useTranslations("coins");
  const { balance, loaded, hasAccount } = useCoins();
  if (!hasAccount) return null;
  const low = loaded && balance.total <= LOW_BALANCE_THRESHOLD;

  return (
    <Link
      href="/coins"
      aria-label={t("balanceAria", { count: balance.total })}
      className={cn(
        "flex items-center gap-1.5 rounded-full bg-white/6 pl-1.5 pr-3 font-sans font-semibold tabular-nums hover:bg-white/10",
        compact ? "h-9 text-[13px]" : "h-10 text-sm",
        low ? "text-[#FF7FBB]" : "text-text-2",
        className
      )}
    >
      <CoinIcon className={compact ? "h-[22px] w-[22px]" : "h-6 w-6"} />
      <span className={cn("min-w-[1ch] transition-opacity", !loaded && "opacity-0")}>
        {balance.total.toLocaleString()}
      </span>
    </Link>
  );
}
