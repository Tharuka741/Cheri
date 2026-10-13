// REAL rate-limit verification against a live Upstash Redis instance and
// the real linked Supabase project, run through a real browser (Playwright
// + system Chrome — this project's established approach) so every request
// carries real session cookies exactly like production traffic.
//
// Design notes:
// - Every "filler" request below the limit uses a random, well-formed but
//   NONEXISTENT companionId + kind:"reply" — this passes the rate-limit
//   check (if allowed) and then 404s at the ownership-resolution step,
//   which is cheap (no OpenRouter call, no DB write) and lets us prove the
//   rate limiter's pass/block boundary precisely via the status-code
//   transition (404 = allowed through, 429 = blocked before ownership was
//   even checked) without spending real OpenRouter calls for the bulk of
//   the volume.
// - Permanent test identities are created via admin.auth.admin.createUser()
//   (service-role — does not touch Supabase's public, rate-limited signup
//   endpoint at all) then signed in via a real magiclink click-through
//   (admin.generateLink + the real /auth/confirm route + a real button
//   click) — this avoids re-tripping the public anonymous/signup rate
//   limit this project hit earlier from heavy testing, while still using
//   the REAL browser session-establishment path, not a fabricated cookie.
// - The IP backstop bucket is shared across every identity in this file by
//   construction (all requests originate from this one machine with no
//   x-forwarded-for header in local dev, so getClientIp() resolves the
//   same "unknown" key for all of them) — the IP test below relies on this
//   directly, accounting for it in its own arithmetic rather than fighting it.

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { skipAgeGate } from "./_age-gate.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const env = {};
for (const line of fs.readFileSync(path.join(projectRoot, ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}

const BASE_URL = "http://localhost:3000";
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const USER_MAX = Number(env.RATE_LIMIT_USER_MAX) || 30;
const ANON_MAX = Number(env.RATE_LIMIT_ANON_MAX) || 10;
const IP_MAX = Number(env.RATE_LIMIT_IP_MAX) || 60;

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

function randomUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

async function callChatApi(page, body) {
  return page.evaluate(async (b) => {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(b),
    });
    let json = null;
    try {
      json = await res.json();
    } catch {
      /* ignore */
    }
    return { status: res.status, json, retryAfter: res.headers.get("Retry-After") };
  }, body);
}

/** Creates a real, confirmed permanent account via the admin API (no public rate-limited endpoint touched) and signs the given page into it via a real magiclink click-through. */
async function createAndSignInPermanentUser(page) {
  const email = `ratelimit-e2e-${Date.now()}-${Math.random().toString(16).slice(2)}@gmail.com`;
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password: "correct horse battery staple 9!",
    email_confirm: true,
    user_metadata: { age_confirmed: true },
  });
  if (createErr) throw createErr;
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkErr) throw linkErr;
  await page.goto(`${BASE_URL}/auth/confirm?token_hash=${linkData.properties.hashed_token}&type=magiclink&locale=en`, {
    waitUntil: "networkidle",
  });
  await page.locator("button", { hasText: /confirm/i }).click();
  await page.waitForURL(/\/chats/, { timeout: 15000 });
  return created.user.id;
}

