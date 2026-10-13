// End-to-end tests for "Continue with Google" — real Playwright + the
// system-installed Google Chrome, against the local dev server and the real
// linked Supabase project (same approach as the other suites here).
//
// What this CAN'T cover: the real Google consent screen and a genuine
// OAuth `code` (Google blocks automated browsers, and a code can't be
// minted without it). So the round trip is tested at both of its seams
// instead:
//   - the outbound side: the 18+ gate on /signup, the authorize request
//     (redirect_to, locale, age flag), and the guest-claim cookie + its
//     real login_claim_tokens row;
//   - the inbound side: /auth/callback's failure handling, and /auth/finish
//     + AppShell's 18+ gate for a Google-provider account, seeded via the
//     admin API and signed in through a real magiclink click-through.
// A real Google sign-in still needs a manual check once the provider is
// enabled in the Supabase dashboard.
//
// Run: node supabase/tests/google-oauth.e2e.mjs  (dev server on :3000)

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

let pass = 0;
let fail = 0;
function assert(cond, label) {
  if (cond) {
    pass++;
    console.log(`  PASS: ${label}`);
  } else {
    fail++;
    console.log(`  FAIL: ${label}`);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Intercepts the browser's navigation to Supabase's /authorize endpoint (aborting it — the provider may not even be enabled yet) and resolves with the URL it was headed to. */
function captureAuthorize(page) {
  return new Promise((resolve) => {
    page.route("**/auth/v1/authorize**", (route) => {
      resolve(new URL(route.request().url()));
      route.abort();
    });
  });
}

async function createPermanentUser({ ageConfirmed }) {
  const email = `e2e-google-${Date.now()}-${Math.random().toString(16).slice(2)}@gmail.com`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: ageConfirmed ? { age_confirmed: true } : {},
  });
  if (error) throw error;
  // No way to attach a real Google identity from here (GoTrue rebuilds
  // app_metadata.providers from actual identities on every sign-in), but the
  // gate deliberately keys on "permanent + no 18+ confirmation", not on the
  // provider — which is exactly the state a Google sign-up from /login is in.
  return { id: created.user.id, email };
}

