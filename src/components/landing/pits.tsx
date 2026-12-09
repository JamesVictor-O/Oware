"use client";

import { memo, useRef, useState } from "react";
import {
  motion,
  useInView,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import { AnimatedNumber, Reveal, ease } from "@/components/motion";
import { useMedia } from "@/hooks/use-media";
import { formatMoney } from "@/lib/currencies";
import { DEFAULT_SPLIT } from "@/lib/split";
import { FitHeight, SectionHead, wrap } from "./section";

/**
 * An Oware board. Twenty seeds (5% each) are sown into four pits, one at a
 * time and round the board like the game, until they match the split.
 * Changing the split re-sows them: seeds lift out of one pit and arc into
 * another. The board is one SVG so seeds can travel between pits.
 */

const PITS = [
  {
    name: "Spend",
    seed: "fill-lime",
    dot: "bg-lime",
    text: "Ready to cash out in naira, cedi or shilling whenever you need it.",
  },
  {
    name: "Dollars",
    seed: "fill-clay",
    dot: "bg-clay",
    text: "Held in digital dollars (USDC), safe from devaluation.",
  },
  {
    name: "US stocks",
    seed: "fill-stocks",
    dot: "bg-stocks",
    text: "An S&P 500 token, bought only while the price is fair.",
  },
  {
    name: "Gold",
    seed: "fill-gold",
    dot: "bg-gold",
    text: "Tokenized gold, bought at the market price.",
  },
];

const PRESETS = [
  {
    label: "Our start",
    note: "A steady mix: most of it ready to spend, the rest kept safe.",
    split: [
      DEFAULT_SPLIT.spend,
      DEFAULT_SPLIT.dollars,
      DEFAULT_SPLIT.stocks,
      DEFAULT_SPLIT.gold,
    ],
  },
  {
    label: "Save more",
    note: "More of every payment goes into dollars, stocks and gold.",
    split: [40, 25, 20, 15],
  },
  {
    label: "Spend more",
    note: "Most of it lands ready to cash out, with a little kept back.",
    split: [80, 10, 5, 5],
  },
];

const SEEDS = 20;
const PER_SEED = 100 / SEEDS;
const PAYMENT = 50_000;

/* Board geometry in SVG units: a row on wide screens, 2×2 on phones */
const PIT_R = 104;
const SEED_R = 12.5;
const ROW = {
  w: 1000,
  h: 250,
  pits: [0, 1, 2, 3].map((k) => ({ x: 125 + k * 250, y: 125 })),
  origin: { x: 500, y: -70 },
};
const GRID = {
  w: 520,
  h: 520,
  pits: [0, 1, 2, 3].map((k) => ({
    x: 130 + (k % 2) * 260,
    y: 130 + Math.floor(k / 2) * 260,
  })),
  origin: { x: 260, y: -70 },
};
type Board = typeof ROW;

/** Seeds per pit for a split, e.g. [60,15,15,10] → [12,3,3,2]. */
const counts = (split: number[]) => split.map((p) => Math.round(p / PER_SEED));

/**
 * Which pit and slot each seed sits in. Seeds keep their order across pits,
 * so changing the split moves as few of them as possible.
 */
function assign(split: number[]) {
  const c = counts(split);
  const out: { pit: number; slot: number }[] = [];
  c.forEach((n, pit) => {
    for (let slot = 0; slot < n; slot++) out.push({ pit, slot });
  });
  return out;
}

/** Sowing order: one seed per pit, round the board, skipping full pits. */
function sowingOrder(split: number[]) {
  const c = counts(split);
  const starts = c.map((_, k) => c.slice(0, k).reduce((a, b) => a + b, 0));
  const placed = c.map(() => 0);
  const order: number[] = new Array(SEEDS);
  let turn = 0;
  for (let step = 0; step < SEEDS;) {
    const pit = turn % c.length;
    if (placed[pit] < c[pit]) {
      order[starts[pit] + placed[pit]] = step++;
      placed[pit]++;
    }
    turn++;
  }
  return order;
}

/** Packs seeds in a pit along a sunflower spiral, so any count looks natural. */
function slotPoint(board: Board, pit: number, slot: number) {
  const c = board.pits[pit];
  const r = 22.5 * Math.sqrt(slot + 0.5);
  const a = slot * 2.39996 - Math.PI / 2;
  return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
}

export function Pits() {
  const [{ preset, prev }, setSplit] = useState<{
    preset: number;
    prev: number | null;
  }>({
    preset: 0,
    prev: null,
  });
  const [active, setActive] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const sown = useInView(boardRef, { once: true, amount: 0.45 });
  const lg = useMedia("(min-width: 1024px)", true);
  const board = lg ? ROW : GRID;

  // The board pins while the page scrolls past it; scroll steps through the splits
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start 64px", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const next = Math.min(PRESETS.length - 1, Math.floor(v * PRESETS.length));
    setSplit((s) => (s.preset === next ? s : { preset: next, prev: s.preset }));
  });

  /** Clicking a split scrolls to its part of the track, so scroll stays the one source of truth. */
  const jumpTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    // The stage pins 64px down, below the fixed header
    const top = track.getBoundingClientRect().top + window.scrollY - 64;
    const run = track.offsetHeight - window.innerHeight + 64;
    window.scrollTo({
      top: top + run * ((i + 0.5) / PRESETS.length),
      behavior: "smooth",
    });
  };

  const split = PRESETS[preset].split;
  const seats = assign(split);
  const before = prev === null ? null : assign(PRESETS[prev].split);
  const order = sowingOrder(split);

  return (
    <section id="pits" className="scroll-mt-4 pt-24 md:pt-32">
      <div className={wrap}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end lg:gap-10">
          <SectionHead
            dark
            eyebrow="oh-WAH-ray"
            title="Every payment is sown into four pits."
            sub="Oware is the seed-sowing game played across Africa: Oware in Ghana, Ayo in Nigeria, Bao in East Africa. Seeds go into pits; your pay goes into yours."
          />
          <Reveal delay={0.1} className="lg:justify-self-end">
            <p className="max-w-sm leading-relaxed text-clay/60">
              Start with ours or set your own. It just has to add up to 100%,
              and it applies to every payment after that.
            </p>
          </Reveal>
        </div>
      </div>

      {/* Scroll track: the stage stays pinned while you scroll through it */}
      <div ref={trackRef} className="relative h-[300svh]">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center overflow-hidden py-4 sm:py-6 [@media(max-height:700px)]:py-2">
          {/* Scale inside the page padding so edges line up with other sections */}
          <div className={`${wrap} flex min-h-0 flex-1 flex-col`}>
            <FitHeight>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div
                  role="radiogroup"
                  aria-label="Example splits"
                  className="relative inline-flex self-start rounded-full bg-clay/8 p-1 ring-1 ring-clay/10"
                >
                  {PRESETS.map((p, i) => {
                    const on = i === preset;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => jumpTo(i)}
                        className={`relative rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime sm:px-5 ${on ? "text-soil" : "text-clay/60 hover:text-clay"}`}
                      >
                        {on && (
                          <motion.span
                            layoutId="pits-preset"
                            className="absolute inset-0 rounded-full bg-lime"
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 32,
                            }}
                          />
                        )}
                        <span className="relative">{p.label}</span>
                      </button>
                    );
                  })}
                  {/* How far through the three splits you've scrolled */}
                  <motion.span
                    aria-hidden
                    className="absolute inset-x-5 -bottom-2.5 h-0.5 origin-left rounded-full bg-clay/30"
                    style={{ scaleX: scrollYProgress }}
                  />
                </div>

                <div className="min-h-10 text-sm leading-5 text-clay/65 lg:min-h-0 lg:text-right">
                  <motion.p
                    key={preset}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease }}
                    aria-live="polite"
                  >
                    <span className="text-clay/40 tabular-nums">
                      {preset + 1}/{PRESETS.length}
                    </span>{" "}
                    {PRESETS[preset].note}
                  </motion.p>
                </div>
              </div>

              <div
                ref={boardRef}
                className="relative mt-10 rounded-[2.5rem] bg-board px-[4%] pt-10 pb-5 [@media(max-height:700px)]:mt-7 [@media(max-height:700px)]:pt-7 shadow-[inset_0_1px_0_rgba(244,244,238,0.07),0_40px_80px_-40px_rgba(0,0,0,0.9)] sm:px-[3%] lg:mt-14 lg:rounded-[3rem] lg:px-[2.5%] lg:pt-14 lg:pb-9"
                onPointerLeave={() => setActive(null)}
              >
                {/* The payment the seeds come from */}
                <div className="absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full bg-clay py-2.5 pr-5 pl-3 text-sm font-medium whitespace-nowrap text-soil shadow-[0_16px_30px_-16px_rgba(0,0,0,0.8)]">
                  <span className="relative grid size-5 place-items-center">
                    <motion.span
                      className="absolute inset-0 rounded-full bg-lime"
                      animate={
                        sown ? { scale: [1, 1.9], opacity: [0.6, 0] } : {}
                      }
                      transition={{ duration: 1.4, repeat: 1, ease: "easeOut" }}
                    />
                    <span className="size-2.5 rounded-full bg-lime ring-2 ring-soil/80" />
                  </span>
                  {formatMoney(PAYMENT, "ngn")} payment lands
                </div>

                <svg
                  viewBox={`0 0 ${board.w} ${board.h}`}
                  className="mx-auto block h-auto w-full max-w-[min(100%,48svh)] overflow-visible lg:max-w-none"
                  aria-hidden
                >
                  <defs>
                    <radialGradient id="pit-depth" cx="50%" cy="42%" r="58%">
                      <stop offset="0.72" stopColor="#000" stopOpacity="0" />
                      <stop offset="1" stopColor="#000" stopOpacity="0.45" />
                    </radialGradient>
                  </defs>

                  {board.pits.map((c, k) => (
                    <g key={k} onPointerEnter={() => setActive(k)}>
                      <circle
                        cx={c.x}
                        cy={c.y + 3}
                        r={PIT_R}
                        className="fill-clay/5"
                      />
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={PIT_R}
                        className="fill-soil"
                      />
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={PIT_R}
                        fill="url(#pit-depth)"
                      />
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={PIT_R - 1}
                        fill="none"
                        className={`transition-[stroke-opacity] duration-300 ${active === k ? "stroke-lime" : "stroke-clay"}`}
                        strokeOpacity={active === k ? 0.5 : 0.05}
                        strokeWidth={2}
                      />
                    </g>
                  ))}

                  {seats.map((s, i) => {
                    const to = slotPoint(board, s.pit, s.slot);
                    const from = before
                      ? slotPoint(board, before[i].pit, before[i].slot)
                      : null;
                    return (
                      <Seed
                        key={i}
                        x={to.x}
                        y={to.y}
                        /* An arc only when the seed changes pit */
                        lift={
                          from && before && before[i].pit !== s.pit
                            ? Math.min(from.y, to.y) - 70
                            : null
                        }
                        origin={board.origin}
                        sown={sown}
                        first={prev === null}
                        delay={
                          prev === null ? 0.35 + order[i] * 0.07 : i * 0.025
                        }
                        fill={PITS[s.pit].seed}
                        dim={active !== null && active !== s.pit}
                      />
                    );
                  })}
                </svg>

                {/* Readouts: one under each pit on wide screens, 2×2 on phones */}
                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:gap-y-3 lg:mt-9 lg:grid-cols-4 lg:gap-0">
                  {PITS.map((p, k) => (
                    <div
                      key={p.name}
                      onPointerEnter={() => setActive(k)}
                      className={`px-2 text-center transition-opacity duration-300 lg:px-6 ${active !== null && active !== k ? "opacity-35" : ""}`}
                    >
                      <p className="flex items-center justify-center gap-2 text-sm font-medium text-clay/75">
                        <span className={`size-2 rounded-full ${p.dot}`} />
                        {p.name}
                      </p>
                      <p className="font-display mt-1.5 text-4xl leading-none font-medium tracking-[-0.04em] lg:mt-2 lg:text-6xl [@media(max-height:700px)]:text-3xl">
                        <AnimatedNumber
                          value={split[k]}
                          format={(n) => `${Math.round(n)}%`}
                        />
                      </p>
                      <p className="mt-1.5 text-sm text-clay/55 tabular-nums lg:mt-2">
                        <AnimatedNumber
                          value={(PAYMENT * split[k]) / 100}
                          format={(n) => formatMoney(Math.round(n), "ngn")}
                        />
                      </p>
                      <p className="mx-auto mt-3 hidden max-w-[15rem] text-sm leading-relaxed text-clay/55 lg:block">
                        {p.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </FitHeight>
          </div>
        </div>
      </div>
    </section>
  );
}

const Seed = memo(function Seed({
  x,
  y,
  lift,
  origin,
  sown,
  first,
  delay,
  fill,
  dim,
}: {
  x: number;
  y: number;
  lift: number | null;
  origin: { x: number; y: number };
  sown: boolean;
  first: boolean;
  delay: number;
  fill: string;
  dim: boolean;
}) {
  const target = !sown
    ? { x: origin.x, y: origin.y, opacity: 0, scale: 0.4 }
    : lift !== null
      ? { x, y: [null, lift, y], opacity: 1, scale: [null, 1.2, 1] }
      : { x, y, opacity: 1, scale: 1 };

  const transition =
    sown && !first && lift !== null
      ? { duration: 0.8, ease, delay }
      : {
          type: "spring" as const,
          stiffness: 260,
          damping: 30,
          delay: sown ? delay : 0,
        };

  return (
    <motion.g initial={false} animate={target} transition={transition}>
      <g
        className="transition-opacity duration-300"
        style={{ opacity: dim ? 0.3 : 1 }}
      >
        <circle r={SEED_R} cy={2.5} className="fill-black/40" />
        <circle
          r={SEED_R}
          className={`${fill} stroke-clay/15 transition-[fill] duration-500`}
          strokeWidth={1}
        />
        <circle r={4} cx={-4} cy={-4.4} className="fill-white/35" />
      </g>
    </motion.g>
  );
});