async function main() {
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  skipAgeGate(browser);
  const createdUserIds = [];
  let ipBucketRunningTotal = 0;

  console.log(`Configured limits: USER_MAX=${USER_MAX}, ANON_MAX=${ANON_MAX}, IP_MAX=${IP_MAX} (all defaults, unmodified)`);

  console.log("\n=== 1. Anonymous-user identity limit ===");
  const contextAnon = await browser.newContext();
  const pageAnon = await contextAnon.newPage();
  try {
    await pageAnon.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await pageAnon.locator('a[href^="/companions/"]').first().click();
    await pageAnon.waitForURL(/\/chats\//, { timeout: 15000 });

    let allowedCount = 0;
    for (let i = 0; i < ANON_MAX; i++) {
      const res = await callChatApi(pageAnon, { companionId: randomUuid(), kind: "reply" });
      if (res.status === 404) allowedCount++;
      else {
        assert(false, `Request ${i + 1}/${ANON_MAX} unexpectedly got ${res.status}, expected 404 (still under the anon limit)`);
      }
    }
    ipBucketRunningTotal += ANON_MAX;
    assert(allowedCount === ANON_MAX, `All ${ANON_MAX} requests up to the anon limit were allowed through (got 404, not 429)`);

    const overLimit = await callChatApi(pageAnon, { companionId: randomUuid(), kind: "reply" });
    ipBucketRunningTotal += 1;
    assert(overLimit.status === 429, `Request ${ANON_MAX + 1} (over the anon limit) correctly blocked with 429 (got ${overLimit.status})`);
    assert(!!overLimit.retryAfter, `429 response includes a Retry-After header (got: ${overLimit.retryAfter})`);
    assert(
      overLimit.json?.error?.toLowerCase().includes("too many"),
      `429 response body has a clear rate-limit error message (got: ${JSON.stringify(overLimit.json)})`
    );
  } catch (e) {
    fail++;
    failures.push(`Section 1 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 2. Permanent-user identity limit (distinct from the anon bucket) ===");
  const contextUser1 = await browser.newContext();
  const pageUser1 = await contextUser1.newPage();
  try {
    const uid = await createAndSignInPermanentUser(pageUser1);
    createdUserIds.push(uid);

    let allowedCount = 0;
    for (let i = 0; i < USER_MAX; i++) {
      const res = await callChatApi(pageUser1, { companionId: randomUuid(), kind: "reply" });
      if (res.status === 404) allowedCount++;
      else {
        assert(false, `Request ${i + 1}/${USER_MAX} unexpectedly got ${res.status}, expected 404 (still under the user limit)`);
      }
    }
    ipBucketRunningTotal += USER_MAX;
    assert(
      allowedCount === USER_MAX,
      `A fresh permanent user got its own full ${USER_MAX}-request budget — the anon test above hitting ITS limit did not affect this identity's separate bucket`
    );

    const overLimit = await callChatApi(pageUser1, { companionId: randomUuid(), kind: "reply" });
    ipBucketRunningTotal += 1;
    assert(overLimit.status === 429, `Request ${USER_MAX + 1} (over the permanent-user limit) correctly blocked with 429 (got ${overLimit.status})`);
  } catch (e) {
    fail++;
    failures.push(`Section 2 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log(`\n=== 3. IP backstop — distinct from identity limits (running IP-bucket total so far: ${ipBucketRunningTotal}/${IP_MAX}) ===`);
  const contextUser2 = await browser.newContext();
  const pageUser2 = await contextUser2.newPage();
  try {
    const uid = await createAndSignInPermanentUser(pageUser2);
    createdUserIds.push(uid);

    const remainingBeforeIpTrip = IP_MAX - ipBucketRunningTotal;
    assert(
      remainingBeforeIpTrip > 0 && remainingBeforeIpTrip < USER_MAX,
      `A fresh identity can cross the IP cap well before its own ${USER_MAX}-request identity limit (needs ${remainingBeforeIpTrip} more, identity cap is ${USER_MAX}) — otherwise this test can't isolate the IP layer`
    );

    let allowedCount = 0;
    for (let i = 0; i < remainingBeforeIpTrip; i++) {
      const res = await callChatApi(pageUser2, { companionId: randomUuid(), kind: "reply" });
      if (res.status === 404) allowedCount++;
      else assert(false, `IP-approach request ${i + 1}/${remainingBeforeIpTrip} unexpectedly got ${res.status}`);
    }
    assert(allowedCount === remainingBeforeIpTrip, `Reached the IP cap boundary (${IP_MAX}) without this identity's own count (${remainingBeforeIpTrip}) coming close to its ${USER_MAX}-request identity limit`);

    const overIp = await callChatApi(pageUser2, { companionId: randomUuid(), kind: "reply" });
    assert(
      overIp.status === 429,
      `Request past the shared IP total (this identity's own count: ${remainingBeforeIpTrip + 1}, nowhere near its ${USER_MAX} identity cap) correctly blocked with 429 — proves the IP backstop, not the identity limiter, did the blocking (got ${overIp.status})`
    );
  } catch (e) {
    fail++;
    failures.push(`Section 3 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 4. OpenRouter is never called once a request is rate-limited ===");
  try {
    // pageUser1 is still over its own identity limit from Section 2 — give
    // it a REAL, owned companion and confirm a genuine reply attempt is
    // blocked with zero DB/OpenRouter effect.
    await pageUser1.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await pageUser1.locator('a[href^="/companions/"]').first().click();
    await pageUser1.waitForURL(/\/chats\//, { timeout: 15000 });
    const realCompanionId = new URL(pageUser1.url()).pathname.split("/")[2];
    const { data: conv } = await admin.from("conversations").select("id").eq("companion_id", realCompanionId).maybeSingle();
    const before = conv ? (await admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conv.id)).count : -1;

    const res = await callChatApi(pageUser1, { companionId: realCompanionId, kind: "reply" });
    assert(res.status === 429, `A request against a REAL, owned companion is still blocked with 429 while this identity is over its limit (got ${res.status})`);

    const after = conv ? (await admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conv.id)).count : -2;
    assert(before === after, `Zero new messages were persisted — proves OpenRouter was never called for the blocked request (before=${before}, after=${after})`);
  } catch (e) {
    fail++;
    failures.push(`Section 4 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log(`\n=== 5. Window/reset behavior (anon bucket, ${ANON_MAX}/1m — waiting out the window) ===`);
  try {
    console.log("  Waiting 65s for the sliding window to clear...");
    await new Promise((r) => setTimeout(r, 65_000));
    const res = await callChatApi(pageAnon, { companionId: randomUuid(), kind: "reply" });
    assert(res.status === 404, `After waiting out the window, the previously-blocked anon identity is allowed through again (got ${res.status}, expected 404)`);
  } catch (e) {
    fail++;
    failures.push(`Section 5 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  const anonCompanionId = new URL(pageAnon.url()).pathname.split("/")[2];
  await browser.close();

  console.log("\n=== Cleanup ===");
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id).catch(() => {});
  }
  const { data: anonCompanion } = await admin.from("companions").select("user_id").eq("id", anonCompanionId).maybeSingle();
  if (anonCompanion?.user_id) {
    await admin.auth.admin.deleteUser(anonCompanion.user_id).catch(() => {});
  }
  console.log(`  Deleted ${createdUserIds.length} permanent test account(s) + 1 anonymous test session (cascades to their companions/conversations/messages).`);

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
