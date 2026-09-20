export type NavIconName = "explore" | "create" | "chats";

export function NavIcon({
  name,
  className,
  stroke = "#8E8096",
}: {
  name: NavIconName;
  className?: string;
  stroke?: string;
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none" as const,
    stroke,
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
  };

  if (name === "chats") {
    return (
      <svg {...common}>
        <path d="M20.5 12.1c0 4-3.8 7.3-8.5 7.3-.9 0-1.8-.1-2.6-.3L5 20.8l1.2-3.2a7 7 0 0 1-2.7-5.5c0-4 3.8-7.3 8.5-7.3s8.5 3.3 8.5 7.3Z" />
      </svg>
    );
  }

  if (name === "explore") {
    return (
      <svg {...common}>
        <path d="M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Z" />
        <path d="M15.4 8.6l-2 4.8-4.8 2 2-4.8 4.8-2Z" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
