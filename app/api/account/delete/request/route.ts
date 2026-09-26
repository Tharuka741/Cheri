import { NextResponse } from "next/server";
import { requirePermanentCaller } from "@/lib/account/caller";
import { DELETION_TOKEN_TTL_MS, hashDeletionToken, newDeletionToken } from "@/lib/account/delete";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendDeletionConfirmEmail } from "@/lib/email/account-deletion";
import { allowDeleteAccountEmail } from "@/lib/rate-limit";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Email the caller a one-time "confirm account deletion" link. The UI
 * offers this to accounts with no password (Google sign-in); it's safe for
 * any permanent account, since whoever controls the inbox could reset the
 * password anyway. Only the token's hash is stored.
 */
export async function POST(request: Request) {
  const caller = await requirePermanentCaller();
  if (caller.response) return caller.response;
  const { user } = caller;

  let locale: unknown;
  try {
    ({ locale } = await request.json());
  } catch {
    locale = "en";
  }
  const safeLocale = locale === "si" ? "si" : "en";

  if (!(await allowDeleteAccountEmail(user.id))) {
    return NextResponse.json({ code: "rate_limited" }, { status: 429 });
  }

  const token = newDeletionToken();
  const tokenHash = hashDeletionToken(token);
  const admin = createAdminClient();
  const { error: insertError } = await admin.from("account_deletion_tokens").insert({
    token_hash: tokenHash,
    user_id: user.id,
    expires_at: new Date(Date.now() + DELETION_TOKEN_TTL_MS).toISOString(),
  });
  if (insertError) {
    console.error("[delete-account] token insert failed:", insertError.message);
    return NextResponse.json({ code: "request_failed" }, { status: 500 });
  }

  const params = new URLSearchParams({ token, locale: safeLocale });
  const confirmUrl = `${getSiteUrl(new URL(request.url).origin)}/auth/delete-account?${params.toString()}`;
  const sent = await sendDeletionConfirmEmail({ to: user.email!, locale: safeLocale, confirmUrl });
  if (!sent) {
    // Don't leave a live token for an email that never went out.
    await admin.from("account_deletion_tokens").delete().eq("token_hash", tokenHash);
    return NextResponse.json({ code: "email_failed" }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
