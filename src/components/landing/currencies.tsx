"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { AnimatedNumber, Reveal, ease } from "@/components/motion";
import { useMedia } from "@/hooks/use-media";
import { formatMoney } from "@/lib/currencies";
import { SAMPLE_FX, SAMPLE_PITS, SAMPLE_USD_NGN } from "@/lib/sample-data";
import { PITS } from "@/lib/split";
import { SectionHead, wrap } from "./section";

/**
 * Many currencies in, one currency out. Clients' payments travel as seeds
 * from their own currencies into a single pit that shows the receiver's home
 * currency. The readout beside it converts everything they own; switching
 * currency changes the figure, never the holdings (the bar stays put).
 */

const HOMES = [
  { code: "ngn", symbol: "₦", name: "Naira" },
  { code: "ghs", symbol: "₵", name: "Cedi" },
  { code: "kes", symbol: "KSh", name: "Shilling" },
] as const;
type Home = (typeof HOMES)[number];

const NEXT = ["Rand", "CFA franc"];

const PAYERS = [
  { symbol: "£", code: "GBP" },
  { symbol: "$", code: "USD" },
  { symbol: "€", code: "EUR" },
  { symbol: "RM", code: "MYR" },
  { symbol: "AED", code: "AED" },
  { symbol: "C$", code: "CAD" },
];

const PIT_COLOURS: Record<string, string> = {
  spend: "bg-lime",
  dollars: "bg-clay",
  stocks: "bg-stocks",
  gold: "bg-gold",
};

const TOTAL_NGN = Object.values(SAMPLE_PITS).reduce((a, p) => a + p.ngn, 0);
const CYCLE_MS = 3600;

/* Flow geometry: payers on the left on wide screens, along the top on phones */
type Geo = {
  id: string;
  w: number;
  h: number;
  r: number;
  pit: { x: number; y: number; r: number };
  nodes: { x: number; y: number; lx: number; ly: number }[];
  path: (i: number) => string;
};

const WIDE: Geo = {
  id: "wide",
  w: 520,
  h: 440,
  r: 24,
  pit: { x: 420, y: 220, r: 74 },
  nodes: PAYERS.map((_, i) => ({
    x: 100,
    y: 50 + i * 68,
    lx: 42,
    ly: 50 + i * 68,
  })),
  path: (i) => {
    const y = 50 + i * 68;
    return `M124 ${y} C 250 ${y}, 270 220, 346 220`;
  },
};

const TALL: Geo = {
  id: "tall",
  w: 360,
  h: 390,
  r: 22,
  pit: { x: 180, y: 300, r: 66 },
  nodes: PAYERS.map((_, i) => ({
    x: 30 + i * 60,
    y: 40,
    lx: 30 + i * 60,
    ly: 84,
  })),
  path: (i) => {
    const x = 30 + i * 60;
    return `M${x} 100 C ${x} 190, 180 170, 180 234`;
  },
};

