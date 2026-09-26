import { ConfirmInterstitial } from "@/components/auth/confirm-interstitial";

/**
 * Deliberately NOT under app/[locale]/ — this route does no rendering of
 * translated content beyond a couple of static labels, and needs to work
 * before we know anything about the visitor. It reads `locale`/`next` from
 * the query string (threaded through by /api/auth/signup's emailRedirectTo)
 * to redirect to the right place afterward.
 *
 * Renders only a "Confirm your email" button — verifyOtp() does NOT fire on
 * this bare page load. That's deliberate: email security scanners/link-
 * preview bots sometimes pre-fetch links in emails, which would otherwise
 * consume this single-use token before the real recipient ever clicks
 * anything. Verification only happens on the button's own explicit click,
 * handled client-side in ConfirmInterstitial. See plan §3.A.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <ConfirmInterstitial
        tokenHash={params.token_hash ?? null}
        type={params.type ?? null}
        locale={params.locale ?? "en"}
        next={params.next ?? null}
      />
    </div>
  );
}
