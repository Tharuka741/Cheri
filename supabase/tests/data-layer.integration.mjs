// Integration test for the migrated Supabase data layer (lib/db/companions.ts,
// conversations.ts, messages.ts), run against the REAL linked Supabase
// project — real anonymous sessions, real RLS enforcement, not mocked.
//
// Uses plain @supabase/supabase-js createClient rather than
// @supabase/ssr's createBrowserClient (which lib/db/*.ts actually uses in
// the app) — confirmed empirically that createBrowserClient requires a
// real browser's document.cookie and throws headlessly in Node. The two
// differ only in session-storage mechanism (cookies vs this script's
// default in-memory/localStorage-shim handling); the actual queries below
// mirror lib/db/*.ts's real query shapes exactly, so this validates the
// same RLS/ownership behavior the real module code depends on.

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const envText = fs.readFileSync(path.join(projectRoot, ".env.local"), "utf8");
const env = {};
for (const line of envText.split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}

const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = env.SUPABASE_SECRET_KEY;

function freshClient() {
  return createClient(URL, PUBLISHABLE, { auth: { autoRefreshToken: false, persistSession: false } });
}
const admin = createClient(URL, SECRET, { auth: { autoRefreshToken: false, persistSession: false } });

let pass = 0;
let fail = 0;
const failures = [];
function assert(cond, label) {
  if (cond) {
    pass++;
    console.log(`  PASS: ${label}`);
  } else {
    fail++;
    failures.push(label);
    console.log(`  FAIL: ${label}`);
  }
}

