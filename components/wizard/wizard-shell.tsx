import { WizardProgress } from "@/components/ui/wizard-progress";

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
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(600px_400px_at_50%_10%,rgba(160,50,232,.2),transparent_70%)] p-0 lg:p-6">
      <div className="flex min-h-screen w-full flex-col rounded-none border-0 bg-surface p-6 sm:p-10 lg:min-h-0 lg:w-[700px] lg:rounded-card lg:border lg:border-white/9 lg:p-12">
        <WizardProgress step={step} />
        <h1 className="mt-7 font-display text-[32px] font-bold leading-tight tracking-tight text-text-1 sm:text-4xl">
          {title}
        </h1>
        {subtitle && <p className="mt-3 text-base leading-relaxed text-text-3">{subtitle}</p>}

        <div key={step} className="mt-8 flex-1 animate-fade-slide-up">
          {children}
        </div>

        <div className="mt-9 flex items-center justify-between gap-4">{footer}</div>
      </div>
    </div>
  );
}
