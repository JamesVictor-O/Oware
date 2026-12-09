"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  type AnimationPlaybackControls,
} from "motion/react";
import { Cursor, type Ripple } from "./Cursor";
import { makeRunner, StageContext, type SceneMode, type SceneProps, type StageApi } from "./runtime";
import { isAbort, type Clock } from "./useTimeline";
import { CashOutScene } from "./scenes/CashOutScene";
import { CheckoutScene } from "./scenes/CheckoutScene";
import { InvoiceScene } from "./scenes/InvoiceScene";
import { SownScene } from "./scenes/SownScene";

const SCENES: ComponentType<SceneProps>[] = [InvoiceScene, CheckoutScene, SownScene, CashOutScene];
export const FINALE = SCENES.length;

/* Track geometry, in unscaled px. The camera scales the whole track. */
const W = 340;
const H = 460;
const GAP_ROW = 150;
const GAP_GRID = 72;
const DIM = 0.85;

const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

const LOOK = {
  focus: { scale: 1, opacity: 1, filter: "blur(0px)" },
  past: { scale: DIM, opacity: 0.4, filter: "blur(4px)" },
  future: { scale: DIM, opacity: 0, filter: "blur(4px)" },
};

type Pt = { x: number; y: number };
type Layout = { pos: Pt[]; width: number; height: number; grid: boolean };

function layoutFor(grid: boolean): Layout {
  const pos = SCENES.map((_, i) =>
    grid
      ? { x: (i % 2) * (W + GAP_GRID), y: Math.floor(i / 2) * (H + GAP_GRID) }
      : { x: i * (W + GAP_ROW), y: 0 },
  );
  return grid
    ? { pos, width: 2 * W + GAP_GRID, height: 2 * H + GAP_GRID, grid }
    : { pos, width: SCENES.length * W + (SCENES.length - 1) * GAP_ROW, height: H, grid };
}

/**
 * Connector from card i to card i+1. Ends tuck under the card edges (cards sit
 * above the line), so it meets a dimmed card and a focused card alike.
 */