export function Currencies() {
  const [home, setHome] = useState<Home>(HOMES[0]);
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useMedia("(prefers-reduced-motion: reduce)", false);
  const wide = useMedia("(min-width: 1280px)", true);

  // Tour the three currencies until the visitor picks one themselves
  useEffect(() => {
    if (!inView || touched || reduce) return;
    const id = setInterval(() => {
      setHome((h) => HOMES[(HOMES.indexOf(h) + 1) % HOMES.length]);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, [inView, touched, reduce]);

  const pick = (h: Home) => {
    setTouched(true);
    setHome(h);
  };

  return (
    <section
      id="currencies"
      className="scroll-mt-4 border-t border-line py-24 md:py-32 xl:flex xl:min-h-svh xl:flex-col xl:justify-center xl:pt-[4.5rem] xl:pb-6"
    >
      <div className={wrap}>
        <div className="xl:flex xl:items-end xl:justify-between xl:gap-16">
          <SectionHead
            dark
            className="xl:[&>h2]:text-[clamp(2.5rem,7.5svh,4.25rem)] xl:[&>p:last-child]:hidden"
            eyebrow="Your money, your currency"
            title={
              <>
                Every amount in naira first.{" "}
                <span className="text-clay/45">Or cedi, or shilling.</span>
              </>
            }
            sub="Oware shows what your money is worth where you live, with one tap to switch. Your clients can pay from anywhere in the world."
          />
          {/* Wide screens: the sub sits beside the title to keep the section to one screen */}
          <Reveal
            delay={0.1}
            className="hidden max-w-sm shrink-0 pb-2 text-lg leading-relaxed text-clay/75 xl:block"
          >
            Oware shows what your money is worth where you live, with one tap to
            switch. Your clients can pay from anywhere in the world.
          </Reveal>
        </div>

        <Reveal className="mt-14 xl:mt-7">
          <div
            ref={ref}
            className="grid overflow-hidden rounded-card border border-clay/10 bg-board xl:grid-cols-[1.1fr_1fr]"
          >
            <Flow geo={wide ? WIDE : TALL} home={home} animate={!reduce} />
            <Readout home={home} onPick={pick} />
          </div>
          <CoingeckoAttribution
            tone="light"
            className="mt-4 block text-right"
          />
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Left: many currencies sown into one pit ---------- */

function Flow({
  geo,
  home,
  animate,
}: {
  geo: Geo;
  home: Home;
  animate: boolean;
}) {
  const { pit } = geo;
  return (
    <div className="relative flex flex-col px-5 pt-6 pb-4 sm:px-8 xl:py-8">
      <div className="flex items-center justify-between text-xs font-medium tracking-[0.12em] text-clay/50 uppercase">
        <span>Your clients pay in theirs</span>
        <span className="hidden xl:inline">You see yours</span>
      </div>

      <svg
        viewBox={`0 0 ${geo.w} ${geo.h}`}
        className="mx-auto my-auto block w-full max-w-[34rem] pt-4 xl:max-h-[calc(100svh-27rem)]"
        role="img"
        aria-label={`Payments in pounds, dollars, euros, ringgit, dirhams and Canadian dollars all arrive as ${home.name.toLowerCase()}.`}
      >
        {PAYERS.map((_, i) => (
          <path
            key={i}
            id={`cur-flow-${geo.id}-${i}`}
            d={geo.path(i)}
            fill="none"
            className="stroke-clay/20"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray="0 9"
          />
        ))}

        {/* Seeds travelling into the pit */}
        {animate &&
          PAYERS.map((_, i) =>
            [0, 1.7].map((offset) => (
              <circle
                key={`${i}-${offset}`}
                r={5}
                className="fill-lime"
                opacity={0}
              >
                <animateMotion
                  dur="3.4s"
                  begin={`${(i * 0.43 + offset).toFixed(2)}s`}
                  repeatCount="indefinite"
                  calcMode="spline"
                  keyTimes="0;1"
                  keyPoints="0;1"
                  keySplines="0.5 0 0.3 1"
                >
                  <mpath href={`#cur-flow-${geo.id}-${i}`} />
                </animateMotion>
                <animate
                  attributeName="opacity"
                  dur="3.4s"
                  begin={`${(i * 0.43 + offset).toFixed(2)}s`}
                  repeatCount="indefinite"
                  values="0;1;1;0"
                  keyTimes="0;0.12;0.85;1"
                />
              </circle>
            )),
          )}

        {/* Payer currencies */}
        {PAYERS.map((p, i) => {
          const n = geo.nodes[i];
          return (
            <g key={p.code}>
              <circle
                cx={n.x}
                cy={n.y}
                r={geo.r}
                className="fill-soil stroke-clay/15"
                strokeWidth={1.5}
              />
              <text
                x={n.x}
                y={n.y}
                dy="0.35em"
                textAnchor="middle"
                className="font-display fill-clay font-medium"
                fontSize={
                  p.symbol.length > 2 ? 12 : p.symbol.length > 1 ? 14 : 18
                }
              >
                {p.symbol}
              </text>
              <text
                x={n.lx}
                y={n.ly}
                dy="0.35em"
                textAnchor="middle"
                className="fill-clay/45"
                fontSize={11}
                letterSpacing="0.08em"
              >
                {p.code}
              </text>
            </g>
          );
        })}

        {/* The pit: one currency out */}
        <circle cx={pit.x} cy={pit.y} r={pit.r + 10} className="fill-soil/40" />
        <AnimatePresence initial={false}>
          {animate && (
            <motion.circle
              key={home.code}
              cx={pit.x}
              cy={pit.y}
              fill="none"
              className="stroke-lime"
              strokeWidth={2}
              initial={{ r: pit.r, opacity: 0.7 }}
              animate={{ r: pit.r + 34, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, ease }}
            />
          )}
        </AnimatePresence>
        <circle
          cx={pit.x}
          cy={pit.y}
          r={pit.r}
          className="fill-soil stroke-lime/35"
          strokeWidth={1.5}
        />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.g
            key={home.code}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.4, ease }}
          >
            <text
              x={pit.x}
              y={pit.y - 6}
              dy="0.35em"
              textAnchor="middle"
              className="font-display fill-clay font-medium"
              fontSize={home.symbol.length > 1 ? 30 : 46}
              letterSpacing="-0.03em"
            >
              {home.symbol}
            </text>
            <text
              x={pit.x}
              y={pit.y + 30}
              textAnchor="middle"
              className="fill-lime"
              fontSize={11}
              letterSpacing="0.12em"
            >
              {home.name.toUpperCase()}
            </text>
          </motion.g>
        </AnimatePresence>
      </svg>
    </div>
  );
}

/* ---------- Right: everything you own, in your currency ---------- */

function Readout({ home, onPick }: { home: Home; onPick: (h: Home) => void }) {
  const fx = SAMPLE_FX[home.code];
  const fmt = (n: number) => formatMoney(n, home.code);
  const lower = home.name.toLowerCase();

  return (
    <div className="m-3 mt-0 flex flex-col rounded-pit bg-soil/55 p-5 sm:p-8 xl:mt-3 xl:px-10 xl:py-8">
      <p className="text-sm text-clay/60">Show my money in</p>
      <div
        role="radiogroup"
        aria-label="Home currency"
        className="mt-3 grid w-full max-w-sm grid-cols-3 rounded-full bg-clay/5 p-1 ring-1 ring-clay/10"
      >
        {HOMES.map((h) => {
          const on = h.code === home.code;
          return (
            <button
              key={h.code}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(h)}
              className={`relative rounded-full px-2 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                on ? "text-soil" : "text-clay/75 hover:text-clay"
              }`}
            >
              {on && (
                <motion.span
                  layoutId="currencies-home"
                  className="absolute inset-0 rounded-full bg-lime"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">
                <span className="hidden sm:inline">{h.symbol} </span>
                {h.name}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-xs text-clay/45">
        Next: {NEXT.join(" and ")}, once local cash out is ready there.
      </p>

      <div className="mt-8 border-t border-clay/10 pt-8 xl:mt-6 xl:pt-6">
        <p className="text-sm text-clay/60">
          Everything you own, in{" "}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={lower}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease }}
              className="inline-block text-clay"
            >
              {lower}
            </motion.span>
          </AnimatePresence>
        </p>
        <p className="font-display mt-2 text-[clamp(2.5rem,6vw,4rem)] xl:text-[clamp(2.5rem,6.5svh,4rem)] leading-none font-medium tracking-[-0.04em] tabular-nums">
          <AnimatedNumber
            value={TOTAL_NGN * fx.rate}
            format={fmt}
            swapKey={home.code}
          />
        </p>

        {/* The holdings don't move when the currency does */}
        <div className="mt-6 flex h-2.5 gap-1">
          {PITS.map((p) => (
            <span
              key={p.id}
              className={`${PIT_COLOURS[p.id]} rounded-full`}
              style={{ flexGrow: SAMPLE_PITS[p.id].ngn }}
            />
          ))}
        </div>

        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3.5 sm:gap-x-6">
          {PITS.map((p) => (
            <li key={p.id} className="min-w-0">
              <p className="flex items-center gap-2 text-xs text-clay/55">
                <span className={`size-2 rounded-full ${PIT_COLOURS[p.id]}`} />
                {p.name}
              </p>
              <p className="mt-0.5 text-sm font-medium tabular-nums sm:text-base">
                <AnimatedNumber
                  value={SAMPLE_PITS[p.id].ngn * fx.rate}
                  format={fmt}
                  swapKey={home.code}
                />
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-8 xl:pt-6">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-clay/50 tabular-nums">
          <span>
            1 USD ={" "}
            {formatMoney(SAMPLE_USD_NGN * fx.rate, home.code, {
              decimals: home.code === "ngn" ? 0 : 2,
            })}
          </span>
          <span>
            {home.name} this month {fx.move}
          </span>
        </p>
        <p className="mt-2 text-sm leading-snug text-clay/70">
          Your savings stay in dollars, stocks and gold. Oware only changes how
          they’re shown.
        </p>
      </div>
    </div>
  );
}
