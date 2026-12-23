"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/lib/auth/use-session";
import { onDataChanged } from "@/lib/db/storage";
import { onChatError } from "@/lib/chat/service";
import { EMPTY_BALANCE, getMyBalance, type CoinBalance } from "@/lib/db/coins";

/**
 * The signed-in user's Coin balance, fetched once and shared by everything
 * that shows it (nav pill, chat composer, store page, /you).
 *
 * Refetches after any data write (a sent message, a reply) and after a
 * failed reply (its Coins may have come back). `spend()` takes Coins off
 * the displayed balance straight away so the number drops the moment Send
 * is pressed; the next fetch replaces it with the real figure.
 *
 * Guests (anonymous sessions) have no Coins and can't send, so nothing is
 * fetched for them.
 */

interface CoinsContextValue {
  balance: CoinBalance;
  /** True once the balance for the current account has loaded. */
  loaded: boolean;
  /** Signed in with a real (non-guest) account. */
  hasAccount: boolean;
  refresh: () => void;
  /** Optimistically lowers the shown balance. Returns an undo for when the send fails. */
  spend: (amount: number) => () => void;
}

const CoinsContext = createContext<CoinsContextValue | null>(null);

export function CoinsProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useSession();
  const accountId = profile && !profile.is_anonymous ? profile.id : null;

  const [fetched, setFetched] = useState<{ for: string | null; balance: CoinBalance } | null>(null);
  // Optimistic spends not yet reflected in a fetched balance. Each has a
  // sequence number: a fetch only clears the spends made before it started,
  // so a fetch already in flight when Send is pressed can't undo the drop.
  const [pending, setPending] = useState<{ seq: number; amount: number }[]>([]);
  const seqRef = useRef(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const startedAt = seqRef.current;
    const load = accountId ? getMyBalance() : Promise.resolve(EMPTY_BALANCE);
    load
      .then((balance) => {
        if (cancelled) return;
        setFetched({ for: accountId, balance });
        setPending((list) => list.filter((p) => p.seq > startedAt));
      })
      .catch((err) => {
        console.error("CoinsProvider: balance fetch failed", err);
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const offData = onDataChanged(() => refresh());
    const offError = onChatError(() => refresh());
    return () => {
      offData();
      offError();
    };
  }, [refresh]);

  const spend = useCallback((amount: number) => {
    seqRef.current += 1;
    const seq = seqRef.current;
    setPending((list) => [...list, { seq, amount }]);
    return () => setPending((list) => list.filter((p) => p.seq !== seq));
  }, []);

  const value = useMemo<CoinsContextValue>(() => {
    const loaded = !!fetched && fetched.for === accountId;
    const base = loaded ? fetched!.balance : EMPTY_BALANCE;
    const pendingTotal = pending.reduce((sum, p) => sum + p.amount, 0);
    // Free Coins are spent first, so the optimistic drop comes off those.
    const fromBonus = Math.min(pendingTotal, base.bonus);
    const balance: CoinBalance = {
      total: Math.max(0, base.total - pendingTotal),
      bonus: base.bonus - fromBonus,
      purchased: Math.max(0, base.purchased - (pendingTotal - fromBonus)),
    };
    return { balance, loaded, hasAccount: !!accountId, refresh, spend };
  }, [fetched, accountId, pending, refresh, spend]);

  return <CoinsContext.Provider value={value}>{children}</CoinsContext.Provider>;
}

export function useCoins(): CoinsContextValue {
  const ctx = useContext(CoinsContext);
  if (!ctx) throw new Error("useCoins must be used inside CoinsProvider");
  return ctx;
}
