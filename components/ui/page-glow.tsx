import { cn } from "@/lib/utils";

/**
 * A page's background glow (pass the gradient via className). The headers
 * have no background of their own, so a glow that simply started at the top
 * of the page content would stop in a hard line at the header's bottom edge.
 *
 * - `bleed` (default): the layer extends up behind the header by
 *   `--app-header-h` (set on AppShell's scroll area), so the glow flows
 *   through the see-through header. For full-width pages.
 * - `bleed={false}`: the glow instead fades in from transparent at its top
 *   edge on desktop — for panes that don't span the header's full width
 *   (the open chat), where bleeding up would leave a vertical cut.
 *
 * The parent needs `relative isolate`; the layer sits at -z-10 inside that
 * stacking context, i.e. above the parent's background but below its content.
 */
export function PageGlow({ className, bleed = true }: { className?: string; bleed?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 -z-10",
        bleed
          ? "top-[calc(-1*var(--app-header-h,0px))]"
          : "top-0 lg:[mask-image:linear-gradient(to_bottom,transparent,black_160px)]",
        className
      )}
    />
  );
}
