/**
 * The policy pages are English-only by design (US-based) — they don't
 * follow the language toggle. Their titles and dates live here; the body
 * text of terms/privacy/refund/safety is in content/legal/*.md.
 *
 * The policy pages — each has its own URL but they render as one shared
 * page (see app/[locale]/(app)/(legal)/layout.tsx). Order here is the tab
 * order. `lastUpdated` is an ISO date.
 */
export const LEGAL_PAGES = [
  { href: "/terms", key: "terms", title: "Terms & Conditions", tab: "Terms", lastUpdated: "2026-09-29" },
  { href: "/privacy", key: "privacy", title: "Privacy Policy", tab: "Privacy Policy", lastUpdated: "2026-09-29" },
  { href: "/refund-policy", key: "refund", title: "Refund Policy", tab: "Refund Policy", lastUpdated: "2026-09-29" },
  { href: "/safety-guidelines", key: "safety", title: "Safety Guidelines", tab: "Safety Guidelines", lastUpdated: "2026-09-29" },
  { href: "/support", key: "support", title: "Support", tab: "Support", lastUpdated: "2026-09-29" },
] as const;

export type LegalPageKey = (typeof LEGAL_PAGES)[number]["key"];

export function isLegalPath(pathname: string): boolean {
  return LEGAL_PAGES.some((p) => pathname === p.href);
}
