import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

/**
 * Service-role client — bypasses RLS entirely. `import "server-only"` above
 * makes any accidental import from client code a hard build failure, not
 * just a convention.
 *
 * Per the approved architecture, this has exactly ONE legitimate call site:
 * `/api/auth/signup`'s call to `register_signup_claim` (that function's
 * EXECUTE grant is deliberately revoked from `authenticated`/`anon` — the
 * service-role bypass is what makes it callable at all, and only from
 * there). Every other claim/auth operation runs through the request-scoped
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
