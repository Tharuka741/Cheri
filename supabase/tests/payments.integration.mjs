// Coin purchases, database side (PROGRESS.md §53, Step 3), against the REAL
// linked Supabase project. Needs migration 20261223100200_payments.sql.
// Doesn't call Dialog: orders are created and "confirmed" here the way the
// server does after it has re-read a transaction from Dialog's API.
//
//   node supabase/tests/payments.integration.mjs

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const env = {};
for (const line of fs.readFileSync(path.join(projectRoot, ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}
const opts = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, opts);
const freshClient = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, opts);

let pass = 0;
let fail = 0;
const failures = [];
function assert(cond, label, detail) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${label}`);
  } else {
    fail++;
    failures.push(label);
    console.log(`  ✗ ${label}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`);
  }
}

const created = [];
const PASSWORD = "Payments-test-pw-4471!";
async function makeUser() {
  const email = `delivered+pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { age_confirmed: true },
  });
  if (error) throw error;
  created.push(data.user.id);
  const client = freshClient();
  const { error: e2 } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (e2) throw e2;
  return { id: data.user.id, client };
}

async function balance(userId) {
  const { data } = await admin.from("coin_lots").select("remaining, is_bonus").eq("user_id", userId);
  let free = 0;
  let purchased = 0;
  for (const l of data) {
    if (l.is_bonus) free += l.remaining;
    else purchased += l.remaining;
  }
  return { total: free + purchased, free, purchased };
}

