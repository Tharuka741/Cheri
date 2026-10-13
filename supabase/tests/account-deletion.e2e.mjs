// REAL BROWSER end-to-end test of account deletion (PROGRESS.md §40):
// the password path through the real /you dialog, the emailed-link path
// through the real /auth/delete-account page, auth/guest rejection, token
// expiry/reuse, password rate limiting, and "nothing left behind" checks
// against every table. Playwright + system Chrome against `next dev` and
// the real linked Supabase project, same as the other suites.
//
// Every test account uses a Resend test address (delivered+…@resend.dev):
// deletion sends real emails through Resend, and those addresses are
// accepted without reaching a real inbox or hurting sender reputation.
//
// The emailed token itself can't be read back (only its hash is stored),
// so link-path tests seed their own token row with the same hashing the
// server uses, then drive the real page/API with it.

import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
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

const PASSWORD = "correct-horse-battery-1";
const created = new Set();

function testEmail(tag) {
  return `delivered+del-${tag}-${Date.now()}-${randomBytes(3).toString("hex")}@resend.dev`;
}

/** A confirmed, age-confirmed account with one companion, conversation and two messages. */
async function seedAccount(tag) {
  const email = testEmail(tag);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { age_confirmed: true },
  });
  if (error) throw error;
  const userId = data.user.id;
  created.add(userId);
  const { data: companion, error: cErr } = await admin
    .from("companions")
    .insert({ user_id: userId, name: "Test", personality: "sweetheart", backstory: "", avatar: "/avatars/avatar-1.jpg" })
    .select()
    .single();
  if (cErr) throw cErr;
  const { data: conversation, error: vErr } = await admin
    .from("conversations")
    .insert({ user_id: userId, companion_id: companion.id })
    .select()
    .single();
  if (vErr) throw vErr;
  const { error: mErr } = await admin.from("messages").insert([
    { conversation_id: conversation.id, sender: "user", content: "hi", user_id: userId },
    { conversation_id: conversation.id, sender: "companion", content: "hello", user_id: userId },
  ]);
  if (mErr) throw mErr;
  return { email, userId };
}

async function userExists(userId) {
  const { data } = await admin.auth.admin.getUserById(userId);
  return !!data?.user;
}

/** Row counts for this user id in every table that can hold their data. */
async function leftovers(userId) {
  const counts = {};
  const checks = [
    ["profiles", "id"],
    ["companions", "user_id"],
    ["conversations", "user_id"],
    ["messages", "user_id"],
    ["account_deletion_tokens", "user_id"],
    ["guest_claim_tickets", "permanent_user_id"],
  ];
  for (const [table, column] of checks) {
    const { count } = await admin.from(table).select("*", { count: "exact", head: true }).eq(column, userId);
    counts[table] = count ?? 0;
  }
  return counts;
}

function allZero(counts) {
  return Object.values(counts).every((n) => n === 0);
}

async function seedToken(userId, { expiresInMs = 30 * 60 * 1000 } = {}) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { error } = await admin.from("account_deletion_tokens").insert({
    token_hash: tokenHash,
    user_id: userId,
    expires_at: new Date(Date.now() + expiresInMs).toISOString(),
  });
  if (error) throw error;
  return token;
}

async function api(page, url, body) {
  return page.evaluate(
    async ({ url, body }) => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      let json = null;
      try {
        json = await res.json();
      } catch {
        /* non-JSON */
      }
      return { status: res.status, json };
    },
    { url, body }
  );
}

async function logIn(page, email) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/chats/, { timeout: 20000 });
}

