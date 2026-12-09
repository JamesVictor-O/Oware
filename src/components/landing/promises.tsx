"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from "motion/react";
import { RevealGroup, RiseItem, ease } from "@/components/motion";
import { useMedia } from "@/hooks/use-media";
import { formatMoney } from "@/lib/currencies";
import { DEFAULT_SPLIT, PITS } from "@/lib/split";
import { SectionHead, wrap } from "./section";

/**
 * Four promises, each shown keeping itself rather than described with an
 * icon: the amount holds while the token price shakes, stocks wait for the
 * market, refusals arrive with a reason, and every payment splits the same way.
 * Demos run only while their tile is on screen; reduced motion shows a still.
 */

export function Promises() {
  return (
    <section
      id="promises"
      className="scroll-mt-4 bg-clay py-24 text-soil md:py-32"
    >
      <div className={wrap}>
        <SectionHead
          eyebrow="Built to protect what you earn"
          title="Calm, fair and in plain words."
          sub="Prices and safety checks come from CoinGecko data, and every payment settles on Solana."
        />

        <RevealGroup className="mt-14 grid gap-4 lg:grid-cols-12" gap={0.08}>
          <Tile
            span="lg:col-span-7"
            n="01"
            title="Exactly what you asked for"
            body="Your client's token is converted inside the same payment, so ₦50,000 means ₦50,000. Price moves are their side, not yours."
            demo={(on) => <Exact on={on} />}
          />
          <Tile
            span="lg:col-span-5"
            n="02"
            title="Fair prices only"
            body="US stocks are bought only while the US market is open and the price matches the real share. Otherwise that slice waits in dollars."
            demo={(on) => <Fair on={on} />}
          />
          <Tile
            span="lg:col-span-5"
            n="03"
            title="Every refusal explained"
            body="If a token is too risky or a purchase has to wait, Oware says why in one sentence. No silent failures."
            demo={(on) => <Refusals on={on} />}
          />
          <Tile
            span="lg:col-span-7"
            n="04"
            title="Your split, your rules"
            body="Your split is stored on Solana, so it's applied the same way to every payment and only you can change it."
            demo={(on) => <Split on={on} />}
          />
        </RevealGroup>

        <p className="mt-8 max-w-2xl text-sm text-soil/50">
          Oware is not investment advice and never promises returns. You choose
          your own split.
        </p>
      </div>
    </section>
  );
}

function Tile({
  span,
  n,
  title,
  body,
  demo,
}: {
  span: string;
  n: string;
  title: string;
  body: string;
  demo: (on: boolean) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const reduce = useMedia("(prefers-reduced-motion: reduce)", false);
  return (
    <RiseItem className={`flex flex-col rounded-card bg-white p-3 ${span}`}>
      <div
        ref={ref}
        aria-hidden
        className="relative h-64 overflow-hidden rounded-pit bg-page sm:h-72"
      >
        {demo(inView && !reduce)}
      </div>
      <div className="flex gap-5 px-4 pt-6 pb-5 sm:px-5">
        <span className="pt-1.5 text-sm text-soil/35 tabular-nums">{n}</span>
        <div>
          <h3 className="font-display text-2xl leading-tight font-medium tracking-[-0.02em]">
            {title}
          </h3>
          <p className="mt-2 max-w-md leading-relaxed text-soil/60">{body}</p>
        </div>
      </div>
    </RiseItem>
  );
}

/** Cycles 0..count-1 every `ms` while `on`. */
function useTick(on: boolean, count: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setI((v) => (v + 1) % count), ms);
    return () => clearInterval(id);
  }, [on, count, ms]);
  return i;
}

/* ---------- 01 · The price shakes, the amount doesn't ---------- */

