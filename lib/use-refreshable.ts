"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Async version of the original synchronous `useRefreshable` — the
 * Supabase-backed data layer (lib/db/companions.ts and friends) is
 * inherently network-bound, so `compute` can no longer run inside
 * `useMemo` during render the way it did against localStorage. This fetches
 * in a `useEffect` instead, starting from `initialValue` (shown while the
 * first fetch — or any refresh — is in flight) and exposes `isLoading` so a
 * caller that needs to avoid a "not found" flash before real data arrives
 * can check it explicitly.
 *
 * `value` and "which signature (deps + tick) it was resolved for" are kept
 * as ONE piece of state, compared against the current signature during
 * render to derive `isLoading` — deliberately not a ref: Next's stricter
 * hook rules here both forbid a synchronous setState at the top of an
 * effect body (`react-hooks/set-state-in-effect` — every setState call
 * below happens inside compute()'s async .then()/.catch() instead) AND
 * forbid reading a ref's `.current` during render
 * (`react-hooks/refs` — state, which IS meant to be read during render, is
 * what derives `isLoading` here instead). A plain ref is still used
 * internally for the stale-response request-id guard, but only ever
 * touched inside the effect/callback, never read during render.
 *
 * `refresh()` still just bumps a tick to re-run `compute()`, same contract
 * as before.
 */
export function useRefreshable<T>(
  compute: () => Promise<T>,
  deps: unknown[],
  initialValue: T
): [T, () => void, boolean] {
  const [tick, setTick] = useState(0);
  const depsKey = JSON.stringify(deps);
  const signature = `${depsKey}:${tick}`;
  const [resolved, setResolved] = useState<{ signature: string; value: T }>({
    signature: "",
    value: initialValue,
  });
  const requestIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const requestId = ++requestIdRef.current;

    compute()
      .then((result) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        setResolved({ signature, value: result });
      })
      .catch((error) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        console.error("useRefreshable compute() failed:", error);
        // Marks this signature "settled" (isLoading clears) without
        // discarding whatever value was last successfully resolved.
        setResolved((prev) => ({ ...prev, signature }));
      });

    return () => {
      cancelled = true;
    };
    // `compute` is intentionally excluded — callers pass a fresh closure on
    // every render, same convention the original synchronous version used
    // with useMemo; depsKey is the real dependency list. `signature` is
    // derived from depsKey+tick, already covered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, tick]);

  const isLoading = resolved.signature !== signature;

  return [resolved.value, () => setTick((t) => t + 1), isLoading];
}
