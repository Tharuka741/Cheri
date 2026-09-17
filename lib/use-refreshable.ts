"use client";

import { useMemo, useState } from "react";

/**
 * Derives a value from a synchronous external source (our localStorage-backed
 * db layer) during render instead of via a setState-in-effect, and exposes
 * `refresh()` to force recomputation after a mutation the store can't notify
 * us about on its own (e.g. a delete triggered by this same component).
 */
export function useRefreshable<T>(compute: () => T, deps: unknown[]): [T, () => void] {
  const [tick, setTick] = useState(0);
  const depsKey = JSON.stringify(deps);
  // A generic wrapper necessarily forwards `compute` rather than inlining a
  // literal function expression, which these two rules otherwise expect.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const value = useMemo(compute, [depsKey, tick]);
  return [value, () => setTick((t) => t + 1)];
}
