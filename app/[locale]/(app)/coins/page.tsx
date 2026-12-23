"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { useCoins } from "@/lib/coins/coins-provider";
import { COIN_PACKS, formatLkr, type CoinPack } from "@/lib/coins/packs";
import { listMyLedger, type CoinLedgerEntry } from "@/lib/db/coins";
import { useRefreshable } from "@/lib/use-refreshable";
import { CoinIcon } from "@/components/coins/coin-icon";
import { PageGlow } from "@/components/ui/page-glow";
import { cn } from "@/lib/utils";

const HISTORY_LIMIT = 100;

/**
 * Coins page: balance, the four packs, and history.
 *
 * Buying isn't wired up yet (Step 3, Dialog Pay Business), so every pack's
 * button is a disabled "Coming soon". Signed-out visitors and guests see the
 * packs with a sign-up prompt instead of a balance.
 */
export default function CoinsPage() {
  const t = useTranslations("coins");
  const locale = useLocale();
  const { balance, loaded, hasAccount } = useCoins();

  const [ledger] = useRefreshable(
    async () => (hasAccount ? listMyLedger(HISTORY_LIMIT) : []),
    [hasAccount, loaded ? balance.total : -1],
    [] as CoinLedgerEntry[]
  );
  const history = groupMessageRows(ledger, locale);

  return (
    <div className="relative isolate animate-fade-in px-5 py-7 sm:px-10">
      <PageGlow className="bg-[radial-gradient(800px_480px_at_70%_0%,rgba(255,46,147,.16),transparent_70%)]" />
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text-1 sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-text-4">{t("howItWorks")}</p>

        {hasAccount ? (
          <section className="mt-7 rounded-tile border border-[rgba(255,46,147,0.3)] bg-[linear-gradient(135deg,rgba(255,46,147,0.12),rgba(155,54,232,0.1))] p-5 sm:p-7">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-text-5">
              {t("balanceLabel")}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <CoinIcon className="h-10 w-10 sm:h-12 sm:w-12" />
              <span className="font-display text-5xl font-bold leading-none text-text-1 tabular-nums sm:text-6xl">
                {loaded ? balance.total.toLocaleString(locale) : "–"}
              </span>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-4">
              <span>
                {t("freeCoins")}:{" "}
                <span className="font-semibold text-text-2 tabular-nums">{balance.bonus.toLocaleString(locale)}</span>
              </span>
              <span>
                {t("purchasedCoins")}:{" "}
                <span className="font-semibold text-text-2 tabular-nums">{balance.purchased.toLocaleString(locale)}</span>
              </span>
            </div>
            <p className="mt-2 text-xs text-text-6">{t("freeFirst")}</p>
          </section>
        ) : (
          <section className="mt-7 flex flex-col items-start gap-4 rounded-tile border border-white/8 bg-white/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <p className="text-[15px] text-text-3">{t("signUpBonus")}</p>
            <Link
              href="/signup?next=/coins"
              className="rounded-full gradient-primary px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(255,46,147,0.35)]"
            >
              {t("signUpToBuy")}
            </Link>
          </section>
        )}

        <h2 className="mt-10 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-text-5">
          {t("packsTitle")}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COIN_PACKS.map((pack) => (
            <PackCard key={pack.id} pack={pack} locale={locale} />
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-text-5">{t("paymentsSoon")}</p>

        {hasAccount && (
          <>
            <h2 className="mt-10 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-text-5">
              {t("historyTitle")}
            </h2>
            <div className="mt-4 rounded-tile border border-white/8 bg-white/[0.03] p-2">
              {history.length === 0 ? (
                <p className="px-3.5 py-4 text-sm text-text-5">{t("historyEmpty")}</p>
              ) : (
                <ul>
                  {history.map((row) => (
                    <li key={row.key} className="flex items-center gap-3 px-3.5 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-text-1">
                          {t(`reason.${row.reason}`)}
                          {row.count > 1 && <span className="font-normal text-text-5"> × {row.count}</span>}
                        </div>
                        <div className="text-xs text-text-6">{row.when}</div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-semibold tabular-nums",
                          row.delta > 0 ? "text-[#7BE0A8]" : "text-text-3"
                        )}
                      >
                        {row.delta > 0 ? "+" : "−"}
                        {Math.abs(row.delta).toLocaleString(locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {ledger.length >= HISTORY_LIMIT && (
              <p className="mt-2 text-xs text-text-6">{t("historyMore", { count: HISTORY_LIMIT })}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PackCard({ pack, locale }: { pack: CoinPack; locale: string }) {
  const t = useTranslations("coins");
  const total = pack.coins + pack.bonusCoins;
  const perMessage = (pack.priceLkr / total).toFixed(2);

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-tile border p-5",
        pack.highlight
          ? "border-[rgba(255,46,147,0.55)] bg-[rgba(255,46,147,0.07)] shadow-[0_0_32px_rgba(255,46,147,0.18)]"
          : "border-white/8 bg-white/[0.03]"
      )}
    >
      {pack.highlight && (
        <span className="absolute -top-3 left-5 rounded-full gradient-primary px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
          {t("mostPopular")}
        </span>
      )}
      <div className="flex items-center gap-2">
        <CoinIcon className="h-6 w-6" />
        <span className="font-display text-3xl font-bold text-text-1 tabular-nums">{total.toLocaleString(locale)}</span>
      </div>
      <div className="mt-1 h-5 text-sm text-[#FF7FBB]">
        {pack.bonusCoins > 0 && t("packBonus", { count: pack.bonusCoins.toLocaleString(locale) })}
      </div>
      <div className="mt-4 font-display text-xl font-semibold text-text-1">{formatLkr(pack.priceLkr, locale)}</div>
      <div className="mt-0.5 text-xs text-text-6">{t("perMessage", { price: perMessage })}</div>
      <button
        type="button"
        disabled
        className="mt-5 w-full cursor-not-allowed rounded-full border border-white/12 bg-white/6 py-2.5 text-sm font-semibold text-text-5"
      >
        {t("comingSoon")}
      </button>
    </div>
  );
}

interface HistoryRow {
  key: string;
  reason: CoinLedgerEntry["reason"];
  delta: number;
  count: number;
  when: string;
}

/**
 * One ledger row per message sent would bury everything else, so a run of
 * consecutive "message" charges on the same day shows as one line ("× 12").
 */
function groupMessageRows(entries: CoinLedgerEntry[], locale: string): HistoryRow[] {
  const dateFmt = new Intl.DateTimeFormat(locale === "si" ? "si-LK" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  const timeFmt = new Intl.DateTimeFormat(locale === "si" ? "si-LK" : "en-GB", { hour: "numeric", minute: "2-digit" });
  const rows: HistoryRow[] = [];
  let lastDay = "";
  for (const e of entries) {
    const d = new Date(e.created_at);
    const day = dateFmt.format(d);
    const prev = rows[rows.length - 1];
    if (e.reason === "message" && prev && prev.reason === "message" && day === lastDay) {
      prev.delta += e.delta;
      prev.count += 1;
      continue;
    }
    rows.push({
      key: String(e.id),
      reason: e.reason,
      delta: e.delta,
      count: 1,
      when: e.reason === "message" ? day : `${day}, ${timeFmt.format(d)}`,
    });
    lastDay = day;
  }
  return rows;
}
