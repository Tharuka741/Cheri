import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

/**
 * Service-role client — bypasses RLS entirely. `import "server-only"` above
 * makes any accidental import from client code a hard build failure, not
 * just a convention.
 *
 * Legitimate call sites, each server-only and each acting on an identity
 * the server itself verified (never a client-supplied id):
 * - `/api/auth/signup` → `register_signup_claim` (EXECUTE revoked from
 *   `authenticated`/`anon`; the service-role bypass is the only way in).
 * - Account deletion (`lib/account/delete.ts`, `/api/account/delete/*`) →
 *   `auth.admin.deleteUser`, claim-table cleanup, and the
 *   `account_deletion_tokens` table (no client grants at all).
 * - `/api/account/password` → `auth.admin.updateUserById`, only as a
 *   fallback when Supabase demands reauthentication, after the caller's
 *   current password was re-checked.
 * - `/api/chat` (`lib/chat/generate.ts`) → `record_companion_messages`
 *   (the only way a companion message gets saved; browsers can insert only
 *   `sender = 'user'`) and `refund_message_coins`, both for the user id
 *   `getUser()` returned, never one from the request body.
 * - Coin purchases (`lib/payments/orders.ts`, `/api/coins/checkout`,
 *   `/api/coins/orders/[orderId]`, `/api/payments/genie/webhook`) →
 *   `payment_orders`/`payment_customers` (no client write access) and
 *   `fulfil_payment_order`, only after re-reading the transaction from
 *   Dialog's API.
 * - `/api/dev/lab` → the dev testing lab's fixtures. Returns 404 outside
 *   development, and checks ownership through the RLS client first.
 * Every other claim/auth operation runs through the request-scoped
 * client in server.ts, which respects RLS and carries the real caller's
 * session — do not reach for this client as a shortcut around RLS anywhere
 * else.
 *
 * Verified during implementation (not assumed): as of this Supabase
 * project's current Auth service version, the new-format "secret" key is
 * NOT yet honored by the GoTrue Admin API (`/auth/v1/admin/*`) — only the
 * legacy `service_role` JWT works there, even though the new key format
 * works fine for ordinary PostgREST/RPC calls. SUPABASE_SECRET_KEY holds
 * the legacy JWT for this reason; re-check this if Supabase later migrates
 * GoTrue to accept the new key format, since the two are equivalent from a
 * security-model standpoint (both are the full-bypass service-role secret).
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
