"use client";

/**
 * Oware motion primitives. Use these instead of ad-hoc animations so the whole
 * app moves the same way: short, springy, never bouncy on money screens.
 */
import { useEffect, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  type HTMLMotionProps,
} from "motion/react";

export const ease = [0.22, 1, 0.36, 1] as const;

/** Fades and lifts content in. Stagger siblings with `delay`. */
export function Rise({
  delay = 0,
  ...props
}: HTMLMotionProps<"div"> & { delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease, delay }}
      {...props}
    />
  );
}

/** Parent that staggers its <RiseItem> children. */
export function Stagger({
  gap = 0.06,
  ...props
}: HTMLMotionProps<"div"> & { gap?: number }) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
      {...props}
    />
  );
}

export function RiseItem(props: HTMLMotionProps<"div">) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14 },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, ease } },
      }}
      {...props}
    />
  );
}

/**
 * Counts smoothly to a new value, e.g. when a payment lands.
 * Change `swapKey` (e.g. the currency code) to swap the figure with a soft fade instead of counting.
 */
export function AnimatedNumber({
  value,
  format,
  duration = 0.6,
  className,
  swapKey,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  className?: string;
  swapKey?: string;
}) {
  const mv = useMotionValue(value);
  const [shown, setShown] = useState(value);
  const [lastKey, setLastKey] = useState(swapKey);

  // A new swapKey means a new unit: jump straight to the value, no counting
  if (swapKey !== lastKey) {
    setLastKey(swapKey);
    setShown(value);
    mv.jump(value);
  }

  useEffect(() => {
    if (mv.get() === value) return;
    const controls = animate(mv, value, { duration, ease, onUpdate: setShown });
    return () => controls.stop();
  }, [mv, value, duration]);

  return (
    <motion.span
      key={swapKey}
      initial={
        swapKey === undefined
          ? false
          : { opacity: 0, y: 10, filter: "blur(4px)" }
      }
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.35, ease }}
      className={className}
      style={{ display: "inline-block" }}
    >
      {format(shown)}
    </motion.span>
  );
}

/** Gentle press feedback for buttons and cards. */
export const press = {
  whileHover: { y: -2 },
  whileTap: { scale: 0.97 },
  transition: { type: "spring", stiffness: 400, damping: 28 },
} as const;

/** Like <Rise>, but plays when scrolled into view (once). */
export function Reveal({
  delay = 0,
  ...props
}: HTMLMotionProps<"div"> & { delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease, delay }}
      {...props}
    />
  );
}

/** Like <Stagger>, but starts when scrolled into view. Use <RiseItem> children. */
export function RevealGroup({
  gap = 0.08,
  ...props
}: HTMLMotionProps<"div"> & { gap?: number }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
      {...props}
    />
  );
}
