/**
 * Coin packs and Coin rules (PROGRESS.md §53). Shared by the store page and,
 * from Step 3, by the payment route, which must take the price from here,
 * never from the browser.
 */

export interface CoinPack {
  id: "starter" | "popular" | "value" | "big";
  coins: number;
  bonusCoins: number;
  /** Whole rupees. */
  priceLkr: number;
  /** Shown as "Most popular". */
  highlight?: boolean;
}

export const COIN_PACKS: readonly CoinPack[] = [
  { id: "starter", coins: 100, bonusCoins: 0, priceLkr: 490 },
  { id: "popular", coins: 300, bonusCoins: 30, priceLkr: 1290, highlight: true },
  { id: "value", coins: 800, bonusCoins: 120, priceLkr: 2990 },
  { id: "big", coins: 2000, bonusCoins: 400, priceLkr: 6490 },
];

export function getCoinPack(id: string): CoinPack | undefined {
  return COIN_PACKS.find((p) => p.id === id);
}

/** Coins one sent message costs. */
export const COINS_PER_MESSAGE = 1;
/** Longest message a user can send, in characters. Enforced by the database too. */
export const MAX_USER_MESSAGE_LENGTH = 1000;
/** At or below this balance the chat shows a low-balance note. */
export const LOW_BALANCE_THRESHOLD = 5;

/** Postgres error hints raised by the Coins trigger (migrations …100100_coins_enforce.sql). */
export const INSUFFICIENT_COINS = "insufficient_coins";
export const MESSAGE_TOO_LONG = "message_too_long";

/** True if a Supabase/PostgREST error is the "out of Coins" error. */
export function isInsufficientCoinsError(err: unknown): boolean {
  return errorMentions(err, INSUFFICIENT_COINS);
}

/** True if a Supabase/PostgREST error is the "message too long" error. */
export function isMessageTooLongError(err: unknown): boolean {
  return errorMentions(err, MESSAGE_TOO_LONG);
}

function errorMentions(err: unknown, code: string): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { message?: unknown; hint?: unknown };
  return e.message === code || e.hint === code || (typeof e.message === "string" && e.message.includes(code));
}

export function formatLkr(amount: number, locale: string): string {
  return `LKR ${amount.toLocaleString(locale === "si" ? "si-LK" : "en-LK")}`;
}