// Mirrors companionsDb.create()
async function createCompanion(client, { name, personality = "sweetheart", backstory = "test", avatar = "test-avatar", featuredCompanionId = null }) {
  const { data: { user } } = await client.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  const { data, error } = await client
    .from("companions")
    .insert({ user_id: user.id, name, personality, backstory, avatar, featured_companion_id: featuredCompanionId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Mirrors conversationsDb.create()
async function createConversation(client, companionId) {
  const { data: { user } } = await client.auth.getUser();
  const { data, error } = await client
    .from("conversations")
    .insert({ user_id: user.id, companion_id: companionId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Seeds a message for this client's user. Since the Coins migrations
// (20261223100*), browsers can only insert sender = 'user' and each one costs
// a Coin (guests have none), while companion messages are saved only by the
// server. This suite is about reads and RLS, so it seeds through the admin
// client, like the server does. Charging has its own suite:
// coins.integration.mjs.
async function createMessage(client, conversationId, sender, content) {
  const { data: { user } } = await client.auth.getUser();
  const { data, error } = await admin
    .from("messages")
    .insert({ conversation_id: conversationId, sender, content, user_id: user.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function main() {
  console.log("=== Companion CRUD ===");
  {
    const clientA = freshClient();
    await clientA.auth.signInAnonymously();

    const companion = await createCompanion(clientA, { name: "Aria" });
    assert(!!companion.id, "create() returns a real companion row");

    const { data: fetched, error: fetchErr } = await clientA.from("companions").select("*").eq("id", companion.id).maybeSingle();
    assert(!fetchErr && fetched?.name === "Aria", "getById-equivalent read works");

    const { data: listed, error: listErr } = await clientA.from("companions").select("*").order("updated_at", { ascending: false });
    assert(!listErr && listed.some((c) => c.id === companion.id), "listMine()-equivalent includes the new companion");

    const { data: updated, error: updateErr } = await clientA
      .from("companions")
      .update({ name: "Aria Updated", updated_at: new Date().toISOString() })
      .eq("id", companion.id)
      .select()
      .maybeSingle();
    assert(!updateErr && updated?.name === "Aria Updated", "update()-equivalent works");

    // featured_companion_id dedup path (getByFeatured/getOrCreateFromFeatured)
    const featuredCompanion = await createCompanion(clientA, { name: "Featured Test", featuredCompanionId: "test-featured-1" });
    const { data: byFeatured } = await clientA.from("companions").select("*").eq("featured_companion_id", "test-featured-1").maybeSingle();
    assert(byFeatured?.id === featuredCompanion.id, "getByFeatured()-equivalent finds the right row");

    // Delete + cascade
    const conversation = await createConversation(clientA, companion.id);
    const message = await createMessage(clientA, conversation.id, "companion", "hi");
    const { error: deleteErr } = await clientA.from("companions").delete().eq("id", companion.id);
    assert(!deleteErr, "removeCascade()-equivalent delete succeeds");
    const { data: convAfter } = await clientA.from("conversations").select("id").eq("id", conversation.id).maybeSingle();
    const { data: msgAfter } = await clientA.from("messages").select("id").eq("id", message.id).maybeSingle();
    assert(convAfter === null && msgAfter === null, "ON DELETE CASCADE removed the conversation and message with the companion");
  }

  console.log("\n=== Conversation + Message flow, read receipts ===");
  {
    const clientB = freshClient();
    await clientB.auth.signInAnonymously();
    const companion = await createCompanion(clientB, { name: "Chat Test" });
    const conversation = await createConversation(clientB, companion.id);

    const userMsg = await createMessage(clientB, conversation.id, "user", "hello");
    assert(userMsg.read_at === null, "user message created with read_at null (unused for user-sent)");

    const companionMsg1 = await createMessage(clientB, conversation.id, "companion", "hi there");
    const companionMsg2 = await createMessage(clientB, conversation.id, "companion", "how are you");
    assert(companionMsg1.read_at === null && companionMsg2.read_at === null, "companion messages created unread");

    const { count: unreadBefore } = await clientB
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversation.id)
      .eq("sender", "companion")
      .is("read_at", null);
    assert(unreadBefore === 2, "unreadCompanionCount()-equivalent counts correctly before marking read");

    const { data: markedRows, error: markErr } = await clientB
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversation.id)
      .eq("sender", "companion")
      .is("read_at", null)
      .select("id");
    assert(!markErr && markedRows.length === 2, "markRead()-equivalent updates exactly the 2 unread companion messages");

    const { count: unreadAfter } = await clientB
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversation.id)
      .eq("sender", "companion")
      .is("read_at", null);
    assert(unreadAfter === 0, "unreadCompanionCount() is 0 after marking read");

    const { data: allMsgs } = await clientB.from("messages").select("*").eq("conversation_id", conversation.id).order("created_at", { ascending: true });
    assert(allMsgs.length === 3, "listByConversation()-equivalent returns all 3 messages in order");
    assert(allMsgs[allMsgs.length - 1].id === companionMsg2.id, "lastByConversation()-equivalent (order desc limit 1 logic) matches expected last message");

    // countMine() — new capability, no companion/conversation enumeration needed
    const { count: mineCount } = await clientB.from("messages").select("id", { count: "exact", head: true });
    assert(mineCount === 3, "countMine()-equivalent (direct RLS-scoped count) matches total messages for this user");
  }

  console.log("\n=== listMineWithChatMeta()-equivalent combined query ===");
  {
    const clientC = freshClient();
    await clientC.auth.signInAnonymously();
    const companion1 = await createCompanion(clientC, { name: "Meta1" });
    const conv1 = await createConversation(clientC, companion1.id);
    await createMessage(clientC, conv1.id, "companion", "first");
    await createMessage(clientC, conv1.id, "user", "reply");
    await createMessage(clientC, conv1.id, "companion", "unread one");

    const companion2 = await createCompanion(clientC, { name: "Meta2" }); // no conversation at all

    const { data, error } = await clientC
      .from("companions")
      .select("*, conversations(id, messages(id, conversation_id, sender, content, created_at, read_at, group_id))")
      .order("updated_at", { ascending: false });
    assert(!error, `combined embedded query succeeds (${error?.message ?? "ok"})`);

    const row1 = data.find((r) => r.id === companion1.id);
    const row2 = data.find((r) => r.id === companion2.id);
    // `conversations` is a single embedded OBJECT here, not an array —
    // PostgREST treats the UNIQUE(companion_id) constraint as a one-to-one
    // relationship. This was the exact real bug lib/db/companions.ts's
    // listMineWithChatMeta() had (indexed conversations?.[0], always
    // undefined on an object) until this test caught it.
    const msgs1 = row1?.conversations?.messages ?? [];
    const unread1 = msgs1.filter((m) => m.sender === "companion" && m.read_at === null).length;
    assert(msgs1.length === 3, "companion1's embedded messages array has all 3 messages");
    // 2 companion messages sent ("first", "unread one"), neither marked
    // read — 1 user message in between doesn't count.
    assert(unread1 === 2, "unread count derived correctly from embedded messages (2 unread companion messages)");
    assert(row2?.conversations == null, "companion2 (no conversation) has a null conversations field, not an error");
  }

  // delete_all_my_data() was removed with real account deletion (PROGRESS
  // §40). This now checks the same boundary for the browser's own delete
  // (companionsDb.removeCascade): D1 names both companions, its own and D2's.
  console.log("\n=== Companion delete — ownership boundary ===");
  {
    const clientD1 = freshClient();
    await clientD1.auth.signInAnonymously();
    const d1Companion = await createCompanion(clientD1, { name: "D1 Companion" });

    const clientD2 = freshClient();
    await clientD2.auth.signInAnonymously();
    const d2Companion = await createCompanion(clientD2, { name: "D2 Companion" });

    const { error: delErr } = await clientD1.from("companions").delete().in("id", [d1Companion.id, d2Companion.id]);
    assert(!delErr, `D1's delete runs without error (${delErr?.message ?? "ok"})`);

    const { data: d1After } = await admin.from("companions").select("id").eq("id", d1Companion.id).maybeSingle();
    assert(d1After === null, "D1's own companion is gone");

    const { data: d2After } = await admin.from("companions").select("id").eq("id", d2Companion.id).maybeSingle();
    assert(d2After?.id === d2Companion.id, "D2's companion is untouched — the delete did not cross the ownership boundary");
  }

  console.log("\n=== Cross-user RLS denial (re-verification against the migrated query shapes) ===");
  {
    const clientE = freshClient();
    await clientE.auth.signInAnonymously();
    const eCompanion = await createCompanion(clientE, { name: "E Companion" });
    const eConversation = await createConversation(clientE, eCompanion.id);
    await createMessage(clientE, eConversation.id, "companion", "secret");

    const clientF = freshClient();
    await clientF.auth.signInAnonymously();

    const { data: fReadsE } = await clientF.from("companions").select("*").eq("id", eCompanion.id).maybeSingle();
    assert(fReadsE === null, "F cannot read E's companion via the migrated query shape");

    const { data: fUpdate, error: fUpdateErr } = await clientF
      .from("companions")
      .update({ name: "hijacked" })
      .eq("id", eCompanion.id)
      .select();
    assert(!fUpdateErr && (fUpdate?.length ?? 0) === 0, "F's update() against E's companion silently affects zero rows (RLS), not an error that confirms existence");

    const { data: fMessages } = await clientF.from("messages").select("*").eq("conversation_id", eConversation.id);
    assert((fMessages?.length ?? 0) === 0, "F cannot read E's messages via listByConversation()-equivalent");

    // Chained WITH CHECK: F cannot insert a conversation pointing at E's companion even claiming ownership honestly
    const { data: fUserData } = await clientF.auth.getUser();
    const { error: chainedErr } = await clientF
      .from("conversations")
      .insert({ user_id: fUserData.user.id, companion_id: eCompanion.id });
    assert(!!chainedErr, `F cannot create a conversation against E's companion_id even with F's own honest user_id (${chainedErr?.message})`);
  }

  console.log(`\n=== RESULTS: ${pass} passed, ${fail} failed ===`);
  if (fail > 0) {
    console.log("Failures:", failures);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Test run threw:", e);
  process.exit(1);
});
