import type { Personality } from "@/lib/personalities";

const PATHS: Record<Personality["icon"], React.ReactNode> = {
  heart: (
    <path d="M12 20.4s-7.4-4.7-7.4-10.1A4.6 4.6 0 0 1 12 7.1a4.6 4.6 0 0 1 7.4 3.2c0 5.4-7.4 10.1-7.4 10.1Z" />
  ),
  wave: (
    <>
      <path d="M20 4c0 9.4-6.2 15.4-14.6 15.4C5.4 10 11.6 4 20 4Z" />
      <path d="M5.6 19.4C8.3 14.1 11.9 11 16 8.9" />
    </>
  ),
  bolt: <path d="M13.6 2.6 5.2 14h5.5l-1 7.4L18.8 10h-5.5l.3-7.4Z" />,
  flame: (
    <path d="M12 3.2c4.2 4 6.2 6.6 6.2 10a6.2 6.2 0 0 1-12.4 0c0-2.2 1-3.9 2.7-5.4.4 2 1.4 2.8 2.4 2.8 1.1 0 1.9-1.3 1.1-7.4Z" />
  ),
  moon: <path d="M20.2 14.5A8.3 8.3 0 1 1 10.6 3.3a7.2 7.2 0 0 0 9.6 11.2Z" />,
  sparkle: (
    <>
      <path d="M12 3.1l1.9 5.5 5.5 1.9-5.5 1.9L12 17.9l-1.9-5.5-5.5-1.9 5.5-1.9L12 3.1Z" />
      <path d="M18.4 16.3l.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6.6-1.8Z" />
    </>
  ),
};

export function PersonalityIcon({ icon, className }: { icon: Personality["icon"]; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="#ffffff"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {PATHS[icon]}
    </svg>
  );
}
