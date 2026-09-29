import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthRedirectOrigin } from "@/lib/site-url";

/**
 * Sends Supabase's "Reset Password" email. Done here rather than in the
 * browser so the link's base URL comes from getAuthRedirectOrigin() (the
 * canonical, allow-listed site URL), not from whichever host the visitor
 * happened to load (www.cheriai.co isn't on the allow list, and Supabase's
 * fallback produced a broken link).
 *
 * Always answers {ok:true}: the reply mustn't reveal whether an account
 * exists for the address. Supabase applies its own per-address email limit.
 */

const MAX_EMAIL_LENGTH = 320;

export async function POST(request: Request) {
  let body: { email?: unknown; locale?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email || email.length > MAX_EMAIL_LENGTH || !email.includes("@")) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  const locale = body.locale === "si" ? "si" : "en";

  // `type` comes from the email template itself (it appends
  // `&token_hash={{ .TokenHash }}&type=recovery` to `{{ .RedirectTo }}`),
  // so only the locale goes in here.
  const redirectOrigin = getAuthRedirectOrigin(new URL(request.url).origin);
  const redirectParams = new URLSearchParams({ locale });

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${redirectOrigin}/auth/confirm?${redirectParams.toString()}`,
  });
  if (error) console.error("[reset-password] resetPasswordForEmail failed:", error.message);

  return NextResponse.json({ ok: true });
}
