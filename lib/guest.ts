/**
 * Remaps a `/chats/[id]` redirect target when that companion id was just
 * discarded as a duplicate by the claim mechanism (`claim_pending_signup` /
 * `claim_via_login_token` — see supabase/migrations and the approved
 * architecture's §3.C) — points a post-claim redirect at the surviving
 * companion instead of one that no longer exists. A no-op for any other
 * path (including a `/chats/[id]` that wasn't discarded, which isn't in
 * the map at all).
 *
 * Superseded design note: the pre-Supabase version of this app used a
 * plain string sentinel (`GUEST_USER_ID = "guest"`) as a fake
 * `Companion.user_id` for signed-out preview data, since localStorage had
 * no real auth concept, and a matching `claimGuestCompanions()` function
 * to reassign it on sign-up/login. Both are gone as of the Auth cutover —
 * a "guest" is now a real Supabase Anonymous Sign-in
 * (`ensureSession()`/`signInAnonymously()`), a genuine `auth.users` row
 * RLS treats identically to a permanent account, and ownership transfer
 * happens exclusively through the `claim_pending_signup()`/
 * `claim_via_login_token()` database functions — no sentinel, no client-
 * side reassignment loop, no special-casing anywhere in the chat system.
 * This function's own job (remap a discarded companion id to its
 * survivor) is unchanged either way — only where the discard/survivor
 * mapping comes from changed (a claim RPC's returned `discardMap`).
 */
export function resolveClaimedChatPath(path: string, survivorByDiscardedId: Map<string, string>): string {
  const match = path.match(/^\/chats\/([^/?]+)$/);
  if (!match) return path;
  const survivorId = survivorByDiscardedId.get(match[1]);
  return survivorId ? `/chats/${survivorId}` : path;
}
