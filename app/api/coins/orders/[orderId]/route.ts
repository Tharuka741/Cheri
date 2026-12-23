import { NextResponse } from "next/server";
import { requirePermanentCaller } from "@/lib/account/caller";
import { allowOrderStatusCheck } from "@/lib/rate-limit";
import { isGenieConfigured } from "@/lib/payments/genie";
import { syncOrder, type OrderStatus, type PaymentOrder } from "@/lib/payments/orders";

/**
 * The status of one of the caller's orders, for the /coins return page.
 * An unsettled order is re-checked with Dialog on every call, so Coins
 * arrive even if Dialog's webhook is late or never comes.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  if (!UUID.test(orderId)) return NextResponse.json({ code: "not_found" }, { status: 404 });

  const caller = await requirePermanentCaller();
  if (caller.response) return caller.response;
  const { user, supabase } = caller;

  // RLS: only the caller's own order comes back.
  const { data: order, error } = await supabase.from("payment_orders").select("*").eq("id", orderId).maybeSingle();
  if (error) return NextResponse.json({ code: "server_error" }, { status: 500 });
  if (!order) return NextResponse.json({ code: "not_found" }, { status: 404 });

  let status = order.status as OrderStatus;
  if ((status === "created" || status === "pending") && isGenieConfigured() && (await allowOrderStatusCheck(user.id))) {
    try {
      status = await syncOrder(order as PaymentOrder);
    } catch (err) {
      console.error("order status: sync failed", orderId, err);
    }
  }

  return NextResponse.json({
    orderId: order.id,
    status,
    packId: order.pack_id,
    coins: order.coins,
    bonusCoins: order.bonus_coins,
  });
}
