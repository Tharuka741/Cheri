// Coins (PROGRESS.md §53), run against the REAL linked Supabase project:
// real accounts, real RLS, real triggers. Every account it creates is
// deleted at the end.
//
//   node supabase/tests/coins.integration.mjs
//
// Part A checks need migration 20261223100000_coins.sql. Part B checks need
// 20261223100100_coins_enforce.sql as well and are skipped (not failed)
// until it's applied.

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
const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = env.SUPABASE_SECRET_KEY;

const opts = { auth: { autoRefreshToken: false, persistSession: false } };
const freshClient = () => createClient(URL, PUBLISHABLE, opts);
const admin = createClient(URL, SECRET, opts);

let pass = 0;
let fail = 0;
let skipped = 0;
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
const mentions = (err, code) => !!err && (err.message?.includes(code) || err.hint === code);

const createdUserIds = [];
const PASSWORD = "Coins-test-pw-9182!";

async function makeUser({ confirmed = true } = {}) {
  const email = `delivered+coins-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: confirmed,
    user_metadata: { age_confirmed: true },
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  const client = freshClient();
  if (confirmed) {
    const { error: signInErr } = await client.auth.signInWithPassword({ email, password: PASSWORD });
    if (signInErr) throw signInErr;
  }
  return { id: data.user.id, email, client };
}

async function balance(userId) {
  const { data, error } = await admin.from("coin_lots").select("remaining, is_bonus").eq("user_id", userId);
  if (error) throw error;
  let free = 0;
  let purchased = 0;
  for (const l of data) {
    if (l.is_bonus) free += l.remaining;
    else purchased += l.remaining;
  }
  return { total: free + purchased, free, purchased };
}

async function setBalance(userId, target) {
  const { total } = await balance(userId);
  if (total === target) return;
  const { error } = await admin.rpc("admin_adjust_coins", { p_user_id: userId, p_delta: target - total, p_note: "test" });
  if (error) throw error;
}

async function makeConversation(user) {
  const { data: companion, error } = await user.client
    .from("companions")
    .insert({ user_id: user.id, name: "Coin Test", personality: "sweetheart", avatar: "/avatars/avatar-1.jpg", backstory: "" })
    .select("id")
    .single();
  if (error) throw error;
  const { data: conv, error: convErr } = await user.client
    .from("conversations")
    .insert({ user_id: user.id, companion_id: companion.id })
    .select("id")
    .single();
  if (convErr) throw convErr;
  return conv.id;
}

const sendAsUser = (user, conversationId, content = "hello") =>
  user.client
    .from("messages")
    .insert({ conversation_id: conversationId, sender: "user", content })
    .select("id, user_id")
    .single();

try {
  // -------------------------------------------------------------------
  console.log("\nA1. Sign-up bonus");
  const alice = await makeUser();
  const aliceBal = await balance(alice.id);
  assert(aliceBal.total === 25 && aliceBal.free === 25, "confirmed account gets 25 free Coins", aliceBal);
  const { data: aliceLedger } = await admin.from("coin_ledger").select("reason, delta").eq("user_id", alice.id);
  assert(
    aliceLedger?.length === 1 && aliceLedger[0].reason === "signup_bonus" && aliceLedger[0].delta === 25,
    "one signup_bonus ledger row",
    aliceLedger
  );

  const pending = await makeUser({ confirmed: false });
  assert((await balance(pending.id)).total === 0, "unconfirmed account gets nothing yet");
  await admin.auth.admin.updateUserById(pending.id, { email_confirm: true });
  assert((await balance(pending.id)).total === 25, "gets 25 once the email is confirmed");
  await admin.auth.admin.updateUserById(pending.id, { user_metadata: { touched: true } });
  assert((await balance(pending.id)).total === 25, "later account updates don't grant it again");

  const guest = freshClient();
  const { data: guestAuth, error: guestErr } = await guest.auth.signInAnonymously();
  if (guestErr) throw guestErr;
  createdUserIds.push(guestAuth.user.id);
  assert((await balance(guestAuth.user.id)).total === 0, "guest (anonymous) account gets no Coins");

  // -------------------------------------------------------------------
  console.log("\nA2. Browsers can read their own Coins and change nothing");
  const bob = await makeUser();
  const { data: aliceSees } = await alice.client.from("coin_lots").select("user_id");
  assert(aliceSees?.length > 0 && aliceSees.every((r) => r.user_id === alice.id), "coin_lots: only own rows visible");
  const { data: aliceLedgerSees } = await alice.client.from("coin_ledger").select("user_id");
  assert(aliceLedgerSees?.every((r) => r.user_id === alice.id), "coin_ledger: only own rows visible");
  const { data: peek } = await alice.client.from("coin_lots").select("id").eq("user_id", bob.id);
  assert(peek?.length === 0, "can't read another user's Coins by filtering for them");

  const { error: insLot } = await alice.client
    .from("coin_lots")
    .insert({ user_id: alice.id, source: "admin_grant", is_bonus: true, amount: 1000, remaining: 1000 });
  assert(!!insLot, "can't insert a batch");
  await alice.client.from("coin_lots").update({ remaining: 9999 }).eq("user_id", alice.id);
  assert((await balance(alice.id)).total === 25, "can't raise remaining");
  await alice.client.from("coin_lots").delete().eq("user_id", alice.id);
  assert((await balance(alice.id)).total === 25, "can't delete a batch");
  const { error: insLedger } = await alice.client
    .from("coin_ledger")
    .insert({ user_id: alice.id, delta: 1000, reason: "admin_grant" });
  assert(!!insLedger, "can't write to the ledger");

  for (const [fn, args] of [
    ["admin_adjust_coins", { p_user_id: alice.id, p_delta: 1000, p_note: "x" }],
    ["refund_message_coins", { p_user_id: alice.id, p_message_ids: [] }],
    ["record_companion_messages", { p_user_id: alice.id, p_conversation_id: alice.id, p_texts: ["x"], p_answered_ids: [] }],
    ["_grant_coins", { p_user_id: alice.id, p_amount: 1000, p_source: "admin_grant", p_is_bonus: true, p_note: null }],
    ["_spend_coins", { p_user_id: bob.id, p_amount: 25, p_reason: "message", p_message_id: null, p_note: null }],
  ]) {
    const { error } = await alice.client.rpc(fn, args);
    assert(!!error, `browser can't call ${fn}`, error?.message);
  }
  assert((await balance(alice.id)).total === 25 && (await balance(bob.id)).total === 25, "balances unchanged after all of that");

  // -------------------------------------------------------------------
  console.log("\nA3. Admin adjustments");
  let r = await admin.rpc("admin_adjust_coins", { p_user_id: alice.id, p_delta: 10, p_note: "gift" });
  assert(r.data === 35, "+10 → 35", r.error?.message ?? r.data);
  r = await admin.rpc("admin_adjust_coins", { p_user_id: alice.id, p_delta: -40, p_note: "too much" });
  assert(mentions(r.error, "insufficient_coins"), "−40 refused (insufficient_coins)", r.error?.message);
  assert((await balance(alice.id)).total === 35, "and nothing was taken");
  r = await admin.rpc("admin_adjust_coins", { p_user_id: alice.id, p_delta: -5, p_note: "fix" });
  assert(r.data === 30, "−5 → 30", r.error?.message ?? r.data);

  // -------------------------------------------------------------------
  console.log("\nA4. record_companion_messages (server only)");
  const aliceConv = await makeConversation(alice);
  const bobConv = await makeConversation(bob);
  const { data: seeded } = await admin
    .from("messages")
    .insert({ conversation_id: aliceConv, user_id: alice.id, sender: "user", content: "seeded" })
    .select("id")
    .single();
  r = await admin.rpc("record_companion_messages", {
    p_user_id: alice.id,
    p_conversation_id: bobConv,
    p_texts: ["sneaky"],
    p_answered_ids: [],
  });
  assert(!!r.error, "refuses a conversation that isn't that user's");
  r = await admin.rpc("record_companion_messages", {
    p_user_id: alice.id,
    p_conversation_id: aliceConv,
    p_texts: ["one", "two"],
    p_answered_ids: [seeded.id],
  });
  assert(r.data === 2, "saves both parts", r.error?.message ?? r.data);
  const { data: parts } = await admin
    .from("messages")
    .select("sender, group_id, created_at")
    .eq("conversation_id", aliceConv)
    .eq("sender", "companion")
    .order("created_at");
  assert(parts?.length === 2 && parts[0].group_id && parts[0].group_id === parts[1].group_id, "parts share a group_id");
  assert(parts?.length === 2 && parts[0].created_at !== parts[1].created_at, "each part has its own timestamp");
  const { data: seededAfter } = await admin.from("messages").select("answered_at").eq("id", seeded.id).single();
  assert(!!seededAfter?.answered_at, "the user message it answered is marked answered");

  // -------------------------------------------------------------------
  console.log("\nB. Charging (migration …100100_coins_enforce.sql)");
  await setBalance(alice.id, 0);
  const probe = await sendAsUser(alice, aliceConv, "probe");
  const enforced = !probe.data;
  if (probe.data) await admin.from("messages").delete().eq("id", probe.data.id);

  if (!enforced) {
    skipped++;
    console.log("  – skipped: a message went through at 0 Coins, so charging isn't switched on yet");
  } else {
    assert(mentions(probe.error, "insufficient_coins"), "at 0 Coins sending is refused (insufficient_coins)", probe.error?.message);
    const { count: probeRows } = await admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", aliceConv)
      .eq("content", "probe");
    assert(probeRows === 0, "and the refused message isn't saved");

    await setBalance(alice.id, 3);
    const sent = await sendAsUser(alice, aliceConv, "paid message");
    assert(!!sent.data, "with Coins, sending works", sent.error?.message);
    assert((await balance(alice.id)).total === 2, "and costs exactly 1 Coin");
    const { data: charge } = await admin
      .from("coin_ledger")
      .select("delta, reason, message_id")
      .eq("message_id", sent.data?.id ?? "00000000-0000-0000-0000-000000000000");
    assert(charge?.length === 1 && charge[0].delta === -1 && charge[0].reason === "message", "one ledger charge linked to the message", charge);

    const long = await sendAsUser(alice, aliceConv, "x".repeat(1001));
    assert(mentions(long.error, "message_too_long"), "1,001 characters refused (message_too_long)", long.error?.message);
    const exact = await sendAsUser(alice, aliceConv, "y".repeat(1000));
    assert(!!exact.data, "exactly 1,000 characters allowed", exact.error?.message);
    assert((await balance(alice.id)).total === 1, "only the accepted message was charged");

    // Free first: a purchased batch is left alone until free Coins run out.
    await setBalance(alice.id, 0);
    await admin.from("coin_lots").insert({ user_id: alice.id, source: "purchase", is_bonus: false, amount: 2, remaining: 2 });
    await admin.rpc("admin_adjust_coins", { p_user_id: alice.id, p_delta: 1, p_note: "free one" });
    await sendAsUser(alice, aliceConv, "uses the free Coin");
    let b = await balance(alice.id);
    assert(b.free === 0 && b.purchased === 2, "free Coins are spent before purchased ones", b);
    await sendAsUser(alice, aliceConv, "uses a purchased Coin");
    b = await balance(alice.id);
    assert(b.purchased === 1, "then purchased Coins", b);

    // Concurrency: 10 at once with 5 Coins → exactly 5 go through.
    await setBalance(alice.id, 5);
    const burst = await Promise.all(Array.from({ length: 10 }, (_, i) => sendAsUser(alice, aliceConv, `burst ${i}`)));
    const ok = burst.filter((x) => x.data).length;
    assert(ok === 5, "10 simultaneous sends with 5 Coins → exactly 5 succeed", ok);
    assert((await balance(alice.id)).total === 0, "balance ends at exactly 0");
    const { count: burstRows } = await admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", aliceConv)
      .like("content", "burst %");
    assert(burstRows === 5, "and exactly 5 burst messages exist", burstRows);

    // Locked-down messages table.
    await setBalance(alice.id, 5);
    const fake = await alice.client
      .from("messages")
      .insert({ conversation_id: aliceConv, sender: "companion", content: "I'm the AI, honest" })
      .select("id");
    assert(!!fake.error, "browser can't save a companion message", fake.data);
    const { data: lastCompanion } = await admin
      .from("messages")
      .select("id, content")
      .eq("conversation_id", aliceConv)
      .eq("sender", "companion")
      .limit(1)
      .single();
    await alice.client.from("messages").update({ content: "rewritten" }).eq("id", lastCompanion.id);
    const { data: afterEdit } = await admin.from("messages").select("content").eq("id", lastCompanion.id).single();
    assert(afterEdit.content === lastCompanion.content, "browser can't rewrite a message's text");
    const { error: readErr } = await alice.client
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("id", lastCompanion.id);
    assert(!readErr, "browser can still mark a message read", readErr?.message);
    await alice.client.from("messages").update({ answered_at: null }).eq("id", seeded.id);
    const { data: stillAnswered } = await admin.from("messages").select("answered_at").eq("id", seeded.id).single();
    assert(!!stillAnswered.answered_at, "browser can't un-answer a message (no free re-roll)");

    // Cross-user: Alice can't send into Bob's conversation (and learns nothing).
    await setBalance(alice.id, 5);
    const intoBob = await sendAsUser(alice, bobConv, "hi bob");
    assert(!!intoBob.error && !mentions(intoBob.error, "insufficient_coins"), "can't send into someone else's conversation");
    assert((await balance(alice.id)).total === 5 && (await balance(bob.id)).total === 25, "nobody was charged for that");

    // Refunds: once per message, never for an uncharged one, never across users.
    const refundable = await sendAsUser(alice, aliceConv, "reply will fail");
    assert((await balance(alice.id)).total === 4, "charged for the message whose reply fails");
    r = await admin.rpc("refund_message_coins", { p_user_id: alice.id, p_message_ids: [refundable.data.id] });
    assert(r.data === 1 && (await balance(alice.id)).total === 5, "refund returns the Coin", r.error?.message ?? r.data);
    r = await admin.rpc("refund_message_coins", { p_user_id: alice.id, p_message_ids: [refundable.data.id] });
    assert(r.data === 0 && (await balance(alice.id)).total === 5, "refunding twice returns nothing more", r.data);
    r = await admin.rpc("refund_message_coins", { p_user_id: alice.id, p_message_ids: [seeded.id] });
    assert(r.data === 0, "a message that was never charged isn't refunded", r.data);
    const bobMsg = await sendAsUser(bob, bobConv, "bob's message");
    r = await admin.rpc("refund_message_coins", { p_user_id: alice.id, p_message_ids: [bobMsg.data.id] });
    assert(r.data === 0 && (await balance(alice.id)).total === 5, "can't refund another user's message to yourself", r.data);

    // Server-side writes aren't charged (seeding, tests, admin).
    const before = (await balance(alice.id)).total;
    await admin.from("messages").insert({ conversation_id: aliceConv, user_id: alice.id, sender: "user", content: "server seed" });
    assert((await balance(alice.id)).total === before, "service-role inserts aren't charged");
  }
} catch (err) {
  fail++;
  failures.push(`crashed: ${err?.message ?? err}`);
  console.error("\nCrashed:", err);
} finally {
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { count: leftovers } = await admin
    .from("coin_lots")
    .select("id", { count: "exact", head: true })
    .in("user_id", createdUserIds.length ? createdUserIds : ["00000000-0000-0000-0000-000000000000"]);
  console.log(`\nCleanup: ${createdUserIds.length} test accounts deleted, ${leftovers ?? "?"} Coin batches left behind.`);
}

console.log(`\n${pass} passed, ${fail} failed${skipped ? `, ${skipped} section skipped` : ""}`);
if (failures.length) console.log("Failures:\n - " + failures.join("\n - "));
process.exit(fail ? 1 : 0);
