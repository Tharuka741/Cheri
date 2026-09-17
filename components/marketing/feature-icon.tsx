const PATHS: Record<"scratch" | "language" | "private", React.ReactNode> = {
  scratch: (
    <>
      <path d="M10.4 11.4a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4Z" />
      <path d="M3.6 20.4c0-3.6 3.1-5.7 6.8-5.7 1.3 0 2.5.3 3.5.8" />
      <path d="M18.6 13.6v5M16.1 16.1h5" />
    </>
  ),
  language: (
    <>
      <path d="M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Z" />
      <path d="M3.6 12h16.8" />
      <path d="M12 3.4c2.6 2.6 2.6 15 0 17.2-2.6-2.2-2.6-14.6 0-17.2Z" />
    </>
  ),
  private: (
    <>
      <path d="M12 3.4 19 6v5.1c0 4.2-3 7.4-7 9.5-4-2.1-7-5.3-7-9.5V6l7-2.6Z" />
      <path d="M9.2 12.1l2 2 3.6-3.8" />
    </>
  ),
};

export function FeatureIcon({ name }: { name: "scratch" | "language" | "private" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="#ffffff"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[25px] w-[25px]"
    >
      {PATHS[name]}
    </svg>
  );
}
