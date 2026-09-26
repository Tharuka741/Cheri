import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAccountDeletedEmail } from "@/lib/email/account-deletion";

/**
 * Real account deletion (PROGRESS.md §40). Every path — password
 * (/api/account/delete) and emailed link (/api/account/delete/confirm) —
 * ends in deleteAccount(), so there's one place that decides what
 * "deleted" means.
 *
 * Deleting the auth.users row is the whole mechanism: profiles, companions
 * and conversations reference it with ON DELETE CASCADE, messages cascade
 * from conversations, and account_deletion_tokens cascade too. The two
 * claim-support tables have no FK to auth.users, so they're cleared here
 * explicitly. deleteUser() is a hard delete (shouldSoftDelete defaults to
 * false) — the row is removed, not hidden.
 */

export const DELETION_TOKEN_TTL_MS = 30 * 60 * 1000;

export function hashDeletionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A random, URL-safe one-time token. Only its hash is ever stored. */
export function newDeletionToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Whether this account can confirm with a password. Checked server-side from
 * the user's own identities — never from anything the browser says.
 * Accounts without one (Google sign-in only) confirm by emailed link.
 */
export function hasPasswordIdentity(user: Pick<User, "identities">): boolean {
  return (user.identities ?? []).some((identity) => identity.provider === "email");
}

export async function deleteAccount(userId: string): Promise<boolean> {
  const admin = createAdminClient();

  // Captured before deletion, for the "account deleted" email.
  const { data: userData } = await admin.auth.admin.getUserById(userId);
  const email = userData.user?.email ?? null;
  const { data: profile } = await admin
    .from("profiles")
    .select("preferred_language")
    .eq("id", userId)
    .maybeSingle();

  const { error: ticketsError } = await admin
    .from("guest_claim_tickets")
    .delete()
    .or(`permanent_user_id.eq.${userId},anonymous_user_id.eq.${userId}`);
  if (ticketsError) console.error("[delete-account] guest_claim_tickets cleanup failed:", ticketsError.message);

  const { error: tokensError } = await admin.from("login_claim_tokens").delete().eq("anonymous_user_id", userId);
  if (tokensError) console.error("[delete-account] login_claim_tokens cleanup failed:", tokensError.message);

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error("[delete-account] deleteUser failed:", deleteError.message);
    return false;
  }

  // The account is already gone at this point; a failed goodbye email is
  // only logged (sendEmail never throws).
  if (email) {
    await sendAccountDeletedEmail({
      to: email,
      locale: profile?.preferred_language === "si" ? "si" : "en",
    });
  }
  return true;
}
