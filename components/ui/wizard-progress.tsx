import { cn } from "@/lib/utils";

export function WizardProgress({ step, total = 4 }: { step: number; total?: number }) {
  const dots = Array.from({ length: total }, (_, i) => i + 1);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1.5">
        {dots.map((dot, i) => (
          <div key={dot} className="flex items-center gap-1.5">
            <div
              className={cn(
                "rounded-full transition-all",
                dot < step && "h-[9px] w-[9px] bg-cherry",
                dot === step && "h-3 w-3 bg-cherry shadow-[0_0_16px_#FF2E93]",
                dot > step && "h-[9px] w-[9px] bg-[#3B2C44]"
              )}
            />
            {i < dots.length - 1 && (
              <div
                className={cn("h-[2px] w-6 rounded-full", dot < step ? "bg-cherry" : "bg-white/12")}
              />
            )}
          </div>
        ))}
      </div>
      <div className="font-mono text-[13px] text-text-5">
        {step} / {total}
      </div>
    </div>
  );
}
