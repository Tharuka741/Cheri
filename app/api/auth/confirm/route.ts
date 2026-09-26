import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { resolveClaimedChatPath } from "@/lib/guest";

/**
 * Called only from the /auth/confirm interstitial's explicit "Confirm your
 * email" click — never on the bare GET that page renders on, which is what
 * defends against an email-scanner/link-prefetch bot silently consuming the
 * single-use token before the real recipient clicks anything (plan §3.A).
 * The actual verification call (verifyOtp) is Supabase's real, standard,
 * documented mechanism — nothing invented here.
 */
export async function POST(request: Request) {
  let body: { token_hash?: unknown; type?: unknown; locale?: unknown; next?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { token_hash, type, locale, next } = body;
  if (typeof token_hash !== "string" || typeof type !== "string") {
    return NextResponse.json({ error: "Missing verification parameters." }, { status: 400 });
  }

  const safeLocale = locale === "si" ? "si" : "en";
  const localePrefix = safeLocale === "si" ? "/si" : "";
  const safeNext =
    typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/chats";

  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash,
    type: type as EmailOtpType,
  });

  if (verifyError) {
    return NextResponse.json(
      { error: verifyError.message, code: verifyError.code ?? null },
      { status: 400 }
    );
  }

  // Password recovery is a different verification type going through this
  // same endpoint (same email-scanner-safe interstitial pattern) — but it
  // has nothing to do with the signup claim ticket, and its destination is
  // "set a new password", not the resolved `next`/chats. Calling
  // claim_pending_signup() here would be harmless (it just finds no ticket
  // for an existing account and no-ops) but conflates two unrelated
  // concerns, so it's skipped entirely for this type.
  if (type === "recovery") {
    return NextResponse.json({ ok: true, redirectTo: `${localePrefix}/reset-password/new` });
  }

  // Same request, now authenticated as the newly-verified account —
  // claim_pending_signup() resolves its source from a ticket keyed by
  // auth.uid(), never from anything this route supplies.
  const { data: claimResult, error: claimError } = await supabase.rpc("claim_pending_signup");
  if (claimError) {
    console.error("claim_pending_signup failed:", claimError.message);
  }

  const discardMap = (claimResult as { discardMap?: Record<string, string> } | null)?.discardMap ?? {};
  const resolvedNext = resolveClaimedChatPath(safeNext, new Map(Object.entries(discardMap)));

  return NextResponse.json({
    ok: true,
    claimed: (claimResult as { claimed?: boolean } | null)?.claimed ?? false,
    redirectTo: `${localePrefix}${resolvedNext}`,
  });
}
