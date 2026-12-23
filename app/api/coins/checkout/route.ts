import { NextResponse } from "next/server";
import { requirePermanentCaller } from "@/lib/account/caller";
import { getCoinPack } from "@/lib/coins/packs";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthRedirectOrigin } from "@/lib/site-url";
import { allowCheckoutAttempt, getClientIp } from "@/lib/rate-limit";
import {
  challengeUrl,
  chargeStoredToken,
  createTransaction,
  genieEnvironment,
  GenieError,
  isGenieConfigured,
  listCardTokens,
  type GenieBrowserInfo,
} from "@/lib/payments/genie";
import { getCustomerId, getOrCreateCustomerId, paymentsEnabled, savedCardChargingEnabled, syncOrder } from "@/lib/payments/orders";

/**
 * Starts a Coin pack purchase.
 *
 * Body: { packId, locale?, useSavedCard?, browser? }. Only the pack id comes
 * from the browser; the price and Coin amounts are looked up here.
 *
 * - Default: creates a Dialog transaction and returns its payment page
 *   `url`. The card is saved automatically (tokenised) for next time.
 * - useSavedCard: charges the card Dialog already holds for this user and
 *   returns the resulting status (or a `url` if Dialog needs the user to
 *   finish a bank check on its page).
 */

const ORDER_EXPIRY_MS = 30 * 60 * 1000;

export async function POST(request: Request) {
  if (!paymentsEnabled() || !isGenieConfigured()) {
    return NextResponse.json({ code: "payments_disabled" }, { status: 503 });
  }

  const caller = await requirePermanentCaller();
  if (caller.response) return caller.response;
  const { user } = caller;

  let body: { packId?: unknown; locale?: unknown; useSavedCard?: unknown; browser?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  const pack = typeof body.packId === "string" ? getCoinPack(body.packId) : undefined;
  if (!pack) return NextResponse.json({ code: "unknown_pack" }, { status: 400 });
  const locale = body.locale === "si" ? "si" : "en";
  // Ignored while saved-card charging is off: the purchase goes to Dialog's page instead.
  const useSavedCard = body.useSavedCard === true && savedCardChargingEnabled();

  if (!(await allowCheckoutAttempt(user.id))) {
    return NextResponse.json({ code: "rate_limited" }, { status: 429 });
  }

  const admin = createAdminClient();
  const origin = getAuthRedirectOrigin(new URL(request.url).origin);

  let customerId: string;
  let tokenId: string | null = null;
  try {
    if (useSavedCard) {
      const existing = await getCustomerId(user.id);
      const tokens = existing ? await listCardTokens(existing) : [];
      const card = tokens.find((t) => t.defaultToken) ?? tokens[0];
      if (!existing || !card) return NextResponse.json({ code: "no_saved_card" }, { status: 409 });
      customerId = existing;
      tokenId = card.id;
    } else {
      customerId = await getOrCreateCustomerId(user);
    }
  } catch (err) {
    console.error("checkout: customer lookup failed", err instanceof GenieError ? { status: err.status, body: JSON.stringify(err.body) } : err);
    return NextResponse.json({ code: "provider_error" }, { status: 502 });
  }

  const { data: order, error: orderErr } = await admin
    .from("payment_orders")
    .insert({
      user_id: user.id,
      pack_id: pack.id,
      amount_lkr: pack.priceLkr,
      coins: pack.coins,
      bonus_coins: pack.bonusCoins,
      method: useSavedCard ? "saved_card" : "hosted",
      environment: genieEnvironment(),
    })
    .select("*")
    .single();
  if (orderErr || !order) {
    console.error("checkout: order insert failed", orderErr);
    return NextResponse.json({ code: "server_error" }, { status: 500 });
  }

  const returnUrl = `${origin}${locale === "si" ? "/si" : ""}/coins?order=${order.id}`;
  // Dialog can't reach localhost; the return page's status check covers it there.
  const webhook = origin.startsWith("https://") ? `${origin}/api/payments/genie/webhook` : undefined;

  try {
    const txn = await createTransaction({
      amountCents: pack.priceLkr * 100,
      localId: order.id,
      customerId,
      redirectUrl: returnUrl,
      webhook,
      expires: new Date(Date.now() + ORDER_EXPIRY_MS),
      tokenize: !useSavedCard,
    });
    const { data: pending } = await admin
      .from("payment_orders")
      .update({ provider_transaction_id: txn.id, provider_state: txn.state ?? null, status: "pending", updated_at: new Date().toISOString() })
      .eq("id", order.id)
      .select("*")
      .single();

    if (!useSavedCard) {
      if (!txn.url) throw new GenieError("Dialog returned no payment page URL", null, null);
      return NextResponse.json({ orderId: order.id, url: txn.url });
    }

    const charged = await chargeStoredToken({
      customerId,
      transactionId: txn.id,
      tokenId: tokenId!,
      browser: browserInfo(body.browser, request),
    });
    console.info("checkout: saved-card charge", {
      orderId: order.id,
      state: charged.state,
      hasError: charged.hasError ?? null,
      threeDSecure: JSON.stringify(charged.threeDSecure ?? null),
    });
    // Re-read from Dialog rather than trusting the charge reply's state.
    const status = await syncOrder(pending ?? { ...order, provider_transaction_id: txn.id });
    // Only a real bank-check page is followed. Otherwise the Coins page
    // keeps checking the order until Dialog settles it.
    const url = status === "pending" ? challengeUrl(charged) : null;
    return NextResponse.json({ orderId: order.id, status, url });
  } catch (err) {
    const detail = err instanceof GenieError ? { status: err.status, body: JSON.stringify(err.body) } : err;
    console.error("checkout: Dialog call failed", detail);
    await admin
      .from("payment_orders")
      .update({
        status: "failed",
        last_error: (err instanceof Error ? err.message : String(err)).slice(0, 500),
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .in("status", ["created", "pending"]);
    return NextResponse.json({ code: "provider_error", orderId: order.id }, { status: 502 });
  }
}

/** Browser details for 3-D Secure, from the client, plus the IP and user agent seen here. */
function browserInfo(raw: unknown, request: Request): GenieBrowserInfo {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : undefined);
  const ip = getClientIp(request);
  return {
    payerIpAddress: /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : undefined,
    userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? undefined,
    language: typeof b.language === "string" ? b.language.slice(0, 20) : undefined,
    tz: num(b.tz),
    colorDepth: num(b.colorDepth),
    screenHeight: num(b.screenHeight),
    screenWidth: num(b.screenWidth),
    javaEnabled: false,
    javascriptEnabled: true,
  };
}
