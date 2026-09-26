import { OAuthFinish } from "@/components/auth/oauth-finish";

/**
 * Last stop of "Continue with Google", after /auth/callback has exchanged
 * the code and run the guest claim. Also where AppShell sends a
 * Google-created account that still hasn't confirmed it's 18+ (see
 * Profile.needs_age_confirmation). Outside app/[locale]/ like /auth/confirm,
 * so `locale`/`next` come from the query string.
 */
export default async function FinishPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") && !params.next.startsWith("//") ? params.next : "/chats";
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <OAuthFinish locale={params.locale === "si" ? "si" : "en"} next={next} />
    </div>
  );
}