async function signInViaMagiclink(page, email) {
  const { data: linkData, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  await page.goto(`${BASE_URL}/auth/confirm?token_hash=${linkData.properties.hashed_token}&type=magiclink&locale=en`, {
    waitUntil: "networkidle",
  });
  await page.locator("button", { hasText: /confirm/i }).click();
}

async function main() {
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  skipAgeGate(browser);
  const createdUserIds = [];

  try {
    console.log("\n1. /signup — Google button is gated on the 18+ checkbox");
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      let authorizeHit = false;
      await page.route("**/auth/v1/authorize**", (route) => {
        authorizeHit = true;
        route.abort();
      });
      await page.goto(`${BASE_URL}/signup`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /continue with google/i }).click();
      const alert = page.getByRole("alert").filter({ hasText: /18\+/ });
      await alert.waitFor({ timeout: 5000 }).catch(() => {});
      assert(await alert.isVisible(), "Unticked: clicking Google shows the 'confirm your age' message");
      await page.waitForTimeout(500);
      assert(!authorizeHit && page.url().endsWith("/signup"), "Unticked: no OAuth redirect started");
      await page.locator("label", { hasText: /I confirm I am 18/ }).click({ position: { x: 20, y: 20 } });
      assert(!(await alert.isVisible()), "Ticking the box clears the message");
      await ctx.close();
    }

    console.log("\n2. /signup (ticked, as a guest) — authorize request + guest-claim token");
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/companions/april-perera`, { waitUntil: "networkidle" });
      await page.waitForURL(/\/chats\//, { timeout: 45000 });

      await page.goto(`${BASE_URL}/signup?next=%2Fchats`, { waitUntil: "networkidle" });
      await page.locator("label", { hasText: /I confirm I am 18/ }).click({ position: { x: 20, y: 20 } });
      const authorize = captureAuthorize(page);
      await page.getByRole("button", { name: /continue with google/i }).click();
      const url = await authorize;
      assert(url.searchParams.get("provider") === "google", "Authorize request is for provider=google");
      const redirectTo = new URL(url.searchParams.get("redirect_to"));
      assert(redirectTo.pathname === "/auth/callback", `redirect_to points at /auth/callback (${redirectTo.pathname})`);
      assert(redirectTo.searchParams.get("locale") === "en", "redirect_to carries locale=en");
      assert(redirectTo.searchParams.get("age") === "1", "redirect_to carries the 18+ confirmation (age=1)");
      assert(redirectTo.searchParams.get("next") === "/chats", "redirect_to carries next");

      const claimCookie = (await ctx.cookies()).find((c) => c.name === "cheri_oauth_claim");
      assert(claimCookie && UUID.test(decodeURIComponent(claimCookie.value)), "Guest-claim token stored in cheri_oauth_claim cookie");
      assert(claimCookie?.path === "/auth", "Claim cookie is scoped to /auth");
      assert(!redirectTo.search.includes(claimCookie?.value ?? "@@"), "Claim token is NOT in the redirect URL");
      const { data: tokenRow } = await admin
        .from("login_claim_tokens")
        .select("anonymous_user_id, used_at")
        .eq("token", decodeURIComponent(claimCookie.value))
        .maybeSingle();
      assert(tokenRow && tokenRow.used_at === null, "Token exists as a real, unused login_claim_tokens row");
      if (tokenRow) {
        createdUserIds.push(tokenRow.anonymous_user_id);
        const { data: anon } = await admin.auth.admin.getUserById(tokenRow.anonymous_user_id);
        assert(anon?.user?.is_anonymous === true, "Token was minted for the guest's own anonymous account");
      }
      await ctx.close();
    }

    console.log("\n3. /login and /si/login — no age gate, no age flag, locale carried");
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
      let authorize = captureAuthorize(page);
      await page.getByRole("button", { name: /continue with google/i }).click();
      let redirectTo = new URL((await authorize).searchParams.get("redirect_to"));
      assert(redirectTo.searchParams.get("age") === null, "Login flow does not claim age confirmation");
      assert(!(await ctx.cookies()).some((c) => c.name === "cheri_oauth_claim" && c.value), "No claim cookie without a guest session");

      await page.unrouteAll({ behavior: "ignoreErrors" });
      await page.goto(`${BASE_URL}/si/login`, { waitUntil: "networkidle" });
      authorize = captureAuthorize(page);
      await page.getByRole("button", { name: /Google සමඟ ඉදිරියට/ }).click();
      redirectTo = new URL((await authorize).searchParams.get("redirect_to"));
      assert(redirectTo.searchParams.get("locale") === "si", "Sinhala login carries locale=si");
      await ctx.close();
    }

    console.log("\n4. /auth/callback failure handling");
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/auth/callback?locale=en&error=access_denied`, { waitUntil: "networkidle" });
      assert(new URL(page.url()).pathname === "/login" && page.url().includes("oauth_error=1"), "No code → /login?oauth_error=1");
      assert(await page.getByText(/Google sign-in didn't complete/).isVisible(), "Login page shows the Google error message");

      await page.goto(`${BASE_URL}/auth/callback?locale=si&code=not-a-real-code`, { waitUntil: "networkidle" });
      assert(new URL(page.url()).pathname === "/si/login", "Bogus code (si) → /si/login");
      await ctx.close();
    }

    console.log("\n5. Permanent account without 18+ confirmation (a Google sign-up from /login) — gated app-wide until confirmed");
    {
      const user = await createPermanentUser({ ageConfirmed: false });
      createdUserIds.push(user.id);
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await signInViaMagiclink(page, user.email);
      await page.waitForURL(/\/auth\/finish/, { timeout: 15000 });
      assert(true, "Landing in the app redirects to /auth/finish");

      await page.goto(`${BASE_URL}/you`, { waitUntil: "networkidle" });
      await page.waitForURL(/\/auth\/finish/, { timeout: 15000 });
      assert(page.url().includes("next=%2Fyou"), "Any app route redirects back to /auth/finish, preserving next");

      await page.getByRole("button", { name: /^continue$/i }).click();
      const alert = page.getByRole("alert").filter({ hasText: /18 or older/ });
      assert(await alert.isVisible(), "Continue without ticking shows the age message");
      assert(page.url().includes("/auth/finish"), "…and stays on /auth/finish");

      await page.locator("label", { hasText: /I confirm I am 18/ }).click({ position: { x: 20, y: 20 } });
      await page.getByRole("button", { name: /^continue$/i }).click();
      await page.waitForURL((u) => u.pathname === "/you", { timeout: 15000 });
      assert(true, "Confirming continues to the original destination (/you)");

      const { data: profile } = await admin.from("profiles").select("age_confirmed_at").eq("id", user.id).single();
      assert(profile?.age_confirmed_at !== null, "profiles.age_confirmed_at recorded");

      await page.goto(`${BASE_URL}/chats`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1500);
      assert(new URL(page.url()).pathname === "/chats", "Once confirmed, no further redirects");
      await ctx.close();
    }

    console.log("\n6. Account already age-confirmed — /auth/finish passes straight through");
    {
      const user = await createPermanentUser({ ageConfirmed: true });
      createdUserIds.push(user.id);
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await signInViaMagiclink(page, user.email);
      await page.waitForURL(/\/chats/, { timeout: 15000 });
      await page.goto(`${BASE_URL}/auth/finish?locale=en&next=%2Fchats`, { waitUntil: "networkidle" });
      await page.waitForURL((u) => u.pathname === "/chats", { timeout: 15000 });
      assert(true, "/auth/finish forwards straight to next");
      await ctx.close();
    }

    console.log("\n7. Signed-out visit to /auth/finish → /login");
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/auth/finish?locale=en&next=%2Fchats`, { waitUntil: "networkidle" });
      await page.waitForURL((u) => u.pathname === "/login", { timeout: 15000 });
      assert(true, "No session → /login");
      await ctx.close();
    }
  } catch (err) {
    fail++;
    console.error("Unexpected error:", err);
  } finally {
    for (const id of createdUserIds) await admin.auth.admin.deleteUser(id).catch(() => {});
    await browser.close();
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

main();
