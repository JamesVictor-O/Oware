"use client";

import Image from "next/image";
import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { RevealGroup, RiseItem } from "@/components/motion";
import { SectionHead, wrap } from "./section";

/**
 * The four leaks as a hover accordion. From xl up, cards sit in one row and the
 * hovered (or focused) one widens to show its full story. Below xl there's no
 * reliable hover: tablets get a swipeable row with everything open, and phones
 * get a pinned deck that flips one card away per scroll step.
 */

type Tone = {
  card: string;
  fade: string;
  ring: string;
  pill: string;
  sub: string;
  rule: string;
};

const DARK = {
  ring: "border-clay/55",
  pill: "bg-clay/12",
  sub: "text-clay/70",
  rule: "border-clay/15",
};

const LEAKS: {
  tag: string;
  title: string;
  body: string;
  fix: string;
  tone: Tone;
  Art: ComponentType;
}[] = [
  {
    tag: "Awkward",
    title: "Getting paid is awkward",
    body: "Clients hold SOL, USDC or memecoins. You quote in dollars, chase the right token and do the maths yourself.",
    fix: "One link priced in naira. They pay with what they already hold.",
    tone: {
      card: "bg-board text-clay",
      fade: "from-board via-board/90",
      ...DARK,
    },
    Art: TokensArt,
  },
  {
    tag: "Shrinking",
    title: "Your currency loses value",
    body: "Money held in naira or cedi can lose a large share of its value in a year.",
    fix: "What you don't spend is kept in dollars, US stocks and gold.",
    tone: {
      card: "bg-stocks text-clay",
      fade: "from-stocks via-stocks/90",
      ...DARK,
    },
    Art: ShrinkArt,
  },
  {
    tag: "Scattered",
    title: "Saving is a chore",
    body: "Dollars, stocks and gold mean several apps and fees, so most income never gets saved.",
    fix: "Every payment is split for you the moment it lands.",
    tone: {
      card: "bg-muted text-clay",
      fade: "from-muted via-muted/90",
      ...DARK,
    },
    Art: AppsArt,
  },
  {
    tag: "Unclear",
    title: "Cashing out is a guess",
    body: "Rates vary from place to place, and it's hard to tell whether the one you're offered is fair.",
    fix: "You see the bank's rate beside the market rate before you confirm.",
    tone: {
      card: "bg-gold text-soil",
      fade: "from-gold via-gold/90",
      ring: "border-soil/45",
      pill: "bg-soil/10",
      sub: "text-soil/70",
      rule: "border-soil/15",
    },
    Art: RatesArt,
  },
];

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

