import { WizardProgress } from "@/components/ui/wizard-progress";
import { PageGlow } from "@/components/ui/page-glow";

/**
 * Desktop (lg+): a centered card. Mobile/tablet: no card — the steps start
 * at the top of the page, and the Back/Continue bar sticks just above the
 * bottom tab bar so it's always reachable, even on the long personality list.
 */
export function WizardShell({
  step,
  title,
  subtitle,
  children,
  footer,
}: {
  step: number;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-full flex-col lg:items-center lg:justify-center lg:p-6">
      <PageGlow className="bg-[radial-gradient(600px_420px_at_50%_0%,rgba(160,50,232,.2),transparent_70%)]" />
      <div className="flex w-full flex-1 flex-col px-5 pt-6 sm:mx-auto sm:max-w-xl sm:pt-10 lg:max-w-none lg:flex-none lg:w-[700px] lg:rounded-card lg:border lg:border-white/9 lg:bg-surface lg:p-12">
        <WizardProgress step={step} />
        <h1 className="mt-6 font-display text-[28px] font-bold leading-tight tracking-tight text-text-1 sm:text-4xl lg:mt-7">
          {title}
        </h1>
        {subtitle && <p className="mt-2.5 text-[15px] leading-relaxed text-text-3 sm:text-base lg:mt-3">{subtitle}</p>}

        <div key={step} className="mt-6 flex-1 animate-fade-slide-up lg:mt-8">
          {children}
        </div>

        {/* Sticky offsets are measured inside AppShell's bottom padding (which
            already clears the tab bar), so a small negative offset tucks this
            bar just above the tab bar. */}
        <div className="sticky -bottom-4 mt-6 flex items-center justify-between gap-3 rounded-[22px] border border-white/8 bg-[rgba(22,14,27,0.9)] px-3 py-2.5 backdrop-blur-xl lg:static lg:mt-9 lg:gap-4 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          {footer}
        </div>
      </div>
    </div>
  );
}
