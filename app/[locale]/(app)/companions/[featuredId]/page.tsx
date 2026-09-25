"use client";

import { use, useEffect } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "@/lib/i18n/navigation";
import { ensureSession } from "@/lib/auth/session";
import * as companionsDb from "@/lib/db/companions";
import { getFeaturedCompanion } from "@/lib/featured-companions";
import type { AppLocale } from "@/lib/i18n/config";

// Thin resolver, not a profile page: turns "meet this FeaturedCompanion"
// into "open my UserCompanion instance of her" and redirects straight into
// the chat. Public — a signed-out visitor gets a real Supabase Anonymous
// Sign-in (ensureSession()) established right here, then the exact same
// getOrCreateFromFeatured() a permanent account uses — no guest/real
// branching left in this data path at all, since an anonymous session is a
// real auth.uid() RLS treats identically to a permanent one. They see her
// opening hook message immediately; the actual sign-up prompt happens
// later, when they try to send a reply (see the chat page's handleSend).
export default function FeaturedCompanionResolverPage({
  params,
}: {
  params: Promise<{ featuredId: string }>;
}) {
  const { featuredId } = use(params);
  const router = useRouter();
  const locale = useLocale() as AppLocale;

  useEffect(() => {
    let cancelled = false;
    // Resolved in whichever language is active right now — a companion's
    // own name/backstory are seeded once, at creation, from this (see
    // companionsDb.getOrCreateFromFeatured below), then live on as a plain
    // Companion field from then on, same as a wizard-created companion's
    // name never changes if the UI language is switched afterward.
    const featured = getFeaturedCompanion(featuredId, locale);
    if (!featured) {
      router.replace("/");
      return;
    }

    void (async () => {
      const session = await ensureSession();
      if (cancelled) return;
      if (!session) {
        console.error("Could not establish a session (anonymous sign-in failed) — cannot resolve Featured Companion.");
        return;
      }
      try {
        const companion = await companionsDb.getOrCreateFromFeatured(featured);
        if (!cancelled) router.replace(`/chats/${companion.id}`);
      } catch (error) {
        console.error("Failed to resolve Featured Companion:", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [featuredId, locale, router]);

  return <div className="min-h-screen bg-canvas" />;
}
