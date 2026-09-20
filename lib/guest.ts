/**
 * Sentinel `Companion.user_id` for a signed-out visitor's preview companion.
 *
 * Created when a signed-out visitor meets a Featured Companion (see
 * `companionsDb.getOrCreateGuestCompanion`), so the exact same
 * Companion/Conversation/opening-message machinery real users get works
 * completely unmodified for the guest preview too — no parallel chat
 * implementation. The visitor can see the companion's opening hook message,
 * but sending a reply is gated (see the chat page's `handleSend`) into a
 * sign-up prompt.
 *
 * Claimed — reassigned from this sentinel to the visitor's real profile id —
 * the moment they sign up or log in (`companionsDb.claimGuestCompanions`),
 * so their preview conversation, opening message included, carries over
 * untouched.
 */
export const GUEST_USER_ID = "guest";

/**
 * Remaps a `/chats/[id]` redirect target when that companion id was just
 * discarded as a duplicate by `companionsDb.claimGuestCompanions` — points
 * login/signup at the surviving companion instead of one that no longer
 * exists. A no-op for any other path (including a `/chats/[id]` that wasn't
 * discarded, which isn't in the map at all).
 */
export function resolveClaimedChatPath(path: string, survivorByDiscardedId: Map<string, string>): string {
  const match = path.match(/^\/chats\/([^/?]+)$/);
  if (!match) return path;
  const survivorId = survivorByDiscardedId.get(match[1]);
  return survivorId ? `/chats/${survivorId}` : path;
}
