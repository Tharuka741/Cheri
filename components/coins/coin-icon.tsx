/** A small coin mark: a pink-gradient disc with a cherry-red rim. */
export function CoinIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cheri-coin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF5FAE" />
          <stop offset="1" stopColor="#9B36E8" />
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="9" fill="url(#cheri-coin)" />
      <circle cx="10" cy="10" r="6.2" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <path d="M11.9 7.6a3 3 0 1 0 0 4.8" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
