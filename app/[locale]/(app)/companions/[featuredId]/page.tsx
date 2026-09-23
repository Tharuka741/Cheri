"use client";

import { use, useEffect } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "@/lib/i18n/navigation";
import { getSession } from "@/lib/auth/session";
import * as companionsDb from "@/lib/db/companions";
import { getFeaturedCompanion } from "@/lib/featured-companions";
import type { AppLocale } from "@/lib/i18n/config";

// Thin resolver, not a profile page: turns "meet this FeaturedCompanion"
// into "open my UserCompanion instance of her" and redirects straight into
// the chat. Public — a signed-out visitor gets a guest-owned preview
// companion (companionsDb.getOrCreateGuestCompanion) instead of being
// bounced to login, so they see her opening hook message immediately; the
// actual sign-up prompt happens later, when they try to send a reply (see
// the chat page's handleSend). See PROGRESS.md for the full guest-preview
// design and lib/guest.ts for the GUEST_USER_ID sentinel this relies on.
export default function FeaturedCompanionResolverPage({
  params,
}: {
  params: Promise<{ featuredId: string }>;
}) {
  const { featuredId } = use(params);
  const router = useRouter();
  const locale = useLocale() as AppLocale;

  useEffect(() => {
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
    // Read the session directly rather than via useSession — this effect
    // must see the real value immediately, not the hook's SSR-safe-but-
    // momentarily-null first snapshot (see AppShell for the same concern).
    const session = getSession();
    const companion = session
      ? companionsDb.getOrCreateFromFeatured(session.id, featured)
      : companionsDb.getOrCreateGuestCompanion(featured);
    router.replace(`/chats/${companion.id}`);
  }, [featuredId, locale, router]);

  return <div className="min-h-screen bg-canvas" />;
}
