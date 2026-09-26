import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/supabase";

/**
 * Request-scoped server client — publishable key + the caller's own session
 * cookies. Respects RLS exactly as if the request came from the browser
 * directly. Use this in Server Components, Route Handlers, and Server
 * Actions for anything that should be scoped to the current user —
 * including admin.uid()-derived claim calls. Never use this for the
 * service-role client; see admin.ts for that.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component that can't write cookies —
            // the middleware's session refresh already handles this case.
          }
        },
      },
    }
  );
}
