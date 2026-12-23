// Integration test for the Supabase claim mechanism (anonymous -> permanent
// account data continuity), run against a REAL linked Supabase project —
// real anonymous sessions, real signUp()/signInWithPassword() calls, real
// RLS enforcement. Not mocked, not run against a local stand-in.
//
// This tests the DB layer directly (schema, RLS, the 6 functions in
// supabase/migrations/20260924100300_functions.sql), independent of
// whichever Next.js routes currently call these functions in the app.
// app/api/auth/signup/route.ts's register_signup_claim call is the same
// service-role pattern this script's admin.rpc(...) call exercises.
//
// Run with: node supabase/tests/claim-mechanism.integration.mjs (from the
// project root, with .env.local populated per README/plan §7-8).
// Uses real Supabase Auth email sending for one path (signInWithPassword
// after a real signUp()) — expect Test A to report SKIPPED if the
// project's default mailer rate limit has already been used up during a
// prior run; configure custom SMTP to remove that limit.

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
  // Each "session" needs its own client instance (own in-memory storage) so
  // multiple identities can be juggled in one script without clobbering
  // each other's session state — mirrors separate browser tabs/devices.
  return createClient(URL, PUBLISHABLE, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const admin = createClient(URL, SECRET, {
  auth: { autoRefreshToken: false, persistSession: false },
});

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

async function createCompanion(client, name) {
  const { data: userData } = await client.auth.getUser();
  const uid = userData.user.id;
  const { data: companion, error: cErr } = await client
    .from("companions")
    .insert({
      user_id: uid,
      name,
      personality: "sweetheart",
      backstory: "test",
      avatar: "test-avatar",
    })
    .select()
    .single();
  if (cErr) throw new Error(`createCompanion(${name}) failed: ${cErr.message}`);

  const { data: convo, error: convErr } = await client
    .from("conversations")
    .insert({ user_id: uid, companion_id: companion.id })
    .select()
    .single();
  if (convErr)
    throw new Error(`createConversation(${name}) failed: ${convErr.message}`);

  // Companion messages are saved only by the server since the Coins
  // migrations (20261223100*), so seed through the admin client, like
  // /api/chat does.
  const { data: msg, error: mErr } = await admin
    .from("messages")
    .insert({
      conversation_id: convo.id,
      user_id: uid,
      sender: "companion",
      content: `hi from ${name}`,
    })
    .select()
    .single();
  if (mErr) throw new Error(`createMessage(${name}) failed: ${mErr.message}`);

  return { companion, conversation: convo, message: msg };
}

async function signUpAndConfirm(client, email, password) {
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw new Error(`signUp(${email}) failed: ${error.message}`);
  const permanentUserId = data.user.id;
  if (data.session !== null) {
    console.log(
      `  NOTE: signUp() returned a non-null session unexpectedly for ${email} — project's "Confirm email" setting may be off.`
    );
  }
  return permanentUserId;
}

// Creates a fresh, unconfirmed permanent account WITHOUT going through the
// public signUp() endpoint's email-send rate limit — used for tests that
// exercise claim-function authorization logic, not the signUp()->email
// path itself (that path is validated once for real in Test A). Mirrors
// signUp()'s resulting state (a real auth.users row, is_anonymous=false,
// email_confirmed_at null) closely enough for register_signup_claim's own
// validation to accept it.
async function createUnconfirmedPermanentAccount(email, password) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: false,
  });
  if (error) throw new Error(`admin.createUser(${email}) failed: ${error.message}`);
  return data.user.id;
}