let seq = 0;
async function makeOrder(userId, { amount = 1290, coins = 300, bonus = 30 } = {}) {
  const txn = `test-txn-${Date.now()}-${seq++}`;
  const { data, error } = await admin
    .from("payment_orders")
    .insert({
      user_id: userId,
      pack_id: "popular",
      amount_lkr: amount,
      coins,
      bonus_coins: bonus,
      status: "pending",
      provider_transaction_id: txn,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

const fulfil = (order, overrides = {}) =>
  admin.rpc("fulfil_payment_order", {
    p_order_id: order.id,
    p_provider_transaction_id: overrides.txn ?? order.provider_transaction_id,
    p_amount_cents: overrides.cents ?? order.amount_lkr * 100,
    p_currency: overrides.currency ?? "LKR",
  });

try {
  console.log("\n1. Browsers can read their own orders and change nothing");
  const alice = await makeUser();
  const bob = await makeUser();
  const aliceOrder = await makeOrder(alice.id);
  await makeOrder(bob.id);
  const { data: aliceSees } = await alice.client.from("payment_orders").select("id, user_id");
  assert(aliceSees?.length === 1 && aliceSees[0].id === aliceOrder.id, "sees only her own order", aliceSees);
  const { error: ins } = await alice.client
    .from("payment_orders")
    .insert({ user_id: alice.id, pack_id: "big", amount_lkr: 1, coins: 2000, status: "paid" });
  assert(!!ins, "can't create an order");
  await alice.client.from("payment_orders").update({ status: "paid", amount_lkr: 1 }).eq("id", aliceOrder.id);
  const { data: unchanged } = await admin.from("payment_orders").select("status, amount_lkr").eq("id", aliceOrder.id).single();
  assert(unchanged.status === "pending" && unchanged.amount_lkr === 1290, "can't change an order");
  await admin.from("payment_customers").insert({ user_id: alice.id, customer_id: `test-cust-${Date.now()}` });
  const { data: custRows, error: custErr } = await alice.client.from("payment_customers").select("*");
  assert(!!custErr || (custRows ?? []).length === 0, "can't read payment_customers");
  for (const [fn, args] of [
    ["fulfil_payment_order", { p_order_id: aliceOrder.id, p_provider_transaction_id: aliceOrder.provider_transaction_id, p_amount_cents: 129000, p_currency: "LKR" }],
    ["refund_payment_order", { p_order_id: aliceOrder.id, p_note: "x", p_force: true }],
  ]) {
    const { error } = await alice.client.rpc(fn, args);
    assert(!!error, `browser can't call ${fn}`);
  }

  console.log("\n2. Fulfilment checks the amount and adds Coins exactly once");
  const before = await balance(alice.id);
  let r = await fulfil(aliceOrder, { cents: 49000 });
  assert(!!r.error, "wrong amount refused", r.error?.message);
  r = await fulfil(aliceOrder, { currency: "USD" });
  assert(!!r.error, "wrong currency refused");
  r = await fulfil(aliceOrder, { txn: "someone-elses-txn" });
  assert(!!r.error, "wrong transaction id refused");
  assert((await balance(alice.id)).total === before.total, "no Coins added by any of those");

  r = await fulfil(aliceOrder);
  assert(r.data?.status === "paid" && r.data?.already === false, "correct confirmation → paid", r.error?.message ?? r.data);
  let after = await balance(alice.id);
  assert(after.purchased === before.purchased + 300, "300 purchased Coins added", after);
  assert(after.free === before.free + 30, "30 bonus Coins added as free Coins", after);
  r = await fulfil(aliceOrder);
  assert(r.data?.already === true, "second confirmation is a no-op", r.data);
  assert((await balance(alice.id)).total === after.total, "and adds nothing");
  const { data: paidOrder } = await admin.from("payment_orders").select("status, paid_at").eq("id", aliceOrder.id).single();
  assert(paidOrder.status === "paid" && !!paidOrder.paid_at, "order marked paid with a time");
  const { data: ledger } = await admin.from("coin_ledger").select("reason, delta").eq("order_id", aliceOrder.id).order("id");
  assert(
    ledger?.length === 2 && ledger[0].reason === "purchase" && ledger[0].delta === 300 && ledger[1].reason === "purchase_bonus" && ledger[1].delta === 30,
    "ledger has the purchase and its bonus",
    ledger
  );

  console.log("\n3. Webhook and return page confirming at the same moment");
  const raceOrder = await makeOrder(alice.id, { amount: 490, coins: 100, bonus: 0 });
  const beforeRace = (await balance(alice.id)).total;
  const results = await Promise.all(Array.from({ length: 6 }, () => fulfil(raceOrder)));
  const fresh = results.filter((x) => x.data?.already === false).length;
  assert(fresh === 1, "exactly one of 6 simultaneous confirmations adds Coins", results.map((x) => x.data ?? x.error?.message));
  assert((await balance(alice.id)).total === beforeRace + 100, "100 Coins added, once");

  console.log("\n4. Manual refund of a pack");
  r = await admin.rpc("refund_payment_order", { p_order_id: raceOrder.id, p_note: "test refund" });
  assert(r.data === 100, "unused pack: all 100 Coins taken back", r.error?.message ?? r.data);
  const { data: refunded } = await admin.from("payment_orders").select("status").eq("id", raceOrder.id).single();
  assert(refunded.status === "refunded", "order marked refunded");
  r = await admin.rpc("refund_payment_order", { p_order_id: raceOrder.id, p_note: "again" });
  assert(!!r.error, "can't refund the same order twice");
  r = await fulfil(raceOrder);
  assert(r.data?.already === true && (await balance(alice.id)).total === beforeRace, "a late confirmation after a refund adds nothing");

  // A pack with some purchased Coins spent: refused unless forced.
  const used = await makeOrder(bob.id, { amount: 490, coins: 100, bonus: 0 });
  await fulfil(used);
  await admin.rpc("admin_adjust_coins", { p_user_id: bob.id, p_delta: -(await balance(bob.id)).free, p_note: "spend free first" }).then(() => {});
  await admin.rpc("admin_adjust_coins", { p_user_id: bob.id, p_delta: -10, p_note: "spend 10 purchased" });
  r = await admin.rpc("refund_payment_order", { p_order_id: used.id, p_note: "x" });
  assert(r.error?.message?.includes("pack_used"), "used pack: refund refused without force", r.error?.message);
  r = await admin.rpc("refund_payment_order", { p_order_id: used.id, p_note: "forced", p_force: true });
  assert(r.data === 90, "with force, the 90 left are taken back", r.data ?? r.error?.message);

  console.log("\n5. Account deletion removes orders and customer ids");
  await admin.auth.admin.deleteUser(alice.id);
  const { count: orderCount } = await admin.from("payment_orders").select("id", { count: "exact", head: true }).eq("user_id", alice.id);
  const { count: custCount } = await admin.from("payment_customers").select("user_id", { count: "exact", head: true }).eq("user_id", alice.id);
  assert(orderCount === 0 && custCount === 0, "orders and customer id gone", { orderCount, custCount });
} catch (err) {
  fail++;
  failures.push(`crashed: ${err?.message ?? err}`);
  console.error("\nCrashed:", err);
} finally {
  for (const id of created) await admin.auth.admin.deleteUser(id).catch(() => {});
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) console.log("Failures:\n - " + failures.join("\n - "));
process.exit(fail ? 1 : 0);
