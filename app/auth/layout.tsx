import type { Metadata, Viewport } from "next";
import { APP_VIEWPORT } from "@/lib/viewport";
import { Outfit, Manrope, Noto_Sans_Sinhala, JetBrains_Mono } from "next/font/google";
import "../globals.css";

// A real, separate root layout for the /auth/* segment tree, which
// deliberately lives outside app/[locale]/ (see proxy.ts's
// isLocaleIndependentAuthRoute for why — one canonical URL regardless of
// locale). Without this, Next.js had no <html>/<body>-providing layout for
// this segment at all — /auth/confirm rendered with zero stylesheets
// applied (confirmed directly: curl showed no <link rel="stylesheet"> tags
// here at all, vs. a real one on every page under [locale]), which is what
// made the interstitial's button render unstyled and tiny, tripping up
// real click interactions in end-to-end testing. Mirrors
// app/[locale]/layout.tsx's own font/globals.css setup, minus
// NextIntlClientProvider — this route doesn't use next-intl at all, see
// components/auth/confirm-interstitial.tsx's own small inline dictionary.
const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["500", "600", "700"],
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700"],
});

const notoSansSinhala = Noto_Sans_Sinhala({
  subsets: ["sinhala", "latin"],
  variable: "--font-noto-sinhala",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["500", "600"],
});

export const viewport: Viewport = APP_VIEWPORT;

export const metadata: Metadata = {
  title: "Chèri",
  description: "Confirming your account.",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${manrope.variable} ${notoSansSinhala.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
