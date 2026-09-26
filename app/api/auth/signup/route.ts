import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAccountExistsEmail } from "@/lib/email/account-exists";
import { allowAccountExistsEmail } from "@/lib/rate-limit";

/**
 * Server-orchestrated signup (plan §3.A, the revision that closed the
 * "arbitrary account" residual risk raised during review). The browser
 * never calls supabase.auth.signUp() directly — it posts credentials here,
 * and THIS code makes that call, so the server observes the resulting
 * account id itself instead of trusting a client-supplied one.
 *
 * Sequence:
 *   1. Read the caller's own session from request cookies (never trust a
 *      client-supplied id for "who is asking").
 *   2. Call the real, standard supabase.auth.signUp() — identical API call
 *      to what a browser would make, just from trusted server code.
 *   3. If the caller was anonymous, register a claim ticket via the
 *      service-role client (register_signup_claim's EXECUTE grant is
 *      revoked from authenticated/anon entirely — this route is the only
 *      caller that can exist).
 */

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;

interface SignupBody {
  email?: unknown;
  password?: unknown;
  locale?: unknown;
  next?: unknown;
  ageConfirmed?: unknown;
}

/**
 * Base URL for links in emails this route sends itself. Taken from SITE_URL,
 * never from the request's Host header (which a caller controls). The
 * request origin is only trusted in local development.
 */
function getSiteUrl(requestOrigin: string): string {
  const configured = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return process.env.NODE_ENV === "development" ? requestOrigin : "https://cheriai.co";
}

export async function POST(request: Request) {
  let body: SignupBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { email, password, locale, next, ageConfirmed } = body;

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email ||
    email.length > MAX_EMAIL_LENGTH ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return NextResponse.json({ error: "Missing or invalid fields." }, { status: 400 });
  }

  if (ageConfirmed !== true) {
    return NextResponse.json({ error: "Age confirmation is required." }, { status: 400 });
  }

  const safeLocale = locale === "si" ? "si" : "en";
  const safeNext =
    typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : null;

  const supabase = await createClient();
  const {
    data: { user: caller },
  } = await supabase.auth.getUser();

  if (caller && caller.is_anonymous === false) {
    return NextResponse.json(
      { error: "Already signed in to a registered account." },
      { status: 409 }
    );
  }

  const anonymousUserId = caller?.is_anonymous ? caller.id : null;

  const origin = new URL(request.url).origin;
  // `type` is intentionally not set here — it comes from the email
  // template itself (the Confirm signup template hardcodes `&type=signup`
  // when it appends `{{ .TokenHash }}` to `{{ .RedirectTo }}`, which is
  // this exact URL; see the required dashboard template change documented
  // in the migration report). Supabase's default template still uses
  // `{{ .ConfirmationURL }}` (its own hosted verify-then-redirect), which
  // never reaches /auth/confirm with usable params at all — confirmed
  // directly against this project's live email template config, not
  // assumed.
  const redirectParams = new URLSearchParams({ locale: safeLocale });
  if (safeNext) redirectParams.set("next", safeNext);

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?${redirectParams.toString()}`,
      data: {
        preferred_language: safeLocale,
        age_confirmed: true,
      },
    },
  });

  // An address that already belongs to a confirmed account doesn't come
  // back as an error: Supabase returns an obfuscated user with no
  // identities and sends no email. We answer exactly as for a new signup,
  // so the form can't be used to find out who has an account, and instead
  // email the address itself to tell its real owner to log in. (An
  // existing but still-unconfirmed signup comes back with its identity and
  // gets its confirmation email re-sent by Supabase, so it doesn't land here.)
  //
  // The send is awaited on purpose: a new signup's response also waits on
  // Supabase sending its email, so the two cases take a similar time.
  if (
    signUpError?.code === "user_already_exists" ||
    (!signUpError && signUpData.user && signUpData.user.identities?.length === 0)
  ) {
    if (await allowAccountExistsEmail(email)) {
      await sendAccountExistsEmail({ to: email, locale: safeLocale, siteUrl: getSiteUrl(origin) });
    }
    return NextResponse.json({ ok: true, emailConfirmationRequired: true });
  }

  if (signUpError) {
    // Supabase's own message is safe to relay here (rate limit / already
    // registered / weak password) — it never reveals whether OUR claim
    // logic did anything, since we haven't reached that step yet.
    return NextResponse.json({ error: signUpError.message }, { status: 400 });
  }

  const permanentUserId = signUpData.user?.id;
  if (!permanentUserId) {
    return NextResponse.json({ error: "Signup did not return a user." }, { status: 500 });
  }

  if (anonymousUserId) {
    const admin = createAdminClient();
    const { error: claimRegisterError } = await admin.rpc("register_signup_claim", {
      p_anonymous_user_id: anonymousUserId,
      p_permanent_user_id: permanentUserId,
    });
    if (claimRegisterError) {
      // Non-fatal for the visible signup flow — the account was created
      // and the confirmation email sent either way; a claim registration
      // failure here just means prior anonymous data won't transfer (the
      // account-continuity gap the plan documents as an accepted edge
      // case, not a security issue). Logged, not surfaced as a signup
      // failure to the user, matching "email verification/signup
      // integrity is not the same concern as data continuity" (plan §3
      // clarification 4).
      console.error("register_signup_claim failed:", claimRegisterError.message);
    }
  }

  return NextResponse.json({ ok: true, emailConfirmationRequired: !signUpData.session });
}
