"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Reveal } from "@/components/motion";

/** Horizontal rhythm shared by every landing section, matching the hero. */
export const wrap = "mx-auto w-full max-w-[96rem] px-5 md:px-14 lg:px-32";

export function SectionHead({
  eyebrow,
  title,
  sub,
  dark = false,
  className = "",
}: {
  eyebrow: string;
  title: ReactNode;
  sub?: ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <Reveal className={`max-w-3xl ${className}`}>
      <p
        className={`text-sm font-medium tracking-[0.12em] uppercase ${dark ? "text-muted-light" : "text-muted"}`}
      >
        {eyebrow}
      </p>
      <h2 className="font-display mt-4 text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[1] font-medium tracking-[-0.04em]">
        {title}
      </h2>
      {sub && (
        <p
          className={`mt-5 max-w-2xl text-lg leading-relaxed ${dark ? "text-clay/75" : "text-soil/65"}`}
        >
          {sub}
        </p>
      )}
    </Reveal>
  );
}

/**
 * For pinned (sticky) stages: if the content is taller than the space it's
 * pinned in (short laptops, phones held sideways), scale it down to fit
 * instead of clipping it. At normal sizes it does nothing.
 */
export function FitHeight({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      // offsetHeight ignores transforms, so this is the natural height
      const next = Math.min(1, o.clientHeight / Math.max(1, i.offsetHeight));
      setScale((s) => (Math.abs(s - next) > 0.005 ? next : s));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={outer}
      className={`flex min-h-0 w-full flex-1 items-center ${className}`}
    >
      <div
        ref={inner}
        className="w-full shrink-0"
        style={
          scale < 1
            ? {
                // Widen before shrinking so the result keeps the full width
                width: `${100 / scale}%`,
                transform: `scale(${scale})`,
                transformOrigin: "left center",
              }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  );
}