async function section(title, fn) {
  console.log(`\n=== ${title} ===`);
  try {
    await fn();
  } catch (e) {
    fail++;
    failures.push(`${title} threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  skipAgeGate(browser);

  await section("1. No session -> 401; guest session -> 403", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`);
    const r1 = await api(page, "/api/account/delete", { password: "x" });
    assert(r1.status === 401, `password route without a session -> 401 (got ${r1.status})`);
    const r2 = await api(page, "/api/account/delete/request", {});
    assert(r2.status === 401, `link-request route without a session -> 401 (got ${r2.status})`);

    // Meeting a Featured Companion creates a real anonymous session.
    await page.locator('a[href^="/companions/"]').first().click();
    await page.waitForURL(/\/chats\//, { timeout: 20000 });
    const r3 = await api(page, "/api/account/delete", { password: "x" });
    assert(r3.status === 403, `password route for a guest -> 403 (got ${r3.status})`);
    const r4 = await api(page, "/api/account/delete/request", {});
    assert(r4.status === 403, `link-request route for a guest -> 403 (got ${r4.status})`);
    await ctx.close();
  });

  await section("2. Password path through the real /you dialog", async () => {
    const { email, userId } = await seedAccount("pw");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await logIn(page, email);
    await page.evaluate(() => localStorage.setItem("cheri:pending-companion", "{}"));
    await page.goto(`${BASE_URL}/you`);

    await page.getByRole("button", { name: "Delete account" }).click();
    const typeBox = page.getByPlaceholder("Type DELETE to confirm");
    const pwBox = page.getByPlaceholder("Your password");
    await pwBox.waitFor({ timeout: 10000 });
    assert(true, "dialog shows a password field for an email/password account");
    const confirmBtn = page.locator(".fixed").getByRole("button", { name: "Delete account" });

    await pwBox.fill(PASSWORD);
    assert(await confirmBtn.isDisabled(), "confirm stays disabled until DELETE is typed");
    await typeBox.fill("DELETE");
    await pwBox.fill("wrong-password-9");
    await confirmBtn.click();
    await page.getByText("That password isn't right.").waitFor({ timeout: 15000 });
    assert(true, "wrong password shows an error");
    assert(await userExists(userId), "account still exists after a wrong password");
    assert(page.url().endsWith("/you"), "still on /you (not signed out) after a wrong password");

    await pwBox.fill(PASSWORD);
    await confirmBtn.click();
    await page.waitForURL(/\/auth\/delete-account\?done=1/, { timeout: 20000 });
    await page.getByText("Your account has been deleted").waitFor({ timeout: 10000 });
    assert(true, "lands on the 'account deleted' screen");
    assert(!(await userExists(userId)), "auth user is gone");
    const left = await leftovers(userId);
    assert(allZero(left), `no rows left in any table (${JSON.stringify(left)})`);
    const localKeys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("cheri:")));
    assert(localKeys.length === 0, `local cheri:* data cleared (left: ${localKeys.join(",") || "none"})`);
    const authCookies = (await ctx.cookies()).filter((c) => c.name.includes("auth-token"));
    assert(authCookies.length === 0, "browser auth cookies cleared");
    created.delete(userId);

    const { data: again, error: againErr } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { age_confirmed: true },
    });
    assert(!againErr && !!again.user, "the same email can be used for a brand-new account afterwards");
    if (again?.user) created.add(again.user.id);
    await ctx.close();
  });

  await section("3. Password attempts are rate-limited per user", async () => {
    const { email, userId } = await seedAccount("rl");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await logIn(page, email);
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await api(page, "/api/account/delete", { password: `wrong-${i}` })).status);
    }
    assert(statuses.slice(0, 5).every((s) => s === 401), `first 5 wrong passwords -> 401 (got ${statuses.slice(0, 5)})`);
    assert(statuses[5] === 429, `6th attempt -> 429 (got ${statuses[5]})`);
    const blocked = await api(page, "/api/account/delete", { password: PASSWORD });
    assert(blocked.status === 429, `even the right password is blocked while limited (got ${blocked.status})`);
    assert(await userExists(userId), "account still exists");
    await ctx.close();
  });

  await section("4. Requesting the emailed link stores only a hash", async () => {
    const { email, userId } = await seedAccount("req");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await logIn(page, email);
    const res = await api(page, "/api/account/delete/request", { locale: "en" });
    assert(res.status === 200, `link request -> 200 and email sent via Resend (got ${res.status} ${JSON.stringify(res.json)})`);
    const { data: rows } = await admin.from("account_deletion_tokens").select("*").eq("user_id", userId);
    assert(rows?.length === 1, "one token row created");
    assert(/^[0-9a-f]{64}$/.test(rows?.[0]?.token_hash ?? ""), "stored value is a SHA-256 hex hash, not the raw token");
    const expiresIn = new Date(rows?.[0]?.expires_at).getTime() - Date.now();
    assert(expiresIn > 25 * 60 * 1000 && expiresIn <= 30 * 60 * 1000, "expires in ~30 minutes");
    assert(await userExists(userId), "requesting the link deletes nothing");
    await ctx.close();
  });

  await section("5. Emailed link through the real /auth/delete-account page (same browser signed in)", async () => {
    const { email, userId } = await seedAccount("link");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await logIn(page, email);
    const token = await seedToken(userId);
    await page.goto(`${BASE_URL}/auth/delete-account?token=${token}&locale=en`);
    await page.getByRole("button", { name: "Delete my account" }).waitFor({ timeout: 10000 });
    assert(await userExists(userId), "opening the link alone deletes nothing (scanner-safe)");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByText("Your account has been deleted").waitFor({ timeout: 20000 });
    assert(!(await userExists(userId)), "auth user is gone after pressing the button");
    const left = await leftovers(userId);
    assert(allZero(left), `no rows left in any table (${JSON.stringify(left)})`);
    const authCookies = (await ctx.cookies()).filter((c) => c.name.includes("auth-token"));
    assert(authCookies.length === 0, "this browser (signed in as the deleted user) was signed out");
    created.delete(userId);
    await ctx.close();
  });

  await section("6. Link works from a browser that isn't signed in; other sessions untouched", async () => {
    const victim = await seedAccount("link2");
    const bystander = await seedAccount("bystander");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await logIn(page, bystander.email);
    const token = await seedToken(victim.userId);
    await page.goto(`${BASE_URL}/auth/delete-account?token=${token}&locale=si`);
    await page.getByRole("button", { name: "මගේ ගිණුම මකන්න" }).click();
    await page.getByText("ඔබේ ගිණුම මකා දමා ඇත").first().waitFor({ timeout: 20000 });
    assert(true, "Sinhala page completes the deletion");
    assert(!(await userExists(victim.userId)), "the token's account is deleted");
    assert(await userExists(bystander.userId), "the signed-in bystander account is untouched");
    const authCookies = (await ctx.cookies()).filter((c) => c.name.includes("auth-token"));
    assert(authCookies.length > 0, "the bystander stays signed in");
    created.delete(victim.userId);
    await ctx.close();
  });

  await section("7. Bad tokens: reused, expired, made up, missing", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/auth/delete-account`);
    await page.getByText("This link doesn't work").waitFor({ timeout: 10000 });
    assert(true, "page with no token shows the invalid-link message");

    const reuse = await seedAccount("reuse");
    const token = await seedToken(reuse.userId);
    const first = await api(page, "/api/account/delete/confirm", { token });
    assert(first.status === 200, `first use -> 200 (got ${first.status})`);
    created.delete(reuse.userId);
    const second = await api(page, "/api/account/delete/confirm", { token });
    assert(second.status === 400 && second.json?.code === "invalid_token", `second use -> 400 invalid_token (got ${second.status})`);

    const expired = await seedAccount("expired");
    const expiredToken = await seedToken(expired.userId, { expiresInMs: -60 * 1000 });
    await page.goto(`${BASE_URL}/auth/delete-account?token=${expiredToken}&locale=en`);
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByText("This link doesn't work").waitFor({ timeout: 15000 });
    assert(true, "expired link shows the invalid-link message");
    assert(await userExists(expired.userId), "expired link deletes nothing");

    const madeUp = await api(page, "/api/account/delete/confirm", { token: randomBytes(32).toString("base64url") });
    assert(madeUp.status === 400 && madeUp.json?.code === "invalid_token", `made-up token -> 400 (got ${madeUp.status})`);
    await ctx.close();
  });

  await browser.close();

  for (const id of created) await admin.auth.admin.deleteUser(id).catch(() => {});

  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("Failures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
}

main().catch(async (e) => {
  console.error(e);
  for (const id of created) await admin.auth.admin.deleteUser(id).catch(() => {});
  process.exit(1);
});
