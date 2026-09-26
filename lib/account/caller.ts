import "server-only";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in, permanent (non-guest) user making this request, read from
 * their own session cookies via getUser() (which revalidates with Supabase
 * Auth — not just a local JWT decode). Returns an error response instead
 * when there's no session (401) or it's a guest session (403): a guest has
 * no account to delete.
 */
export async function requirePermanentCaller(): Promise<
  | { user: User; supabase: Awaited<ReturnType<typeof createClient>>; response?: never }
  | { response: NextResponse; user?: never; supabase?: never }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { response: NextResponse.json({ code: "unauthenticated" }, { status: 401 }) };
  }
  if (user.is_anonymous || !user.email) {
    return { response: NextResponse.json({ code: "not_permanent" }, { status: 403 }) };
  }
  return { user, supabase };
}