const W = 600;
// Periodic over W so the line can scroll forever without a seam
const wobble = (() => {
  const pts: string[] = [];
  for (let x = 0; x <= W * 2; x += 6) {
    const t = (x / W) * Math.PI * 2;
    const y =
      70 +
      26 * Math.sin(3 * t) +
      14 * Math.sin(7 * t + 1) +
      7 * Math.sin(17 * t + 2);
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
})();
const MOVES = ["+2.4%", "−1.8%", "+0.6%", "−3.1%", "+1.2%"];

function Exact({ on }: { on: boolean }) {
  const i = useTick(on, MOVES.length, 1100);
  const move = MOVES[i];
  const x = useMotionValue(0);

  useEffect(() => {
    if (!on) return;
    const c = animate(x, [x.get(), x.get() - W], {
      duration: 9,
      ease: "linear",
      repeat: Infinity,
    });
    return () => c.stop();
  }, [on, x]);

  return (
    <>
      <div className="absolute inset-x-5 top-5 flex items-center justify-between text-xs">
        <span className="text-soil/55">Client pays in BONK</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={move}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease }}
            className={`font-medium tabular-nums ${move.startsWith("+") ? "text-gain" : "text-loss"}`}
          >
            {move}
          </motion.span>
        </AnimatePresence>
      </div>

      <svg
        viewBox={`0 0 ${W} 260`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        <motion.path
          d={wobble}
          style={{ x }}
          fill="none"
          className="stroke-soil/30"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={0}
          x2={W}
          y1={190}
          y2={190}
          className="stroke-soil"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="absolute inset-x-5 bottom-5 flex items-center justify-between">
        <span className="text-xs text-soil/55">What Tolu gets</span>
        <span className="flex items-center gap-1.5 rounded-full bg-lime px-3.5 py-1.5 text-sm font-semibold">
          <Lock className="size-3.5" />
          ₦50,000
        </span>
      </div>
    </>
  );
}

/* ---------- 02 · Stocks wait for the market ---------- */

// Regular US session, 9:30–16:00 New York, shown on a Lagos clock (WAT, UTC+1, US winter time)
const OPEN = 14.5 / 24;
const CLOSE = 21 / 24;

function Fair({ on }: { on: boolean }) {
  const t = useMotionValue(0.42);
  const left = useTransform(t, (v) => `${v * 100}%`);
  const [clock, setClock] = useState(0.42);

  useEffect(() => {
    if (!on) return;
    // Resume the day from wherever the needle stopped
    const from = t.get();
    const c = animate(t, [0, 1], {
      duration: 9,
      ease: "linear",
      repeat: Infinity,
    });
    c.time = from * 9;
    return () => c.stop();
  }, [on, t]);

  // Re-render only when the clock passes a quarter hour
  useMotionValueEvent(t, "change", (v) => {
    const q = Math.floor(v * 96) / 96;
    if (q !== clock) setClock(q);
  });

  const open = clock >= OPEN && clock < CLOSE;
  const mins = Math.round(clock * 24 * 60);
  const hhmm = `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

  return (
    <div className="absolute inset-0 flex flex-col p-5">
      <div className="flex items-center justify-between text-xs text-soil/55">
        <span>A day in Lagos</span>
        <span className="font-medium text-soil tabular-nums">{hhmm}</span>
      </div>

      <div className="relative mt-auto mb-2">
        <div className="relative h-14 rounded-xl bg-white ring-1 ring-soil/5">
          <div
            className="absolute inset-y-0 rounded-lg bg-stocks/15"
            style={{
              left: `${OPEN * 100}%`,
              width: `${(CLOSE - OPEN) * 100}%`,
            }}
          >
            <span className="absolute inset-x-0 top-1.5 text-center text-[10px] font-medium tracking-wide text-stocks uppercase">
              US market open
            </span>
          </div>
          <motion.div
            className="absolute inset-y-[-6px] w-0.5 -translate-x-1/2 rounded-full bg-soil"
            style={{ left }}
          >
            <span className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-soil" />
          </motion.div>
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-soil/40 tabular-nums">
          {["00", "06", "12", "18", "24"].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
      </div>

      <div className="relative mt-3 h-16">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={open ? "open" : "shut"}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease }}
            className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-soil/5"
          >
            <span
              className={`mt-1 size-2.5 shrink-0 rounded-full ${open ? "bg-stocks" : "bg-gold"}`}
            />
            <p className="text-sm leading-snug">
              {open ? (
                <>
                  <span className="font-semibold">Buying US stocks.</span>{" "}
                  <span className="text-soil/60">
                    The price is within 0.5% of the real share.
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold">Waiting in dollars.</span>{" "}
                  <span className="text-soil/60">
                    The US market is closed right now.
                  </span>
                </>
              )}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------- 03 · Refusals arrive with a reason ---------- */

const REFUSALS = [
  {
    who: "MOONCAT",
    what: "Not accepted",
    why: "3 wallets hold 71% of it, so its price could drop suddenly.",
  },
  {
    who: "US stocks",
    what: "Waiting",
    why: "The token costs 1.2% more than the real share right now.",
  },
  {
    who: "FROG",
    what: "Not accepted",
    why: "Its creator can freeze it, so we can't accept it safely.",
  },
  {
    who: "US stocks",
    what: "Waiting",
    why: "The US market is closed. This slice waits in dollars.",
  },
];

function Refusals({ on }: { on: boolean }) {
  const head = useTick(on, 10_000, 2600);
  const shown = [0, 1, 2].map((k) => ({
    id: head - k,
    ...REFUSALS[
      (((head - k) % REFUSALS.length) + REFUSALS.length) % REFUSALS.length
    ],
  }));

  return (
    <div className="absolute inset-0 flex flex-col gap-2.5 p-4">
      <AnimatePresence initial={false} mode="popLayout">
        {shown.map((r, k) => (
          <motion.div
            key={r.id}
            layout
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{
              opacity: k === 0 ? 1 : k === 1 ? 0.6 : 0.3,
              y: 0,
              scale: 1,
            }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className={`flex items-start gap-3 rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgb(16_22_15/0.06)] ring-1 ring-soil/5 ${k === 2 ? "max-sm:hidden" : ""}`}
          >
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                r.what === "Waiting"
                  ? "bg-gold/20 text-soil"
                  : "bg-loss/10 text-loss"
              }`}
            >
              {r.what === "Waiting" ? "…" : "!"}
            </span>
            <p className="text-sm leading-snug">
              <span className="font-semibold">
                {r.who} · {r.what}.
              </span>{" "}
              <span className="text-soil/60">{r.why}</span>
            </p>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------- 04 · Every payment splits the same way ---------- */

