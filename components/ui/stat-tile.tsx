export function StatTile({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-tile border border-white/8 bg-white/[0.03] p-6">
      <div className="font-display text-[42px] font-bold leading-none text-text-1">{value}</div>
      <div className="mt-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-text-5">
        {label}
      </div>
    </div>
  );
}
