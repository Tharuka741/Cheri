import { DeleteAccountConfirm } from "@/components/account/delete-account-confirm";

/**
 * Landing page for the emailed "confirm account deletion" link, and the
 * "your account has been deleted" screen every deletion ends on (?done=1).
 *
 * Under /auth/ (not app/[locale]/) for the same reasons as /auth/confirm:
 * the link must work whatever language the email was read in, and proxy.ts
 * skips the locale rewrite for /auth/*. Nothing is deleted on page load —
 * only on the button press — because email scanners open links on their own.
 */
export default async function DeleteAccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <DeleteAccountConfirm
        token={params.token ?? null}
        done={params.done === "1"}
        locale={params.locale === "si" ? "si" : "en"}
      />
    </div>
  );
}