const SPLIT = PITS.map((p) => ({ ...p, pct: DEFAULT_SPLIT[p.id] }));
const COLOURS: Record<string, string> = {
  spend: "bg-lime",
  dollars: "bg-soil",
  stocks: "bg-stocks",
  gold: "bg-gold",
};
const PAYMENTS = [
  { from: "Northwind Studio", ngn: 50_000 },
  { from: "Harbor & Co", ngn: 185_000 },
  { from: "Kite Labs", ngn: 92_500 },
  { from: "Atlas Media", ngn: 310_000 },
  { from: "Bloom Agency", ngn: 64_000 },
];

function Split({ on }: { on: boolean }) {
  const head = useTick(on, 10_000, 2200);
  const rows = [0, 1, 2].map((k) => ({
    id: head - k,
    ...PAYMENTS[
      (((head - k) % PAYMENTS.length) + PAYMENTS.length) % PAYMENTS.length
    ],
  }));

  return (
    <div className="absolute inset-0 grid gap-3 p-4 sm:grid-cols-[13rem_1fr]">
      {/* The rule */}
      <div className="hidden flex-col rounded-xl bg-soil p-4 text-clay sm:flex">
        <div className="flex items-center justify-between text-xs text-clay/60">
          <span>Your split</span>
          <Lock className="size-3.5 text-lime" />
        </div>
        <ul className="mt-3 space-y-2">
          {SPLIT.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm">
              <span
                className={`size-2 rounded-full ${p.id === "dollars" ? "bg-clay" : COLOURS[p.id]}`}
              />
              <span className="flex-1 text-clay/80">{p.name}</span>
              <span className="tabular-nums">{p.pct}%</span>
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-3 text-[11px] leading-snug text-clay/50">
          Stored on Solana. Only your wallet can change it.
        </p>
      </div>

      {/* Payments, each split by the same rule */}
      <div className="flex flex-col gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between rounded-xl bg-soil px-3.5 py-2.5 text-xs text-clay sm:hidden">
          <span className="text-clay/60">Your split</span>
          <span className="flex items-center gap-2 tabular-nums">
            {SPLIT.map((p) => p.pct).join(" · ")}
            <Lock className="size-3.5 text-lime" />
          </span>
        </div>
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((r, k) => (
            <motion.div
              key={r.id}
              layout
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: k === 2 ? 0.45 : 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className={`rounded-xl bg-white p-3.5 ring-1 ring-soil/5 ${k === 2 ? "max-sm:hidden" : ""}`}
            >
              <div className="flex items-center justify-between text-sm">
                <span className="text-soil/60">{r.from}</span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(r.ngn, "ngn")}
                </span>
              </div>
              <div className="mt-2.5 flex h-2 gap-0.5">
                {SPLIT.map((p, j) => (
                  <motion.span
                    key={p.id}
                    initial={k === 0 && on ? { scaleX: 0 } : false}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: 0.45,
                      ease,
                      delay: 0.25 + j * 0.08,
                    }}
                    className={`origin-left rounded-full ${COLOURS[p.id]}`}
                    style={{ flexGrow: p.pct }}
                  />
                ))}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Lock({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
