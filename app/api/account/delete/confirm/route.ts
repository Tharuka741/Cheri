import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteAccount, hashDeletionToken } from "@/lib/account/delete";

/**
 * Redeem an emailed deletion token — called only from the explicit button
 * press on /auth/delete-account, never on the page's own load (email
 * scanners open links automatically).
 *
 * The token alone is the proof: it was emailed to the account's address,
 * the same trust a password-reset link carries, so this works from any
 * device, signed in or not. Redemption is one conditional UPDATE (unused
 * and unexpired → mark used), so a token can't be redeemed twice even by
 * two simultaneous requests.
 */
export async function POST(request: Request) {
  let token: unknown;
  try {
    ({ token } = await request.json());
  } catch {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  if (typeof token !== "string" || !token || token.length > 200) {
    return NextResponse.json({ code: "invalid_token" }, { status: 400 });
  }

  const tokenHash = hashDeletionToken(token);
  const admin = createAdminClient();
  const { data: redeemed, error: redeemError } = await admin
    .from("account_deletion_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("token_hash", tokenHash)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("user_id")
    .maybeSingle();

  if (redeemError) {
    console.error("[delete-account] token redeem failed:", redeemError.message);
    return NextResponse.json({ code: "confirm_failed" }, { status: 500 });
  }
  if (!redeemed) {
    return NextResponse.json({ code: "invalid_token" }, { status: 400 });
  }

  if (!(await deleteAccount(redeemed.user_id))) {
    // Give the link back so the user can retry instead of requesting a new one.
    await admin.from("account_deletion_tokens").update({ used_at: null }).eq("token_hash", tokenHash);
    return NextResponse.json({ code: "delete_failed" }, { status: 500 });
  }

  // userId lets the page sign this browser out if it was signed in as the
  // deleted account (only someone holding the emailed token gets it).
  return NextResponse.json({ ok: true, userId: redeemed.user_id });
}