function segment(a: Pt, b: Pt): string {
  if (a.y === b.y) {
    const y = a.y + H / 2;
    return `M ${a.x + W * (1 - (1 - DIM) / 2) + 2} ${y} H ${b.x + (W * (1 - DIM)) / 2 - 2}`;
  }
  // Next row: drop from the bottom of one card to the top of the next
  const x1 = a.x + W / 2;
  const y1 = a.y + H;
  const x2 = b.x + W / 2;
  const y2 = b.y;
  const mid = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${mid + GAP_GRID}, ${x2} ${mid - GAP_GRID}, ${x2} ${y2}`;
}

export function Stage({
  step,
  run,
  clock,
  reduced,
  grid,
}: {
  step: number;
  run: number;
  clock: Clock;
  reduced: boolean;
  /** Finale as a 2×2 grid (narrow screens) instead of a row. */
  grid: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const finale = step === FINALE;
  const layout = useMemo(() => layoutFor(finale && grid), [finale, grid]);
  // A small band at the top, then centre the card below it
  const TOP = 20;
  const focusScale = size.w ? Math.min(1, (size.w - 40) / W, (size.h - TOP - 24) / H) : 1;
  const focusY = TOP + (size.h - TOP - 16) / 2;

  /* ---- Camera ---- */
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const ts = useMotionValue(1);
  const placed = useRef(false);

  const cam = useMemo(() => {
    if (!size.w) return null;
    if (finale) {
      const s = Math.min((size.w - 64) / layout.width, (size.h - TOP - 40) / layout.height);
      return { s, x: (size.w - layout.width * s) / 2, y: focusY - (layout.height * s) / 2 };
    }
    const p = layout.pos[step];
    return {
      s: focusScale,
      x: size.w / 2 - (p.x + W / 2) * focusScale,
      y: focusY - (p.y + H / 2) * focusScale,
    };
  }, [size.w, size.h, finale, layout, step, focusScale, focusY]);

  useEffect(() => {
    if (!cam || reduced) return;
    if (!placed.current) {
      placed.current = true;
      tx.jump(cam.x);
      ty.jump(cam.y);
      ts.jump(cam.s);
      return;
    }
    const moves = [animate(tx, cam.x, SPRING), animate(ty, cam.y, SPRING), animate(ts, cam.s, SPRING)];
    return () => moves.forEach((m) => m.stop());
  }, [cam, reduced, tx, ty, ts]);

  /* ---- Cursor ---- */
  const cx = useMotionValue(0);
  const cy = useMotionValue(0);
  const cs = useMotionValue(1);
  const co = useMotionValue(0);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const rippleId = useRef(0);
  const sizeRef = useRef(size);
  useEffect(() => {
    if (!sizeRef.current.w && size.w) {
      cx.jump(size.w * 0.78);
      cy.jump(size.h * 0.86);
    }
    sizeRef.current = size;
  }, [size, cx, cy]);

  useEffect(() => {
    const a = animate(co, finale || reduced ? 0 : 1, { duration: 0.3 });
    return () => a.stop();
  }, [co, finale, reduced]);

  /* ---- Seed + connector ---- */
  const segRefs = useRef<(SVGPathElement | null)[]>([]);
  const fullRef = useRef<SVGPathElement>(null);
  const sx = useMotionValue(0);
  const sy = useMotionValue(0);
  const ss = useMotionValue(1);
  const so = useMotionValue(0);
  const sz = useMotionValue(30);
  const travel = useRef<AnimationPlaybackControls | null>(null);

  const along = useCallback(
    async (path: SVGPathElement | null, duration: number) => {
      if (!path) return;
      travel.current?.stop();
      const len = path.getTotalLength();
      const put = (v: number) => {
        const p = path.getPointAtLength(v * len);
        sx.set(p.x);
        sy.set(p.y);
      };
      put(0);
      ss.jump(1);
      so.jump(1);
      const t = animate(0, 1, { duration, ease: [0.45, 0, 0.2, 1], onUpdate: put });
      travel.current = t;
      await clock.track(t).finished;
    },
    [clock, sx, sy, ss, so],
  );

  // A new step never inherits a seed mid-flight
  useEffect(() => {
    travel.current?.stop();
    so.jump(0);
  }, [run, so]);

  const api = useMemo<StageApi>(
    () => ({
      clock,
      async moveTo(el) {
        const stage = stageRef.current;
        if (!el || !stage) return;
        const s = stage.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        // The stage may sit inside a scaled wrapper (FitHeight): undo it
        const k = s.width / stage.offsetWidth || 1;
        const x = (r.left - s.left + r.width / 2) / k;
        const y = (r.top - s.top + r.height / 2) / k;
        const spring = { ...SPRING, restDelta: 0.5 };
        await Promise.all([clock.track(animate(cx, x, spring)).finished, clock.track(animate(cy, y, spring)).finished]);
      },
      async rest() {
        const { w, h } = sizeRef.current;
        const spring = { ...SPRING, restDelta: 0.5 };
        await Promise.all([
          clock.track(animate(cx, w - 56, spring)).finished,
          clock.track(animate(cy, h - 48, spring)).finished,
        ]);
      },
      async click() {
        rippleId.current += 1;
        const id = rippleId.current;
        setRipples((r) => [...r, { id, x: cx.get(), y: cy.get() }]);
        await clock.track(animate(cs, [1, 0.85, 0.85, 1], { duration: 0.3, times: [0, 0.2, 0.6, 1] })).finished;
      },
      async sow(from) {
        sz.jump(30);
        await along(segRefs.current[from] ?? null, 0.9);
        await clock.track(animate(ss, 0, { duration: 0.3, ease: EASE })).finished;
        so.jump(0);
      },
    }),
    [clock, cx, cy, cs, ss, so, sz, along],
  );

  // Finale: zoom out, then a seed runs the whole line under the cards
  useEffect(() => {
    if (!finale || reduced) return;
    const ac = new AbortController();
    const r = makeRunner(api, ac.signal);
    (async () => {
      await r.wait(900);
      sz.jump(0);
      // `along` registers its animation with the clock, so it pauses too
      await r.until((done) => void along(fullRef.current, 1.6).then(done));
      await r.play(animate(so, 0, { duration: 0.4 }));
    })().catch((e) => {
      if (!isAbort(e)) console.error(e);
    });
    return () => ac.abort();
  }, [finale, reduced, api, along, so, sz]);

  const segments = layout.pos.slice(0, -1).map((p, i) => segment(p, layout.pos[i + 1]));
  const full = segments.map((d, i) => (i === 0 ? d : d.replace(/^M/, "L"))).join(" ");
  const maskId = useId();

  const dots =
    "radial-gradient(rgba(244,244,238,0.09) 1px, transparent 1.2px)";

  return (
    <StageContext.Provider value={api}>
      <div
        ref={stageRef}
        className="relative h-[clamp(300px,calc(100svh-18rem),480px)] overflow-hidden rounded-[2rem] bg-soil lg:h-[clamp(420px,calc(100svh-7rem),560px)]"
        style={{ backgroundImage: dots, backgroundSize: "22px 22px" }}
      >
        {size.w > 0 &&
          (reduced ? (
            <ReducedStage step={Math.min(step, SCENES.length - 1)} scale={focusScale} top={focusY} />
          ) : (
            <motion.div
              className="absolute top-0 left-0"
              style={{
                x: tx,
                y: ty,
                scale: ts,
                transformOrigin: "0 0",
                width: layout.width,
                height: layout.height,
              }}
            >
              <svg
                className="pointer-events-none absolute top-0 left-0 overflow-visible"
                width={layout.width}
                height={layout.height}
                fill="none"
                aria-hidden
              >
                <defs>
                  {segments.map((d, i) => (
                    <mask
                      key={`${layout.grid}-${i}`}
                      id={`${maskId}-${i}`}
                      maskUnits="userSpaceOnUse"
                      x={-100}
                      y={-100}
                      width={layout.width + 200}
                      height={layout.height + 200}
                    >
                      <motion.path
                        d={d}
                        stroke="white"
                        strokeWidth={10}
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: finale || step > i ? 1 : 0 }}
                        transition={{
                          duration: finale || step > i ? 0.8 : 0.3,
                          ease: EASE,
                          delay: layout.grid ? 0.5 + i * 0.25 : 0.15,
                        }}
                      />
                    </mask>
                  ))}
                </defs>
                {segments.map((d, i) => (
                  <path
                    key={`${layout.grid}-${i}`}
                    ref={(el) => {
                      segRefs.current[i] = el;
                    }}
                    d={d}
                    mask={`url(#${maskId}-${i})`}
                    className="stroke-clay/45"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeDasharray="0 9"
                  />
                ))}
                <path ref={fullRef} d={full} stroke="none" />
              </svg>

              <motion.span
                aria-hidden
                className="pointer-events-none absolute top-0 left-0 -mt-[11px] -ml-[11px] size-[22px] rounded-full bg-lime shadow-[0_0_0_7px_rgba(200,241,53,0.18)]"
                style={{ x: sx, y: sy, scale: ss, opacity: so, zIndex: sz }}
              />

              {SCENES.map((Scene, i) => {
                const mode: SceneMode =
                  finale || i < step ? "done" : i === step ? "play" : "idle";
                const look = finale || i === step ? LOOK.focus : i < step ? LOOK.past : LOOK.future;
                return (
                  <motion.div
                    key={i}
                    className="absolute top-0 left-0 z-10"
                    style={{ width: W, height: H }}
                    initial={false}
                    animate={{ x: layout.pos[i].x, y: layout.pos[i].y, ...look }}
                    transition={SPRING}
                    aria-hidden={i !== step}
                  >
                    <Card>
                      <Scene key={mode === "play" ? `play-${run}` : mode} mode={mode} />
                    </Card>
                  </motion.div>
                );
              })}
            </motion.div>
          ))}

        <Cursor
          x={cx}
          y={cy}
          scale={cs}
          opacity={co}
          ripples={ripples}
          onRippleDone={(id) => setRipples((r) => r.filter((x) => x.id !== id))}
        />
      </div>
    </StageContext.Provider>
  );
}

/** Reduced motion: one finished card at a time, cross-fading on change. */
function ReducedStage({ step, scale, top }: { step: number; scale: number; top: number }) {
  const Scene = SCENES[step];
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={step}
        className="absolute left-1/2"
        style={{ top, width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2, scale }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      >
        <Card>
          <Scene mode="done" />
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}

/** White card with a second one peeking 8px above it, like a stack of tabs. */
function Card({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-full w-full">
      <div aria-hidden className="absolute inset-x-5 -top-2 h-full rounded-3xl bg-white/45" />
      <div className="relative h-full overflow-hidden rounded-3xl bg-white p-6 text-soil shadow-[0_30px_60px_-28px_rgba(0,0,0,0.65)]">
        {children}
      </div>
    </div>
  );
}
