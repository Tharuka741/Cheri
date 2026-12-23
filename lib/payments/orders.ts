import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/supabase";
import { createCustomer, genieEnvironment, getTransaction, type GenieTransaction } from "./genie";

export type PaymentOrder = Database["public"]["Tables"]["payment_orders"]["Row"];
export type OrderStatus = "created" | "pending" | "paid" | "failed" | "cancelled" | "refunded";

/** Kill switch: payments only run where PAYMENTS_ENABLED=true. */
export function paymentsEnabled(): boolean {
  return process.env.PAYMENTS_ENABLED === "true";
}

/**
 * Paying with a saved card is switched off for now. Dialog requires a bank
 * 3-D Secure check on stored-card charges (`threeDSecureRequired: true`) but
 * gives us no way to show it, so the payment waits and times out after
 * 30 minutes (sandbox, 2026-12-23). Until Dialog explains that step, every
 * purchase goes through Dialog's payment page. Cards are still saved there.
 */
export function savedCardChargingEnabled(): boolean {
  return false;
}

/**
 * The user's Dialog customer id, created on their first purchase. Saved
 * cards hang off it. Dialog requires a name; we don't collect one, so the
 * email's local part stands in (the payment page asks for the cardholder's
 * own details).
 */
export async function getOrCreateCustomerId(user: User): Promise<string> {
  const admin = createAdminClient();
  const { data: existing, error } = await admin
    .from("payment_customers")
    .select("customer_id")
    .eq("user_id", user.id)
    .eq("environment", genieEnvironment())
    .maybeSingle();
  if (error) throw error;
  if (existing) return existing.customer_id;

  const email = user.email!;
  const customer = await createCustomer({ name: email.split("@")[0] || "Chèri user", email, externalId: user.id });
  const { error: insertErr } = await admin
    .from("payment_customers")
    .insert({ user_id: user.id, customer_id: customer.id, environment: genieEnvironment() });
  if (insertErr) {
    // Two checkouts at once: the other one saved its customer first. Use that.
    const { data: winner } = await admin
      .from("payment_customers")
      .select("customer_id")
      .eq("user_id", user.id)
      .eq("environment", genieEnvironment())
      .maybeSingle();
    if (winner) return winner.customer_id;
    throw insertErr;
  }
  return customer.id;
}

export async function getCustomerId(userId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("payment_customers")
    .select("customer_id")
    .eq("user_id", userId)
    .eq("environment", genieEnvironment())
    .maybeSingle();
  if (error) throw error;
  return data?.customer_id ?? null;
}

/**
 * Brings an order up to date with Dialog. Always re-reads the transaction
 * from Dialog's API (the webhook body and the return URL are never trusted),
 * checks it belongs to this order, and adds the Coins when it's CONFIRMED.
 * Safe to call any number of times, from the webhook and the return page
 * at once: fulfil_payment_order() adds Coins only once.
 */
export async function syncOrder(order: PaymentOrder, known?: GenieTransaction): Promise<OrderStatus> {
  const status = order.status as OrderStatus;
  if (status === "paid" || status === "refunded" || !order.provider_transaction_id) return status;
  // Made through the other gateway (sandbox vs live): this one can't look it up.
  if (order.environment !== genieEnvironment()) return status;

  const admin = createAdminClient();
  const txn = known && known.id === order.provider_transaction_id ? known : await getTransaction(order.provider_transaction_id);

  if (txn.id !== order.provider_transaction_id || (txn.localId && txn.localId !== order.id)) {
    await admin.from("payment_orders").update({ last_error: "transaction does not match order", updated_at: new Date().toISOString() }).eq("id", order.id);
    throw new Error(`Dialog transaction ${txn.id} doesn't match order ${order.id}`);
  }

  const state = String(txn.state ?? "").toUpperCase();
  if (state === "CONFIRMED") {
    const { data, error } = await admin.rpc("fulfil_payment_order", {
      p_order_id: order.id,
      p_provider_transaction_id: txn.id,
      p_amount_cents: Math.round(Number(txn.amount)),
      p_currency: String(txn.currency ?? ""),
    });
    if (error) {
      await admin.from("payment_orders").update({ last_error: error.message, provider_state: state, updated_at: new Date().toISOString() }).eq("id", order.id);
      throw error;
    }
    return ((data as { status?: string } | null)?.status as OrderStatus) ?? "paid";
  }

  // A paid order never goes back; the `in` filter keeps a race with the
  // fulfilment above from overwriting "paid".
  const next: OrderStatus =
    state === "FAILED" || state === "VOIDED" ? "failed" : state === "CANCELLED" ? "cancelled" : "pending";
  await admin
    .from("payment_orders")
    .update({ status: next, provider_state: state || null, updated_at: new Date().toISOString() })
    .eq("id", order.id)
    .in("status", ["created", "pending", "failed", "cancelled"]);
  return next;
}
