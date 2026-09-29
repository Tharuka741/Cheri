import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requirePermanentCaller } from "@/lib/account/caller";
import { hasPasswordIdentity } from "@/lib/account/delete";
import { createAdminClient } from "@/lib/supabase/admin";
import { allowChangePasswordAttempt } from "@/lib/rate-limit";

/**
 * Change the caller's password from Settings, after re-checking the current
 * one. The check is a throwaway sign-in on a cookie-less client (same as
 * /api/account/delete), so the caller's own session isn't touched; attempts
 * are rate-limited per user. Other devices are signed out afterwards; this
 * one stays signed in (except in the reauthentication fallback below).
 *
 * Accounts without a password (Google sign-in only) get `no_password` and
 * set one through the reset-password email instead.
 */

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;

export async function POST(request: Request) {
  const caller = await requirePermanentCaller();
  if (caller.response) return caller.response;
  const { user, supabase } = caller;

  let currentPassword: unknown;
  let newPassword: unknown;
  try {
    ({ currentPassword, newPassword } = await request.json());
  } catch {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    currentPassword.length > MAX_PASSWORD_LENGTH ||
    typeof newPassword !== "string" ||
    newPassword.length > MAX_PASSWORD_LENGTH
  ) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json({ code: "too_short" }, { status: 400 });
  }
  if (newPassword === currentPassword) {
    return NextResponse.json({ code: "same_password" }, { status: 400 });
  }

  if (!hasPasswordIdentity(user)) {
    return NextResponse.json({ code: "no_password" }, { status: 400 });
  }

  if (!(await allowChangePasswordAttempt(user.id))) {
    return NextResponse.json({ code: "rate_limited" }, { status: 429 });
  }

  const checker = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );
  const { data: check, error: checkError } = await checker.auth.signInWithPassword({
    email: user.email!,
    password: currentPassword,
  });
  if (checkError || check.user?.id !== user.id) {
    return NextResponse.json({ code: "wrong_password" }, { status: 401 });
  }
  // The check created a session of its own; end it so it isn't left behind.
  await checker.auth.signOut({ scope: "local" }).catch(() => {});

  // Updated as the caller, on their own session: Supabase then ends every
  // other session for the account and keeps this one. (The admin API would
  // also work but revokes all sessions, this device included.)
  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (!updateError) return NextResponse.json({ ok: true });

  if (updateError.code === "weak_password" || updateError.code === "same_password") {
    return NextResponse.json({ code: updateError.code }, { status: 400 });
  }

  // With Supabase's "secure password change" setting on, an older session
  // needs a reauthentication nonce. The current password was just checked,
  // which is the stronger proof, so update through the admin API instead.
  // That signs out every session, so the browser is told to sign in again.
  if (updateError.code === "reauthentication_needed") {
    const { error: adminError } = await createAdminClient().auth.admin.updateUserById(user.id, {
      password: newPassword,
    });
    if (!adminError) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      return NextResponse.json({ ok: true, signedOut: true });
    }
    console.error("[change-password] admin update failed:", adminError.message);
  } else {
    console.error("[change-password] update failed:", updateError.message);
  }
  return NextResponse.json({ code: "update_failed" }, { status: 500 });
}
