import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/supabase";

/**
 * Browser client — publishable key only, RLS-protected. Safe to import from
 * any "use client" component. This key alone grants nothing; every table it
 * can touch is gated by the RLS policies applied in supabase/migrations.
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}

/**
 * Lazily-created singleton for the data layer (lib/db/companions.ts and
 * friends) — every call site shares one client instance per tab instead of
 * constructing a fresh one per query, matching the recommended
 * @supabase/ssr pattern.
 */
let singleton: ReturnType<typeof createClient> | null = null;
export function getBrowserClient() {
  if (!singleton) singleton = createClient();
  return singleton;
}
