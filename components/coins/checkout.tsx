"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { useCoins } from "@/lib/coins/coins-provider";
import { cn } from "@/lib/utils";

/**
 * Buying Coins on /coins (PROGRESS.md §53, Step 3).
 *
 * - `useCheckout()`: whether payments are on, the saved card (brand + last
 *   four only), and `buy()`. Buying with no saved card (or "use a different
 *   card") goes to Dialog's payment page, where the card is saved
 *   automatically; with a saved card it's charged directly.
 * - `<OrderStatusBanner>`: after Dialog sends the user back to
 *   /coins?order=…, asks the server until the order settles. The server
 *   re-checks with Dialog each time, so this works even without the webhook.
 */

export interface SavedCard {
  brand: string | null;
  last4: string | null;
  expMonth: string | null;
  expYear: string | null;
}

type CheckoutError = "provider_error" | "rate_limited" | "payments_disabled" | "no_saved_card" | "generic";

export function useCheckout() {
  const locale = useLocale();
  const router = useRouter();
  const { hasAccount, refresh } = useCoins();
  const [state, setState] = useState<{ loaded: boolean; enabled: boolean; card: SavedCard | null }>({
    loaded: false,
    enabled: false,
    card: null,
  });
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [error, setError] = useState<CheckoutError | null>(null);

  const loadCard = useCallback(async () => {
    try {
      const res = await fetch("/api/coins/saved-card", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { enabled: boolean; card: SavedCard | null };
      setState({ loaded: true, enabled: data.enabled, card: data.card });
    } catch {
      setState({ loaded: true, enabled: false, card: null });
    }
  }, []);

  useEffect(() => {
    if (!hasAccount) return;
    let cancelled = false;
    fetch("/api/coins/saved-card", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { enabled: boolean; card: SavedCard | null }) => {
        if (!cancelled) setState({ loaded: true, enabled: data.enabled, card: data.card });
      })
      .catch(() => {
        if (!cancelled) setState({ loaded: true, enabled: false, card: null });
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccount]);

  const buy = useCallback(
    async (packId: string, useSavedCard: boolean) => {
      if (busyPack) return;
      setBusyPack(packId);
      setError(null);
      try {
        const res = await fetch("/api/coins/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            packId,
            locale,
            useSavedCard,
            browser: useSavedCard
              ? {
                  language: navigator.language,
                  tz: new Date().getTimezoneOffset(),
                  colorDepth: window.screen.colorDepth,
                  screenHeight: window.screen.height,
                  screenWidth: window.screen.width,
                }
              : undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          url?: string | null;
          orderId?: string;
          status?: string;
          code?: string;
        };
        if (!res.ok) {
          const code = data.code as CheckoutError | undefined;
          setError(code && ["provider_error", "rate_limited", "payments_disabled", "no_saved_card"].includes(code) ? code : "generic");
          if (code === "no_saved_card") void loadCard();
          setBusyPack(null);
          return;
        }
        if (data.url) {
          // Dialog's payment page (or its bank check for a saved card). Stay "busy" while leaving.
          window.location.assign(data.url);
          return;
        }
        // Saved-card charge settled (or is settling) right here: show it like a return from Dialog.
        if (data.orderId) router.replace(`/coins?order=${data.orderId}`);
        refresh();
        setBusyPack(null);
      } catch {
        setError("generic");
        setBusyPack(null);
      }
    },
    [busyPack, locale, router, refresh, loadCard]
  );

  return { ...state, busyPack, error, buy, reloadCard: loadCard };
}

type OrderState = { status: string; coins: number; bonusCoins: number } | null;

const POLL_INTERVAL_MS = 2000;
const POLL_FOR_MS = 120_000;

export function OrderStatusBanner({ onSettled }: { onSettled?: () => void }) {
  const t = useTranslations("coins");
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order");
  const router = useRouter();
  const pathname = usePathname();
  const { refresh } = useCoins();
  const [order, setOrder] = useState<{ id: string; state: OrderState; gaveUp: boolean } | null>(null);
  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  });

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const started = Date.now();

    const tick = async () => {
      try {
        const res = await fetch(`/api/coins/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
        if (cancelled) return;
        if (res.status === 404 || res.status === 401 || res.status === 403) {
          setOrder({ id: orderId, state: null, gaveUp: true });
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { status: string; coins: number; bonusCoins: number };
          if (cancelled) return;
          setOrder({ id: orderId, state: data, gaveUp: false });
          if (data.status !== "pending" && data.status !== "created") {
            refresh();
            onSettledRef.current?.();
            return;
          }
        }
      } catch {
        // Network blip: try again on the next tick.
      }
      if (cancelled) return;
      if (Date.now() - started > POLL_FOR_MS) {
        setOrder((o) => ({ id: orderId, state: o?.state ?? null, gaveUp: true }));
        return;
      }
      timer = setTimeout(tick, POLL_INTERVAL_MS);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [orderId, refresh]);

  if (!orderId) return null;
  const current = order?.id === orderId ? order : null;
  const status = current?.state?.status ?? "pending";
  const total = (current?.state?.coins ?? 0) + (current?.state?.bonusCoins ?? 0);

  let tone: "ok" | "bad" | "wait" = "wait";
  let text = t("orderPending");
  if (status === "paid") {
    tone = "ok";
    text = t("orderPaid", { count: total.toLocaleString() });
  } else if (status === "failed") {
    tone = "bad";
    text = t("orderFailed");
  } else if (status === "cancelled") {
    tone = "bad";
    text = t("orderCancelled");
  } else if (current?.gaveUp) {
    text = t("orderStillPending");
  }

  return (
    <div
      role="status"
      className={cn(
        "mt-6 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm",
        tone === "ok" && "border-[rgba(123,224,168,0.35)] bg-[rgba(123,224,168,0.08)] text-[#B9F0D2]",
        tone === "bad" && "border-[rgba(255,90,90,0.32)] bg-[rgba(255,90,90,0.08)] text-danger-body",
        tone === "wait" && "border-white/12 bg-white/[0.04] text-text-3"
      )}
    >
      <span className="flex items-center gap-2.5">
        {tone === "wait" && !current?.gaveUp && (
          <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white/80" />
        )}
        {text}
      </span>
      {status !== "pending" && status !== "created" && (
        <button
          type="button"
          onClick={() => router.replace(pathname)}
          className="shrink-0 opacity-70 hover:opacity-100"
          aria-label={t("dismiss")}
        >
          ✕
        </button>
      )}
    </div>
  );
}
