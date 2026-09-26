import { LegalHeader } from "@/components/legal/legal-header";

/**
 * Shared frame for the policy pages (terms, privacy, refund, safety,
 * support): each is its own route, but they render as one page with tab
 * links between them. Sits inside the (app) group so it gets the normal
 * TopNav/BottomTabBar — deliberately no footer.
 */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-12 sm:px-8 sm:pt-16">
      <LegalHeader />
      <article
        className={[
          "mt-8 rounded-card border border-white/14 bg-surface-deep px-5 py-8 text-[15px] leading-relaxed text-text-3 sm:mt-10 sm:rounded-[40px] sm:px-14 sm:py-14 sm:text-base",
          "[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-text-1 first:[&_h2]:mt-0",
          "[&_p]:mb-5 [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6",
          "[&_a]:font-semibold [&_a]:text-wordmark [&_strong]:text-text-1",
        ].join(" ")}
      >
        {children}
      </article>
    </div>
  );
}
