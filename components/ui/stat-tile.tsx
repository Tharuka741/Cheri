export function StatTile({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="min-w-0 rounded-tile border border-white/8 bg-white/[0.03] p-4 sm:p-6">
      <div className="truncate font-display text-[32px] font-bold leading-none text-text-1 sm:text-[42px]">{value}</div>
      <div className="mt-3 break-words font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-text-5 sm:text-[11px] sm:tracking-[0.18em]">
        {label}
      </div>
    </div>
  );
}
