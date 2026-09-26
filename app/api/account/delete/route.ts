import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requirePermanentCaller } from "@/lib/account/caller";
import { deleteAccount, hasPasswordIdentity } from "@/lib/account/delete";
import { allowDeleteAccountPasswordAttempt } from "@/lib/rate-limit";

/**
 * Delete the caller's account after re-checking their password (accounts
 * with a password; Google-only accounts use /api/account/delete/request).
 *
 * The password is checked with a throwaway sign-in on a separate client
 * that has no cookies and persists nothing, so the caller's own session
 * isn't touched by the check. Attempts are rate-limited per user.
 */

const MAX_PASSWORD_LENGTH = 200;

export async function POST(request: Request) {
  const caller = await requirePermanentCaller();
  if (caller.response) return caller.response;
  const { user, supabase } = caller;

  let password: unknown;
  try {
    ({ password } = await request.json());
  } catch {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  if (typeof password !== "string" || !password || password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }

  if (!hasPasswordIdentity(user)) {
    return NextResponse.json({ code: "no_password" }, { status: 400 });
  }

  if (!(await allowDeleteAccountPasswordAttempt(user.id))) {
    return NextResponse.json({ code: "rate_limited" }, { status: 429 });
  }

  const checker = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );
  const { data: check, error: checkError } = await checker.auth.signInWithPassword({
    email: user.email!,
    password,
  });
  // Also require the check to have signed in as the SAME user, not merely
  // "some account with this email".
  if (checkError || check.user?.id !== user.id) {
    return NextResponse.json({ code: "wrong_password" }, { status: 401 });
  }

  if (!(await deleteAccount(user.id))) {
    return NextResponse.json({ code: "delete_failed" }, { status: 500 });
  }

  // Clear this browser's auth cookies. The account no longer exists, so
  // only the local sign-out matters; errors here don't change the outcome.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return NextResponse.json({ ok: true });
}