async function main() {
  console.log("=== Test A: signup-claim happy path (real client.auth.signUp()) ===");
  try {
    const clientA = freshClient();
    const { data: anonA, error: anonAErr } =
      await clientA.auth.signInAnonymously();
    if (anonAErr) throw anonAErr;
    const aUid = anonA.user.id;
    const { companion: aria } = await createCompanion(clientA, "Aria");

    const emailB = `test-b-${Date.now()}@gmail.com`;
    const passwordB = "correct horse battery staple 1!";
    const permanentUserId = await signUpAndConfirm(clientA, emailB, passwordB);

    // Simulates the /api/auth/signup Route Handler's service-role call.
    const { error: registerErr } = await admin.rpc("register_signup_claim", {
      p_anonymous_user_id: aUid,
      p_permanent_user_id: permanentUserId,
    });
    assert(!registerErr, "register_signup_claim succeeds via service-role");

    // Simulates the user clicking the verification link (Supabase's own
    // verifyOtp mechanism is not re-tested here — that's Supabase's own
    // tested guarantee; we're testing OUR claim logic once a verified
    // session for P genuinely exists).
    await admin.auth.admin.updateUserById(permanentUserId, {
      email_confirm: true,
    });

    const clientB = freshClient();
    const { data: signInB, error: signInErr } =
      await clientB.auth.signInWithPassword({
        email: emailB,
        password: passwordB,
      });
    assert(
      !signInErr && signInB.user.id === permanentUserId,
      "signInWithPassword succeeds once confirmed, session is P"
    );

    const { data: claimResult, error: claimErr } = await clientB.rpc(
      "claim_pending_signup"
    );
    assert(!claimErr, `claim_pending_signup callable by authenticated (${claimErr?.message ?? "ok"})`);
    assert(claimResult?.claimed === true, "claim_pending_signup reports claimed:true");
    assert(
      Object.keys(claimResult?.discardMap ?? {}).length === 0,
      "no duplicate, discardMap empty"
    );

    const { data: seenByB } = await clientB
      .from("companions")
      .select("id,name,user_id")
      .eq("id", aria.id)
      .maybeSingle();
    assert(seenByB?.user_id === permanentUserId, "B now owns Aria");

    // The DB-level invariant from the user's point 4: companions/
    // conversations/messages must all agree on owner after the claim.
    const { data: invariantRows } = await admin
      .from("messages")
      .select("user_id, conversations!inner(user_id, companion_id, companions!inner(user_id))")
      .eq("conversations.companion_id", aria.id);
    const allMatch = (invariantRows ?? []).every(
      (r) =>
        r.user_id === permanentUserId &&
        r.conversations.user_id === permanentUserId &&
        r.conversations.companions.user_id === permanentUserId
    );
    assert(
      allMatch && (invariantRows?.length ?? 0) > 0,
      "companions.user_id = conversations.user_id = messages.user_id for every message, post-claim"
    );

    // A's old (pre-login) anonymous session/token: RLS, not session
    // validity, must be what blocks it now.
    const { data: seenByA } = await clientA
      .from("companions")
      .select("id")
      .eq("id", aria.id)
      .maybeSingle();
    assert(seenByA === null, "A's old session sees zero rows for the claimed companion (RLS, not session timing)");
  } catch (e) {
    if (String(e?.message ?? e).includes("email rate limit exceeded")) {
      console.log(
        "  SKIPPED: Supabase's default shared mailer rate-limited this project's " +
          "test signUp() calls (no custom SMTP configured — a real production-" +
          "readiness item, not a bug in the claim logic). The real client.auth." +
          "signUp() -> session:null contract was already confirmed manually " +
          "earlier in this session; Tests B/C/D below exercise the same claim " +
          "functions via admin.createUser()-seeded accounts instead, which is " +
          "not rate-limited and tests the exact same downstream authorization " +
          "logic."
      );
    } else {
      throw e;
    }
  }

  console.log("\n=== Test B: adversarial — B must claim only A's data, never C's ===");
  {
    const clientA = freshClient();
    await clientA.auth.signInAnonymously();
    const { data: userA } = await clientA.auth.getUser();
    const { companion: ariaB } = await createCompanion(clientA, "AriaB");

    const clientC = freshClient();
    await clientC.auth.signInAnonymously();
    const { companion: cleoB } = await createCompanion(clientC, "CleoB");

    const emailB2 = `test-b2-${Date.now()}@gmail.com`;
    const passwordB2 = "correct horse battery staple 2!";
    const permanentUserId = await createUnconfirmedPermanentAccount(emailB2, passwordB2);
    await admin.rpc("register_signup_claim", {
      p_anonymous_user_id: userA.user.id,
      p_permanent_user_id: permanentUserId,
    });
    await admin.auth.admin.updateUserById(permanentUserId, {
      email_confirm: true,
    });

    const clientB = freshClient();
    await clientB.auth.signInWithPassword({ email: emailB2, password: passwordB2 });
    const { data: claimResult } = await clientB.rpc("claim_pending_signup");
    assert(claimResult?.claimed === true, "B claims successfully");

    const { data: bHasAria } = await clientB
      .from("companions")
      .select("id")
      .eq("id", ariaB.id)
      .maybeSingle();
    assert(bHasAria?.id === ariaB.id, "B owns AriaB (its own claimed data)");

    const { data: bHasCleo } = await clientB
      .from("companions")
      .select("id")
      .eq("id", cleoB.id)
      .maybeSingle();
    assert(bHasCleo === null, "B does NOT own CleoB (C's unrelated anonymous data)");

    // Direct RPC access attempts, as B (a real, non-anonymous, authenticated
    // session) — every path must fail closed.
    const { error: directRegisterErr } = await clientB.rpc(
      "register_signup_claim",
      { p_anonymous_user_id: userA.user.id, p_permanent_user_id: permanentUserId }
    );
    assert(
      !!directRegisterErr,
      `register_signup_claim is unreachable via normal client (got: ${directRegisterErr?.message})`
    );

    const guessedToken = "00000000-0000-0000-0000-000000000000";
    const { data: guessResult, error: guessErr } = await clientB.rpc(
      "claim_via_login_token",
      { p_token: guessedToken }
    );
    assert(
      !guessErr && guessResult?.claimed === false,
      "a guessed/constructed token id resolves to claimed:false, not an error leaking existence"
    );
  }

  console.log("\n=== Test C: existing-account login claim + the required negative test ===");
  {
    // A real, pre-existing, already-verified account B2.
    const emailB2 = `test-existing-${Date.now()}@gmail.com`;
    const passwordB2 = "correct horse battery staple 3!";
    const { data: createdB2, error: createB2Err } =
      await admin.auth.admin.createUser({
        email: emailB2,
        password: passwordB2,
        email_confirm: true,
      });
    if (createB2Err) throw createB2Err;

    const clientA2 = freshClient();
    await clientA2.auth.signInAnonymously();
    const { companion: ariaC } = await createCompanion(clientA2, "AriaC");

    const clientC2 = freshClient();
    await clientC2.auth.signInAnonymously();
    const { companion: cleoC } = await createCompanion(clientC2, "CleoC");

    // Legitimate flow: A2 mints its own token, logs into B2, redeems.
    const { data: tokenA2, error: mintErr } = await clientA2.rpc(
      "begin_guest_claim_for_login"
    );
    assert(!mintErr, `begin_guest_claim_for_login succeeds for anonymous caller (${mintErr?.message ?? "ok"})`);

    const { error: loginErr } = await clientA2.auth.signInWithPassword({
      email: emailB2,
      password: passwordB2,
    });
    assert(!loginErr, "signInWithPassword into existing account succeeds");
    const { data: nowUser } = await clientA2.auth.getUser();
    assert(
      nowUser.user.id === createdB2.user.id,
      "SDK's current session is now B2 immediately after signInWithPassword"
    );

    const { data: claimViaLogin, error: claimViaLoginErr } = await clientA2.rpc(
      "claim_via_login_token",
      { p_token: tokenA2 }
    );
    assert(!claimViaLoginErr, `claim_via_login_token succeeds (${claimViaLoginErr?.message ?? "ok"})`);
    assert(claimViaLogin?.claimed === true, "claim_via_login_token reports claimed:true");

    const { data: b2HasAria } = await clientA2
      .from("companions")
      .select("id")
      .eq("id", ariaC.id)
      .maybeSingle();
    assert(b2HasAria?.id === ariaC.id, "B2 now owns AriaC");

    // Required negative test, verbatim: "anonymous A logs into existing
    // account B; while authenticated as B, attempts to claim anonymous C's
    // data via any available path — must fail."
    // Path 1: reuse the (now single-use-consumed) token again.
    const { data: replay } = await clientA2.rpc("claim_via_login_token", {
      p_token: tokenA2,
    });
    assert(replay?.claimed === false, "replaying an already-used token is a safe no-op");

    // Path 2: a guessed/constructed token targeting C2's data.
    const { data: guessedForC } = await clientA2.rpc("claim_via_login_token", {
      p_token: "11111111-1111-1111-1111-111111111111",
    });
    assert(
      guessedForC?.claimed === false,
      "a guessed token cannot be used to claim C2's data"
    );

    const { data: b2HasCleo } = await clientA2
      .from("companions")
      .select("id")
      .eq("id", cleoC.id)
      .maybeSingle();
    assert(b2HasCleo === null, "B2 does NOT own CleoC after all attempts — C2's data untouched");

    // Confirm C2 (still anonymous, untouched) still owns its own data.
    const { data: cStillHasCleo } = await clientC2
      .from("companions")
      .select("id")
      .eq("id", cleoC.id)
      .maybeSingle();
    assert(cStillHasCleo?.id === cleoC.id, "C2 still owns CleoC — nothing was silently reassigned");
  }

  console.log("\n=== Test D: unauthenticated / anon-role access ===");
  {
    const anonNoSession = freshClient(); // never signs in at all — no session, anon Postgres role
    const { data, error } = await anonNoSession.from("companions").select("id");
    // Stronger than a silent empty result: anon has ZERO table grants (not
    // just RLS-filtered), so this fails at the grants layer with an
    // explicit permission error before RLS is even consulted — verified
    // via a direct check (error.code 42501 "permission denied for table
    // companions"), not assumed from the earlier grant-inspection queries.
    assert(
      data === null && error?.code === "42501",
      "completely unauthenticated request is rejected at the grants layer (42501), not silently filtered"
    );

    const { error: fnErr } = await anonNoSession.rpc("begin_guest_claim_for_login");
    assert(!!fnErr, `begin_guest_claim_for_login unreachable with no session at all (${fnErr?.message})`);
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