export function Problem() {
  const [active, setActive] = useState(0);

  return (
    <section
      id="why"
      className="scroll-mt-4 border-t border-line pt-24 md:py-32"
    >
      <div className={wrap}>
        <SectionHead
          dark
          eyebrow="Why Oware"
          title={
            <>
              Four leaks between your client&apos;s payment{" "}
              <span className="text-clay/45">and your pocket.</span>
            </>
          }
          sub="Freelancers across Africa lose value at every step. Today you get paid in one place, convert in another, save in a third and cash out in a fourth. Oware does all four as each payment lands."
        />

        <RevealGroup
          gap={0.08}
          className="-mx-5 mt-14 hidden snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:-mx-14 md:flex md:scroll-px-14 md:px-14 xl:mx-0 xl:overflow-visible xl:px-0 xl:pb-0"
        >
          {LEAKS.map((l, i) => (
            <RiseItem
              key={l.title}
              tabIndex={0}
              data-active={active === i}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              className={`group relative h-[37rem] w-[84%] shrink-0 snap-start overflow-hidden rounded-card outline-none focus-visible:ring-2 focus-visible:ring-lime sm:w-[24rem] sm:h-[36rem] xl:h-[33rem] xl:w-auto xl:shrink xl:basis-0 xl:grow xl:transition-[flex-grow] xl:duration-700 xl:data-[active=true]:grow-[2.4] motion-reduce:transition-none ${EASE} ${l.tone.card}`}
            >
              <l.Art />

              {/* Fade the art into the card colour so the text reads */}
              <div
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-linear-to-t via-45% to-transparent ${l.tone.fade}`}
                aria-hidden
              />

              <span
                className={`font-display absolute top-5 left-5 grid size-10 place-items-center rounded-full border text-sm tabular-nums ${l.tone.ring}`}
              >
                {i + 1}
              </span>

              <div className="absolute inset-x-0 bottom-0 p-6 xl:p-5">
                <h3 className="font-display text-[1.6rem] leading-[1.08] font-medium tracking-[-0.02em] xl:w-[9rem] xl:text-[1.4rem] xl:transition-[width,font-size] xl:duration-700 xl:group-data-[active=true]:w-[22rem] xl:group-data-[active=true]:text-[1.75rem]">
                  {l.title}
                </h3>

                {/* Opens by animating the row from 0fr to 1fr */}
                <div
                  className={`grid grid-rows-[1fr] transition-[grid-template-rows] duration-700 motion-reduce:transition-none xl:grid-rows-[0fr] xl:group-data-[active=true]:grid-rows-[1fr] ${EASE}`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="pt-3 transition-opacity duration-500 motion-reduce:transition-none xl:w-[22rem] xl:opacity-0 xl:group-data-[active=true]:opacity-100 xl:group-data-[active=true]:delay-200">
                      <p className={`leading-relaxed ${l.tone.sub}`}>
                        {l.body}
                      </p>
                      <p
                        className={`mt-4 flex items-start gap-2.5 border-t pt-4 font-medium ${l.tone.rule}`}
                      >
                        <span className="shrink-0 opacity-50" aria-hidden>
                          →
                        </span>
                        {l.fix}
                      </p>
                    </div>
                  </div>
                </div>

                <span
                  className={`mt-5 inline-flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-4 text-sm font-medium transition-colors duration-300 xl:group-data-[active=true]:bg-lime xl:group-data-[active=true]:text-soil ${l.tone.pill}`}
                >
                  {l.tag}
                  <span
                    className={`grid size-8 place-items-center rounded-full bg-current/12 transition-transform duration-500 xl:group-data-[active=true]:-rotate-45 ${EASE}`}
                    aria-hidden
                  >
                    →
                  </span>
                </span>
              </div>
            </RiseItem>
          ))}
        </RevealGroup>
      </div>

      <Deck />
    </section>
  );
}

/* ------------------------------------------------------------ Phones ----
 * A deck pinned below the header. Scrolling flips the front card up and
 * away to reveal the next; after the last card the page moves on.
 */

function Deck() {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start 64px", "end end"],
  });
  // 0 → 3 across most of the track, then hold on the last card for a beat
  const pos = useTransform(
    scrollYProgress,
    [0.04, 0.86],
    [0, LEAKS.length - 1],
  );
  const [front, setFront] = useState(0);
  useMotionValueEvent(pos, "change", (v) => setFront(Math.round(v)));

  return (
    <div ref={trackRef} className="relative mt-10 h-[340svh] md:hidden">
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center overflow-hidden px-5 pb-4">
        <div className="relative mx-auto mt-10 h-[min(35rem,calc(100svh-11rem))] w-full max-w-md">
          {LEAKS.map((l, i) => (
            <DeckCard key={l.title} leak={l} index={i} pos={pos} />
          ))}
        </div>

        {/* Where you are in the deck */}
        <div
          className="mt-5 flex items-center justify-center gap-2"
          aria-hidden
        >
          {LEAKS.map((l, i) => (
            <span
              key={l.tag}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === front ? "w-6 bg-lime" : "w-1.5 bg-clay/25"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function DeckCard({
  leak: l,
  index: i,
  pos,
}: {
  leak: (typeof LEAKS)[number];
  index: number;
  pos: MotionValue<number>;
}) {
  // d < 0: flipping away; d = 0: in front; d > 0: waiting behind, peeking out
  const d = useTransform(pos, (p) => i - p);
  const y = useTransform(d, (v) => (v < 0 ? `${v * 115}%` : `${-v * 16}px`));
  const scale = useTransform(d, (v) => (v < 0 ? 1 : 1 - Math.min(v, 3) * 0.06));
  const rotate = useTransform(d, (v) => (v < 0 ? v * 9 : 0));
  const opacity = useTransform(d, (v) => (v < -0.85 ? 0 : v > 2.6 ? 0 : 1));
  // The text shows only on the front card, so the peeking edges stay clean
  const content = useTransform(d, (v) =>
    Math.max(0, Math.min(1, v < 0 ? 1 + v * 1.4 : 1 - v * 2.4)),
  );

  return (
    <motion.article
      style={{ y, scale, rotate, opacity, zIndex: LEAKS.length - i }}
      className={`absolute inset-0 origin-top overflow-hidden rounded-card shadow-[0_24px_50px_-24px_rgba(0,0,0,0.8)] ${l.tone.card}`}
    >
      <motion.div style={{ opacity: content }} className="absolute inset-0">
        {/* Short phones: smaller art so it clears the text */}
        <div className="absolute inset-0 origin-top-left [@media(max-height:760px)]:scale-[0.64]">
          <l.Art />
        </div>
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-linear-to-t via-55% to-transparent ${l.tone.fade}`}
          aria-hidden
        />
        <span
          className={`font-display absolute top-5 left-5 grid size-10 place-items-center rounded-full border text-sm tabular-nums [@media(max-height:760px)]:hidden ${l.tone.ring}`}
        >
          {i + 1}
        </span>
        <div className="absolute inset-x-0 bottom-0 p-6">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${l.tone.pill}`}
          >
            {l.tag}
          </span>
          <h3 className="font-display mt-3 text-[1.6rem] leading-[1.08] font-medium tracking-[-0.02em]">
            {l.title}
          </h3>
          <p className={`mt-3 leading-relaxed ${l.tone.sub}`}>{l.body}</p>
          <p
            className={`mt-4 flex items-start gap-2.5 border-t pt-4 font-medium ${l.tone.rule}`}
          >
            <span className="shrink-0 opacity-50" aria-hidden>
              →
            </span>
            {l.fix}
          </p>
        </div>
      </motion.div>
    </motion.article>
  );
}

/* ---------------------------------------------------------------- Art ----
 * Each scene is drawn on a fixed 34rem canvas pinned to the card's left edge,
 * so a narrow card shows a crop and an open card reveals the whole picture.
 */

function Canvas({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-y-0 left-0 w-[34rem] origin-top-left scale-75 transition-transform duration-[1200ms] xl:scale-100 xl:group-data-[active=true]:scale-[1.04] motion-reduce:transition-none ${EASE}`}
    >
      {children}
    </div>
  );
}

const TOKENS = [
  {
    src: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png",
    x: 28,
    y: 62,
    s: 120,
  },
  {
    src: "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png",
    x: 196,
    y: 36,
    s: 88,
  },
  {
    src: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg",
    x: 318,
    y: 104,
    s: 108,
  },
];

/** Tokens scattered about, with one empty "which one?" seat among them. */
function TokensArt() {
  return (
    <Canvas>
      {TOKENS.map((t, i) => (
        <Image
          key={t.src}
          src={t.src}
          alt=""
          width={t.s}
          height={t.s}
          className={`absolute rounded-full shadow-[0_20px_40px_-18px_rgba(0,0,0,0.6)] transition-[translate] duration-1000 ${EASE} ${i === 1 ? "group-data-[active=true]:-translate-y-3" : i === 2 ? "group-data-[active=true]:translate-x-4" : ""}`}
          style={{ left: t.x, top: t.y, width: t.s, height: t.s }}
        />
      ))}
      <span
        className="font-display absolute grid size-18 place-items-center rounded-full border-2 border-dashed border-clay/35 text-2xl text-clay/55"
        style={{ left: 162, top: 150 }}
      >
        ?
      </span>
    </Canvas>
  );
}

/** A falling line over a ghost naira sign. */
function ShrinkArt() {
  const line =
    "M0 34 L56 46 L98 38 L150 76 L196 66 L248 104 L298 96 L346 138 L404 128 L462 170 L544 186";
  return (
    <Canvas>
      <span className="font-display absolute -top-6 -left-3 text-[19rem] leading-none font-medium text-clay/8">
        ₦
      </span>
      <svg
        viewBox="0 0 544 220"
        className="absolute top-12 left-0 h-[220px] w-[544px] text-clay"
        fill="none"
      >
        {[40, 100, 160].map((y) => (
          <line
            key={y}
            x1="0"
            x2="544"
            y1={y}
            y2={y}
            className="stroke-clay/10"
          />
        ))}
        <defs>
          <linearGradient id="leak-shrink" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.14" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L544 220 L0 220 Z`} fill="url(#leak-shrink)" />
        <path
          d={line}
          className="stroke-clay"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="0" cy="34" r="6" className="fill-clay" />
      </svg>
    </Canvas>
  );
}

const APPS = [
  {
    label: "$",
    tile: "bg-clay text-soil",
    x: 30,
    y: 62,
    r: "-rotate-10",
    open: "",
  },
  {
    label: "Au",
    tile: "bg-gold text-soil",
    x: 150,
    y: 108,
    r: "rotate-6",
    open: "group-data-[active=true]:translate-x-5",
  },
  {
    label: "S&P",
    tile: "bg-board text-clay",
    x: 272,
    y: 50,
    r: "rotate-12",
    open: "group-data-[active=true]:translate-x-12 group-data-[active=true]:rotate-[18deg]",
  },
];

/** Three separate apps, each with its own fee. */
function AppsArt() {
  return (
    <Canvas>
      {APPS.map((a) => (
        <span
          key={a.label}
          className={`font-display absolute grid size-28 place-items-center rounded-[1.75rem] text-4xl font-medium shadow-[0_24px_40px_-20px_rgba(0,0,0,0.55)] transition-[translate,rotate] duration-1000 ${EASE} ${a.tile} ${a.r} ${a.open}`}
          style={{ left: a.x, top: a.y }}
        >
          {a.label}
          <span className="absolute -top-2 -right-2 rounded-full bg-soil px-2 py-0.5 font-sans text-[10px] font-medium text-clay">
            + fee
          </span>
        </span>
      ))}
    </Canvas>
  );
}

const RATES = [
  { where: "Bank", rate: "₦1,402", x: 26, y: 58, r: "-rotate-6", dark: false },
  {
    where: "Market",
    rate: "₦1,450",
    x: 140,
    y: 128,
    r: "rotate-3",
    dark: true,
  },
  { where: "Agent", rate: "₦1,389", x: 40, y: 196, r: "rotate-2", dark: false },
  { where: "App", rate: "₦1,441", x: 262, y: 44, r: "-rotate-3", dark: false },
];

/** The same dollar, priced four different ways. */
function RatesArt() {
  return (
    <Canvas>
      {RATES.map((c) => (
        <span
          key={c.where}
          className={`absolute flex flex-col rounded-2xl px-4 py-2.5 shadow-[0_18px_36px_-18px_rgba(16,22,15,0.5)] ${c.r} ${c.dark ? "bg-soil text-clay" : "bg-clay text-soil"}`}
          style={{ left: c.x, top: c.y }}
        >
          <span className="text-[11px] opacity-60">{c.where}</span>
          <span className="font-display text-2xl leading-tight font-medium tabular-nums">
            {c.rate}
          </span>
        </span>
      ))}
      <span
        className="font-display absolute grid size-16 place-items-center rounded-full bg-soil text-3xl text-gold"
        style={{ left: 356, top: 140 }}
      >
        ?
      </span>
    </Canvas>
  );
}
