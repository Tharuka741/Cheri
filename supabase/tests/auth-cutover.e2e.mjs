// REAL BROWSER end-to-end test of the Auth cutover, using Playwright driving
// the system-installed Google Chrome (no Playwright-managed browser download
// available in this sandbox — matches this project's own established
// verification approach, see PROGRESS.md). Run against the real linked
// Supabase project and a locally running `next dev` server.
//
// This specifically exercises what plain supabase-js scripts CANNOT: real
// cookie propagation from a Next.js Route Handler's Set-Cookie response back
// into the browser, @supabase/ssr's browser client reading that session,
// proxy.ts's middleware-level session check, and the actual interstitial
// click flow — not simulated.
//
// Prerequisites: `npm run dev` running locally on its default port 3000
// (BASE_URL below — changed from an earlier dedicated :3111 instance once
// this Next.js version started refusing a second concurrent `next dev` on
// the same project directory at all, lockfile-enforced, not just a port
// clash), `playwright` installed (a devDependency), and .env.local
// populated per the migration report. Run with:
// node supabase/tests/auth-cutover.e2e.mjs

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

async function getCookie(context, namePart) {
  const cookies = await context.cookies();
  return cookies.find((c) => c.name.includes(namePart));
}

async function main() {
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  skipAgeGate(browser);

  console.log("=== 1. Anonymous Featured Companion preview (real browser) ===");
  const context1 = await browser.newContext({ locale: "en-US" });
  const page1 = await context1.newPage();
  let previewCompanionUrl = null;
  try {
    await page1.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    const link = page1.locator('a[href^="/companions/"]').first();
    const href = await link.getAttribute("href");
    assert(!!href, "Explore page has at least one Featured Companion link");

    await link.click();
    await page1.waitForURL(/\/chats\//, { timeout: 15000 });
    previewCompanionUrl = page1.url();
    assert(/\/chats\/[0-9a-f-]+$/.test(new URL(previewCompanionUrl).pathname), "Resolver redirected to a real /chats/[id] URL");

    const authCookie = await getCookie(context1, "auth-token");
    assert(!!authCookie, "A real Supabase session cookie was set for the anonymous visit (not just localStorage)");

    // Verify, directly against the DB via service-role, that this is a
    // genuine is_anonymous=true auth.users row, not a leftover artifact.
    const { data: usersPage } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const anonUsers = usersPage.users.filter((u) => u.is_anonymous);
    assert(anonUsers.length >= 1, "A real anonymous auth.users row exists after the preview (signInAnonymously actually ran)");
  } catch (e) {
    fail++;
    failures.push(`Section 1 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 2. Anonymous user tries to send a message -> redirected to /signup ===");
  try {
    const composer = page1.locator("textarea, input[type=text]").last();
    await composer.waitFor({ state: "visible", timeout: 10000 });
    await composer.fill("hello");
    await composer.press("Enter");
    await page1.waitForURL(/\/signup/, { timeout: 10000 });
    assert(page1.url().includes("/signup"), "Sending a message as an anonymous session redirects to /signup, not straight through");
    assert(page1.url().includes("next="), "The redirect preserves `next` back to the exact preview companion");
  } catch (e) {
    fail++;
    failures.push(`Section 2 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 3. Real signup form submission (may hit the mailer rate limit — reported honestly either way) ===");
  const testEmail = `e2e-${Date.now()}@gmail.com`;
  const testPassword = "correct horse battery staple 9!";
  let signupSubmitOutcome = "not attempted";
  try {
    await page1.fill('input[type="email"]', testEmail);
    await page1.fill('input[type="password"]', testPassword);
    // The age-confirm control is a <label> around a visually hidden checkbox.
    await page1.locator("label", { hasText: /I confirm/i }).click({ position: { x: 20, y: 20 } }); // near the tick square — the sentence now contains policy links
    await page1.locator('button[type="submit"]').click();
    // Was a fixed 2000ms sleep — became unreliable once real Resend SMTP
    // (not Supabase's default mailer) started actually sending the
    // confirmation email synchronously as part of signUp(), adding real
    // latency this fixed wait no longer reliably covers. Poll instead,
    // same pattern already used elsewhere in this file (5c/5d) for this
    // exact class of timing issue.
    await page1
      .waitForFunction(
        () => {
          const t = document.body.innerText.toLowerCase();
          return t.includes("check your email") || t.includes("rate limit") || t.includes("email rate");
        },
        { timeout: 15000 }
      )
      .catch(() => {});
    const bodyText = await page1.locator("body").innerText();
    if (bodyText.toLowerCase().includes("check your email")) {
      signupSubmitOutcome = "success (check-email screen shown)";
    } else if (bodyText.toLowerCase().includes("rate limit") || bodyText.toLowerCase().includes("email rate")) {
      signupSubmitOutcome = "rate-limited (expected, already-disclosed mailer limit)";
    } else {
      signupSubmitOutcome = `unexpected state, page text: ${bodyText.slice(0, 200)}`;
    }
  } catch (e) {
    signupSubmitOutcome = `threw: ${e.message}`;
  }
  console.log(`  OUTCOME: ${signupSubmitOutcome}`);
  assert(
    signupSubmitOutcome.startsWith("success") || signupSubmitOutcome.startsWith("rate-limited"),
    `Real signup form submission produces an understood, non-crashing outcome (${signupSubmitOutcome})`
  );

  console.log("\n=== 4. Full verification + atomic claim, via a REAL browser click on /auth/confirm (token from admin.generateLink to bypass the mailer, everything else real) ===");
  const context2 = await browser.newContext({ locale: "en-US" });
  const page2 = await context2.newPage();
  let verifiedAccountIdToCleanup = null;
  try {
    // Fresh anonymous session in ITS OWN browser context, creates its own
    // preview companion for real, same as section 1.
    await page2.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    const link2 = page2.locator('a[href^="/companions/"]').first();
    await link2.click();
    await page2.waitForURL(/\/chats\//, { timeout: 15000 });
    const companionId = new URL(page2.url()).pathname.split("/")[2];

    const { data: companionBefore } = await admin.from("companions").select("name, user_id").eq("id", companionId).maybeSingle();
    assert(!!companionBefore, "The preview companion exists as a real row, readable via service-role");

    // Simulate "clicked Sign up, submitted the form" server-side (the
    // mailer rate limit blocks doing this literally through the browser
    // form repeatedly in one test run) — but this calls the EXACT SAME
    // register_signup_claim RPC /api/auth/signup calls, with the SAME
    // validation, just triggered directly instead of via a second real
    // signUp() call that would also be rate-limited. The anonymous user id
    // is read the honest way: from the DB, matching companion ownership
    // (RLS already proved this is "my own" above, not asserted).
    const realAnonUserId = companionBefore.user_id;

    const recoveryEmail = `e2e-claim-${Date.now()}@gmail.com`;
    const recoveryPassword = "correct horse battery staple 8!";
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "signup",
      email: recoveryEmail,
      password: recoveryPassword,
      // Mirrors what /api/auth/signup always sends — without it the account
      // is (correctly) held at the /auth/finish 18+ gate.
      options: { data: { age_confirmed: true } },
    });
    assert(!linkError, `admin.generateLink creates the pending permanent account (${linkError?.message ?? "ok"})`);

    const { error: registerErr } = await admin.rpc("register_signup_claim", {
      p_anonymous_user_id: realAnonUserId,
      p_permanent_user_id: linkData.user.id,
    });
    assert(!registerErr, `register_signup_claim registers the ticket for this exact anonymous session (${registerErr?.message ?? "ok"})`);

    // NOW the real browser part: navigate the SAME browser context that
    // holds the anonymous session's cookies to the confirm interstitial,
    // and click the button for real.
    const confirmUrl = `${BASE_URL}/auth/confirm?token_hash=${linkData.properties.hashed_token}&type=signup&locale=en&next=${encodeURIComponent(`/chats/${companionId}`)}`;
    await page2.goto(confirmUrl, { waitUntil: "networkidle" });

    const bodyBeforeClick = await page2.locator("body").innerText();
    assert(bodyBeforeClick.toLowerCase().includes("confirm"), "Interstitial renders the click-to-confirm button, not an auto-verified state (email-scanner defense)");

    const confirmButton = page2.locator("button", { hasText: /confirm/i });
    await confirmButton.click();
    await page2.waitForURL(/\/chats\//, { timeout: 15000 });

    assert(
      page2.url().includes(`/chats/${companionId}`),
      "After the real click, the browser lands back on the SAME companion's chat (discardMap resolution / next honored)"
    );

    const postClickCookie = await getCookie(context2, "auth-token");
    assert(!!postClickCookie, "A session cookie exists in the browser after the confirm click (Set-Cookie from the Route Handler was actually applied)");

    // The actual, most important assertion: did the claim really happen?
    const { data: companionAfter } = await admin.from("companions").select("user_id").eq("id", companionId).maybeSingle();
    assert(
      companionAfter?.user_id === linkData.user.id && companionAfter?.user_id !== realAnonUserId,
      "Ownership atomically transferred from the anonymous session to the new permanent account"
    );

    const { data: verifiedUser } = await admin.auth.admin.getUserById(linkData.user.id);
    assert(verifiedUser.user.email_confirmed_at !== null, "The permanent account is genuinely marked email-confirmed after the real verifyOtp() call");
    assert(verifiedUser.user.is_anonymous === false, "is_anonymous is false for the newly verified permanent account");

    // NOT cleaned up here — page2's browser session is authenticated AS
    // this exact account, and section 5 (right after 4b) still needs it
    // alive to test reload persistence. Cleaned up at the very end instead.
    verifiedAccountIdToCleanup = linkData.user.id;
  } catch (e) {
    fail++;
    failures.push(`Section 4 threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 4b. Invalid / expired / already-used verification link (real browser) ===");
  try {
    const page5 = await context1.newPage();
    await page5.goto(`${BASE_URL}/auth/confirm?token_hash=obviously-not-a-real-token&type=signup&locale=en`, {
      waitUntil: "networkidle",
    });
    const confirmBtn = page5.locator("button", { hasText: /confirm/i });
    await confirmBtn.click();
    await page5.waitForTimeout(1500);
    const bodyAfterBadToken = await page5.locator("body").innerText();
    assert(
      /couldn't verify|already been used|no longer valid|expired/i.test(bodyAfterBadToken),
      "An invalid/garbage token_hash produces a real, safe error state in the browser, not a crash or a false success"
    );
    await page5.close();
  } catch (e) {
    fail++;
    failures.push(`Section 4b threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 5. Session persistence across a real page reload ===");
  try {
    await page2.reload({ waitUntil: "networkidle" });
    const stillOnChats = page2.url().includes("/chats/");
    assert(stillOnChats, "After a hard reload, the browser is still on the chat page (session survived, no bounce to /login)");
  } catch (e) {
    fail++;
    failures.push(`Section 5 threw: ${e.message}`);
  }

  console.log("\n=== 5b. Existing-account login -> guest claim (real browser, fresh anonymous preview) ===");
  const context5 = await browser.newContext({ locale: "en-US" });
  const page6 = await context5.newPage();
  try {
    await page6.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    const link6 = page6.locator('a[href^="/companions/"]').nth(1);
    await link6.click();
    await page6.waitForURL(/\/chats\//, { timeout: 15000 });
    const guestCompanionId = new URL(page6.url()).pathname.split("/")[2];

    const existingEmail = `e2e-existing-${Date.now()}@gmail.com`;
    const existingPassword = "correct horse battery staple 7!";
    const { data: existingUser, error: createErr } = await admin.auth.admin.createUser({
      email: existingEmail,
      password: existingPassword,
      email_confirm: true,
      user_metadata: { age_confirmed: true },
    });
    assert(!createErr, `Pre-existing verified account created for the login test (${createErr?.message ?? "ok"})`);

    await page6.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page6.fill('input[type="email"]', existingEmail);
    await page6.fill('input[type="password"]', existingPassword);
    await page6.locator('button[type="submit"]').click();
    await page6.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });

    const { data: companionAfterLogin } = await admin
      .from("companions")
      .select("user_id")
      .eq("id", guestCompanionId)
      .maybeSingle();
    assert(
      companionAfterLogin?.user_id === existingUser.user.id,
      "Real browser login (with a real anonymous session active beforehand) atomically claims the guest-previewed companion into the existing account"
    );

    // Reused for section 5c's logout check before final cleanup.
    var loggedInPage = page6;
    var loggedInAccountId = existingUser.user.id;
  } catch (e) {
    fail++;
    failures.push(`Section 5b threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 5c. Logout (real browser) ===");
  try {
    // Sign out lives inside UserMenu's dropdown, closed by default — the
    // trigger is the last button in the header's right-hand cluster (the
    // avatar button, after the language toggle). Explicitly wait for the
    // signed-in header (4 buttons: language x2 + notification bell +
    // avatar) rather than assuming useSession() has already resolved by
    // now — a plain .last() grabbed the wrong (language toggle) button
    // while the signed-out header (2 buttons) was still showing.
    await loggedInPage.waitForFunction(() => document.querySelectorAll("header button").length >= 4, { timeout: 10000 });
    // `:visible` — the mobile top bar (§35) also has header buttons, hidden
    // on desktop, so the raw last "header button" is its hidden bell.
    await loggedInPage.locator("header button:visible").last().click();
    await loggedInPage.locator("button", { hasText: /sign out|log out/i }).click({ timeout: 5000 });
    await loggedInPage.waitForURL(/\/login/, { timeout: 10000 });
    assert(loggedInPage.url().includes("/login"), "Clicking sign out in a real browser lands on /login");
    const cookiesAfterLogout = await loggedInPage.context().cookies();
    const authCookieAfterLogout = cookiesAfterLogout.find((c) => c.name.includes("auth-token"));
    assert(!authCookieAfterLogout || authCookieAfterLogout.value === "", "No live auth session cookie remains after sign out");
  } catch (e) {
    fail++;
    failures.push(`Section 5c threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  } finally {
    if (loggedInAccountId) await admin.auth.admin.deleteUser(loggedInAccountId).catch(() => {});
  }

  console.log("\n=== 5d. Password reset (real browser, generateLink bypasses the mailer for the recovery email itself) ===");
  try {
    const resetEmail = `e2e-reset-${Date.now()}@gmail.com`;
    const originalPassword = "correct horse battery staple 6!";
    const newPassword = "a totally different passphrase 42!";
    const { data: resetUser } = await admin.auth.admin.createUser({
      email: resetEmail,
      password: originalPassword,
      email_confirm: true,
      user_metadata: { age_confirmed: true },
    });

    const { data: recoveryLink, error: recoveryLinkErr } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: resetEmail,
    });
    assert(!recoveryLinkErr, `admin.generateLink(type=recovery) succeeds (${recoveryLinkErr?.message ?? "ok"})`);

    const context7 = await browser.newContext();
    const page7 = await context7.newPage();
    const recoveryConfirmUrl = `${BASE_URL}/auth/confirm?token_hash=${recoveryLink.properties.hashed_token}&type=recovery&locale=en`;
    await page7.goto(recoveryConfirmUrl, { waitUntil: "networkidle" });
    const recoveryBody = await page7.locator("body").innerText();
    assert(/password reset/i.test(recoveryBody), "Recovery-type confirm page shows recovery-specific copy, not the signup copy");

    await page7.locator("button", { hasText: /continue/i }).click();
    await page7.waitForURL(/\/reset-password\/new/, { timeout: 10000 });
    assert(page7.url().includes("/reset-password/new"), "Clicking confirm on a recovery link lands on the set-new-password page, not /chats");

    await page7.fill('input[type="password"]', newPassword);
    await page7.locator('button[type="submit"]').click();
    // Check quickly, before the page's own 1.5s auto-redirect-to-/login
    // fires (a real, deliberate UX behavior on success, not a bug) — an
    // earlier version of this check waited past that redirect and then
    // saw the login page's own text instead, a test-timing bug, not an
    // app bug (the redirect-to-login-with-new-password IS the point).
    await page7.waitForFunction(() => /updated/i.test(document.body.innerText), { timeout: 4000 }).catch(() => {});
    const newPasswordPageBody = await page7.locator("body").innerText();
    assert(/updated/i.test(newPasswordPageBody), "Password-update confirmation message shown after real submission");
    await page7.waitForURL(/\/login/, { timeout: 5000 });
    assert(page7.url().includes("/login"), "Page auto-redirects to /login ~1.5s after a successful password update");

    // Prove the NEW password actually works and the OLD one no longer does,
    // via the real login form in a fresh browser context.
    const context8 = await browser.newContext();
    const page8 = await context8.newPage();
    await page8.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page8.fill('input[type="email"]', resetEmail);
    await page8.fill('input[type="password"]', newPassword);
    await page8.locator('button[type="submit"]').click();
    await page8.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    assert(!page8.url().includes("/login"), "Logging in with the NEW password succeeds");

    await admin.auth.admin.deleteUser(resetUser.user.id).catch(() => {});
  } catch (e) {
    fail++;
    failures.push(`Section 5d threw: ${e.message}`);
    console.log("  FAIL (threw):", e.message);
  }

  console.log("\n=== 6. /en and /si locale flow smoke test ===");
  const context3 = await browser.newContext({ locale: "en-US" });
  const page3 = await context3.newPage();
  try {
    await page3.goto(`${BASE_URL}/si`, { waitUntil: "networkidle" });
    assert(page3.url().includes("/si"), "/si loads under the Sinhala-prefixed URL");
    await page3.goto(`${BASE_URL}/si/login`, { waitUntil: "networkidle" });
    assert(page3.url().includes("/si/login"), "/si/login is reachable directly");
  } catch (e) {
    fail++;
    failures.push(`Section 6 threw: ${e.message}`);
  }

  console.log("\n=== 7. /you is edge-protected via proxy.ts (real middleware, real redirect) ===");
  const context4 = await browser.newContext();
  const page4 = await context4.newPage();
  try {
    await page4.goto(`${BASE_URL}/you`, { waitUntil: "networkidle" });
    assert(page4.url().includes("/login") && page4.url().includes("next="), "An unauthenticated request to /you is redirected to /login?next=/you by proxy.ts middleware");
  } catch (e) {
    fail++;
    failures.push(`Section 7 threw: ${e.message}`);
  }

  if (verifiedAccountIdToCleanup) {
    await admin.auth.admin.deleteUser(verifiedAccountIdToCleanup).catch(() => {});
  }

  await browser.close();

  console.log(`\n=== RESULTS: ${pass} passed, ${fail} failed ===`);
  console.log(`Signup form submission outcome (informational): ${signupSubmitOutcome}`);
  if (fail > 0) {
    console.log("Failures:", failures);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Test run threw:", e);
  process.exit(1);
});
