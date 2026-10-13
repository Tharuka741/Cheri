import type { Metadata, Viewport } from "next";
import { APP_VIEWPORT } from "@/lib/viewport";
import { notFound } from "next/navigation";
import { Outfit, Manrope, Noto_Sans_Sinhala, JetBrains_Mono } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { routing } from "@/lib/i18n/routing";
import { AgeGate } from "@/components/age-gate";
import { AGE_GATE_BOOT_SCRIPT } from "@/lib/age-gate";
import "../globals.css";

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
  title: "Chèri — Someone who gets you",
  description:
    "Chèri is an 18+ AI companionship platform for Sri Lanka. Create a companion who talks the way you do — in English, Sinhala, or both.",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${outfit.variable} ${manrope.variable} ${notoSansSinhala.variable} ${jetbrainsMono.variable}`}
      // The age-gate boot script adds data-age-ok before hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: AGE_GATE_BOOT_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
          <AgeGate />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
