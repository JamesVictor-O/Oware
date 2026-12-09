"use client";

import { motion } from "motion/react";

/**
 * Progress as the logo's three seeds. Each seed fills when its step is done:
 * 1 after sign-in, 2 after the link, 3 (lime) after the split.
 */
const SEEDS = [
  { cx: 10, cy: 40, r: 4, fill: "var(--color-clay)", opacity: 0.45 },
  { cx: 24, cy: 37, r: 7, fill: "var(--color-clay)", opacity: 0.75 },
  { cx: 46, cy: 32, r: 12, fill: "var(--color-lime)", opacity: 1 },
];

export function SeedProgress({ filled, size = 56 }: { filled: number; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={`Step ${Math.min(filled + 1, 3)} of 3`}
    >
      {SEEDS.map((s, i) => (
        <g key={i}>
          <circle
            cx={s.cx}
            cy={s.cy}
            r={s.r - 0.75}
            fill="none"
            stroke="var(--color-clay)"
            strokeOpacity={0.25}
            strokeWidth={1.5}
          />
          <motion.circle
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill={s.fill}
            initial={false}
            animate={{ scale: i < filled ? 1 : 0, opacity: i < filled ? s.opacity : 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            style={{ transformOrigin: `${s.cx}px ${s.cy}px`, transformBox: "view-box" }}
          />
        </g>
      ))}
    </svg>
  );
}

/** The finale: all three seeds grow in one after another. */
export function SeedsGrow({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {SEEDS.map((s, i) => (
        <motion.circle
          key={i}
          cx={s.cx}
          cy={s.cy}
          r={s.r}
          fill={s.fill}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: s.opacity }}
          transition={{ delay: 0.15 + i * 0.18, type: "spring", stiffness: 260, damping: 18 }}
          style={{ transformOrigin: `${s.cx}px ${s.cy + s.r}px`, transformBox: "view-box" }}
        />
      ))}
    </svg>
  );
}
