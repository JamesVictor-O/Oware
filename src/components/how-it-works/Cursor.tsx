"use client";

import { motion, type MotionValue } from "motion/react";

export type Ripple = { id: number; x: number; y: number };

/** The demo cursor: a soil arrow with a clay outline. Its tip sits on (x, y). */
export function Cursor({
  x,
  y,
  scale,
  opacity,
  ripples,
  onRippleDone,
}: {
  x: MotionValue<number>;
  y: MotionValue<number>;
  scale: MotionValue<number>;
  opacity: MotionValue<number>;
  ripples: Ripple[];
  onRippleDone: (id: number) => void;
}) {
  return (
    <>
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 z-40 -mt-5 -ml-5 size-10 rounded-full bg-lime/55"
          style={{ x: r.x, y: r.y }}
          initial={{ scale: 0.2, opacity: 0.8 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={() => onRippleDone(r.id)}
        />
      ))}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-50"
        style={{ x, y, opacity }}
      >
        <motion.svg
          width="22"
          height="26"
          viewBox="0 0 22 26"
          className="-mt-[2px] -ml-[3px] origin-[3px_2px] drop-shadow-[0_4px_6px_rgba(16,22,15,0.35)]"
          style={{ scale }}
        >
          <path
            d="M3 2 L3 20.5 L8 16 L11.4 23.6 L14.6 22.2 L11.3 14.8 L17.8 14.8 Z"
            className="fill-soil stroke-clay"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </motion.svg>
      </motion.div>
    </>
  );
}
