import { NextResponse } from "next/server";
import { requirePermanentCaller } from "@/lib/account/caller";
import { GenieError, isGenieConfigured, listCardTokens } from "@/lib/payments/genie";
import { getCustomerId, paymentsEnabled, savedCardChargingEnabled } from "@/lib/payments/orders";

/**
 * The card a purchase would be charged to (Dialog's default token for this
 * user), as brand + last four digits only. Null when there's none.
 */
export async function GET() {
  const caller = await requirePermanentCaller();
  if (caller.response) return caller.response;
  if (!paymentsEnabled() || !isGenieConfigured()) return NextResponse.json({ enabled: false, card: null });
  // Paying with a saved card is off for now (see savedCardChargingEnabled), so don't offer it.
  if (!savedCardChargingEnabled()) return NextResponse.json({ enabled: true, card: null });

  try {
    const customerId = await getCustomerId(caller.user.id);
    const tokens = customerId ? await listCardTokens(customerId) : [];
    const card = tokens.find((t) => t.defaultToken) ?? tokens[0];
    return NextResponse.json({
      enabled: true,
      card: card
        ? {
            brand: card.brand ?? null,
            last4: (card.paddedCardNumber ?? "").replace(/\D/g, "").slice(-4) || null,
            expMonth: card.tokenExpiryMonth ?? null,
            expYear: card.tokenExpiryYear ?? null,
          }
        : null,
    });
  } catch (err) {
    console.error("saved-card: lookup failed", err instanceof GenieError ? { status: err.status, body: JSON.stringify(err.body) } : err);
    return NextResponse.json({ enabled: true, card: null });
  }
}
