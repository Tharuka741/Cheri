import { getBrowserClient } from "@/lib/supabase/client";

/**
 * Read-only access to the signed-in user's Coins. RLS returns only the
 * caller's own rows, and browsers have no write access at all: every change
 * happens in database functions (supabase/migrations/…_coins.sql).
 */

export interface CoinBalance {
  total: number;
  /** Free Coins (sign-up, grants, pack bonuses). Spent first. */
  bonus: number;
  /** Coins from packs bought. Never expire. */
  purchased: number;
}

export interface CoinLedgerEntry {
  id: number;
  delta: number;
  reason:
    | "signup_bonus"
    | "tester_grant"
    | "admin_grant"
    | "admin_adjust"
    | "purchase"
    | "purchase_bonus"
    | "purchase_refund"
    | "message"
    | "message_refund";
  note: string | null;
  created_at: string;
}

export const EMPTY_BALANCE: CoinBalance = { total: 0, bonus: 0, purchased: 0 };

export async function getMyBalance(): Promise<CoinBalance> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("coin_lots")
    .select("remaining, is_bonus, expires_at")
    .gt("remaining", 0);
  if (error) throw error;
  const now = Date.now();
  let bonus = 0;
  let purchased = 0;
  for (const lot of data ?? []) {
    if (lot.expires_at && new Date(lot.expires_at).getTime() <= now) continue;
    if (lot.is_bonus) bonus += lot.remaining;
    else purchased += lot.remaining;
  }
  return { total: bonus + purchased, bonus, purchased };
}

/** Newest first. Message charges and refunds are included. */
export async function listMyLedger(limit = 50): Promise<CoinLedgerEntry[]> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase
    .from("coin_ledger")
    .select("id, delta, reason, note, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as CoinLedgerEntry[];
}
