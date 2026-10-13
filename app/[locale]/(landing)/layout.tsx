import { setRequestLocale } from "next-intl/server";

// The marketing landing page (/welcome) sits outside (app), so it gets none
// of the app chrome (AppShell, nav bars, session providers) and stays
// fully static. setRequestLocale is required per segment for that (§4).
export default async function LandingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return children;
}
