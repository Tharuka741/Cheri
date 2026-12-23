import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkWebhookSignature, isGenieConfigured } from "@/lib/payments/genie";
import { syncOrder, type PaymentOrder } from "@/lib/payments/orders";

/**
 * Dialog's transaction notifications (NOTIFY_TRANSACTION_CHANGE,
 * NOTIFY_TOKENISATION_STATUS). The body is only a hint: nothing in it is
 * trusted. The signature is checked, then the transaction is re-read from
 * Dialog's API (syncOrder), as Dialog's docs require.
 *
 * Replies 200 for anything that isn't ours, so Dialog doesn't keep retrying.
 */
export async function POST(request: Request) {
  if (!isGenieConfigured()) return NextResponse.json({ ok: false }, { status: 503 });

  const signature = checkWebhookSignature(request.headers);
  if (signature === "invalid") {
    console.warn("genie webhook: bad signature");
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (signature === "missing") {
    // Still safe: the status comes from Dialog's API below, not from this body.
    console.warn("genie webhook: no signature headers, re-checking with Dialog's API");
  }

  let body: { transactionId?: unknown; eventType?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const transactionId = typeof body.transactionId === "string" ? body.transactionId.slice(0, 64) : null;
  if (!transactionId) return NextResponse.json({ ok: true, ignored: true });

  const { data: order } = await createAdminClient()
    .from("payment_orders")
    .select("*")
    .eq("provider_transaction_id", transactionId)
    .maybeSingle();
  if (!order) return NextResponse.json({ ok: true, ignored: true });

  try {
    const status = await syncOrder(order as PaymentOrder);
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    console.error("genie webhook: sync failed", transactionId, err);
    // 500 so Dialog retries later.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
