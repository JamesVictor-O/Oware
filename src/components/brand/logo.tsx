/** The Oware mark: a board with six pits, two of them sown. */
export function LogoMark({
  size = 36,
  board = "#1F3A2B",
  className,
}: {
  size?: number;
  board?: string;
  className?: string;
}) {
  const pits: [number, number, "full" | "half" | "empty"][] = [
    [18, 25, "empty"],
    [32, 25, "empty"],
    [46, 25, "full"],
    [18, 39, "empty"],
    [32, 39, "half"],
    [46, 39, "empty"],
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className}>
      <rect x="3" y="14" width="58" height="36" rx="18" fill={board} />
      {pits.map(([cx, cy, state]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="5.5"
          fill={state === "empty" ? "#FFFFFF" : "var(--color-lime)"}
          opacity={state === "empty" ? 0.18 : state === "half" ? 0.6 : 1}
        />
      ))}
    </svg>
  );
}

export function Logo({ dark = false, size = 36 }: { dark?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      <span
        className={`font-display text-[1.75rem] font-extrabold leading-none ${dark ? "text-clay" : "text-soil"}`}
      >
        oware
      </span>
    </span>
  );
}
