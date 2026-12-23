// Manual Coin adjustments (refunds handled outside the app, gifts, corrections).
//
//   node scripts/coins-admin.mjs balance <email>
//   node scripts/coins-admin.mjs grant   <email> <amount> "<note>"
//   node scripts/coins-admin.mjs remove  <email> <amount> "<note>"
//   node scripts/coins-admin.mjs orders  <email>
//   node scripts/coins-admin.mjs refund-order <orderId> "<note>" [--force]
//   node scripts/coins-admin.mjs dialog <orderId>
//     Shows Dialog's own record of an order's transaction (state, history,
//     payment errors), without card details. Read-only.
//
// refund-order is for after the money has been refunded by hand in Dialog's
// portal: it takes back what's left of that pack's Coins and marks the order
// refunded. It refuses if any of the pack's purchased Coins were spent
// (Refund Policy: unused packs only) unless --force is given.
//
// Uses the service-role key from .env.local and the admin_adjust_coins()
// database function (migration 20261223100000_coins.sql), so every change
// is recorded in coin_ledger with the note. Granted Coins are free Coins
// (spent first). Removing more than the user has fails without changing
// anything. This talks to the shared Supabase project: there is no
// separate test database.

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = {};
for (const line of fs.readFileSync(path.join(projectRoot, ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const argv = process.argv.slice(2);
const force = argv.includes("--force");
const [command, email, amountArg, ...noteParts] = argv.filter((a) => a !== "--force");
const note = noteParts.join(" ").trim();

function usage(msg) {
  if (msg) console.error(msg);
  console.error(
    'Usage: node scripts/coins-admin.mjs balance|orders <email> | grant|remove <email> <amount> "<note>" | refund-order <orderId> "<note>" [--force]'
  );
  process.exit(1);
}

async function findUserId(address) {
  const wanted = address.toLowerCase();
  for (let page = 1; page < 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === wanted);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

async function balanceOf(userId) {
  const { data, error } = await admin.from("coin_lots").select("remaining, is_bonus, expires_at").eq("user_id", userId);
  if (error) throw error;
  const now = Date.now();
  let free = 0;
  let purchased = 0;
  for (const lot of data) {
    if (lot.expires_at && new Date(lot.expires_at).getTime() <= now) continue;
    if (lot.is_bonus) free += lot.remaining;
    else purchased += lot.remaining;
  }
  return { total: free + purchased, free, purchased };
}

if (!["balance", "grant", "remove", "orders", "refund-order", "dialog"].includes(command) || !email) usage();

if (command === "dialog") {
  const orderId = email;
  const { data: order } = await admin.from("payment_orders").select("*").eq("id", orderId).maybeSingle();
  if (!order) usage(`No order with the id ${orderId}.`);
  console.log("Our order:", {
    status: order.status,
    method: order.method,
    provider_state: order.provider_state,
    last_error: order.last_error,
    provider_transaction_id: order.provider_transaction_id,
  });
  if (!order.provider_transaction_id) process.exit(0);
  const base = (env.GENIE_API_BASE_URL ?? "").trim().replace(/\/+$/, "");
  const res = await fetch(`${base}/public/transactions/${encodeURIComponent(order.provider_transaction_id)}`, {
    headers: { Authorization: env.GENIE_API_KEY, Accept: "application/json" },
  });
  const txn = await res.json().catch(() => null);
  if (!res.ok || !txn) {
    console.error(`Dialog returned ${res.status}:`, JSON.stringify(txn));
    process.exit(1);
  }
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
  console.log(
    "Dialog's transaction:",
    JSON.stringify(
      pick(txn, [
        "state", "amount", "currency", "provider", "providerHistory", "history", "hasError",
        "paymentErrorHistory", "threeDSecure", "tokenizationDetails", "tokenizationMethod",
        "customerAsPayer", "allowRetry", "expires", "isTest", "providerBrandName",
      ]),
      null,
      2
    )
  );
  process.exit(0);
}

if (command === "refund-order") {
  // Here the second argument is the order id and the rest is the note.
  const orderId = email;
  const refundNote = [amountArg, ...noteParts].filter(Boolean).join(" ").trim();
  if (!refundNote) usage("A note is required (it's stored in the Coin history).");
  const { data: order, error: orderErr } = await admin.from("payment_orders").select("*").eq("id", orderId).maybeSingle();
  if (orderErr || !order) usage(`No order with the id ${orderId}.`);
  const { data, error } = await admin.rpc("refund_payment_order", { p_order_id: orderId, p_note: refundNote, p_force: force });
  if (error) {
    console.error("Failed:", error.message);
    process.exit(1);
  }
  console.log(`Done. Took back ${data} Coins. Order ${orderId} is now refunded.`, await balanceOf(order.user_id));
  process.exit(0);
}

const userId = await findUserId(email);
if (!userId) usage(`No account with the email ${email}.`);

if (command === "balance") {
  console.log(await balanceOf(userId));
  process.exit(0);
}

if (command === "orders") {
  const { data, error } = await admin
    .from("payment_orders")
    .select("id, pack_id, amount_lkr, coins, bonus_coins, method, status, provider_transaction_id, created_at, paid_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  console.table(data);
  process.exit(0);
}

const amount = Number(amountArg);
if (!Number.isInteger(amount) || amount <= 0) usage("Amount must be a whole number above 0.");
if (!note) usage("A note is required (it's stored in the Coin history).");

const { data, error } = await admin.rpc("admin_adjust_coins", {
  p_user_id: userId,
  p_delta: command === "grant" ? amount : -amount,
  p_note: note,
});
if (error) {
  console.error("Failed:", error.message);
  process.exit(1);
}
console.log(`Done. New balance: ${data}`, await balanceOf(userId));
