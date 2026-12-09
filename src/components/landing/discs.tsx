"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { useMedia } from "@/hooks/use-media";
import { LogoMark } from "@/components/brand/logo";

/** Stage the discs are laid out on, in px. Everything is converted to % so it scales. */
const STAGE_W = 1520;
const STAGE_H = 460;
/** Room above and below the row for tilted discs and the hover lift. */
const PAD = 24;
/** How far each disc drifts up and down while idle, in stage px. */
const FLOAT = 12;
/** Stage x the phone view starts centred on: between the BONK and USD discs. */
const MOBILE_FOCUS = 830;
/** One full row plus the usual gap, so copies of the row tile seamlessly. */
const LOOP = 1777;
/** Shift that puts the leftmost disc's edge at 0. */
const ROW_START = 345;

type Disc = {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rotate: number;
  className: string;
  ring?: string;
  children?: ReactNode;
};

/** Text that runs around the inside edge of a disc, like a coin. */
function RingText({
  text,
  w,
  h,
  start = "8%",
}: {
  text: string;
  w: number;
  h: number;
  start?: string;
}) {
  const id = useId();
  const inset = 26;
  const rx = w / 2 - inset;
  const ry = h / 2 - inset;
  const cx = w / 2;
  const cy = h / 2;
  // Ellipse drawn clockwise starting at the left edge
  const d = `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy}`;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      <path
        id={id}
        d={d}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <text
        className="fill-current text-[17px] font-medium"
        letterSpacing="0.3"
      >
        <textPath href={`#${id}`} startOffset={start}>
          <tspan dy="-8">→ {text}</tspan>
        </textPath>
      </text>
    </svg>
  );
}

/**
 * Logos from CoinGecko's image CDN (coin ids: solana, jupiter-exchange-solana, bonk).
 * `fit` handles how each file ships: SOL is transparent, JUP sits on a dark square that we
 * blend away, and BONK's orange circle is part of the mark so we crop to it.
 */
const COINS = {
  sol: {
    name: "Solana",
    logo: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png",
    fit: "",
  },
  jup: {
    name: "Jupiter",
    logo: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png",
    fit: "mix-blend-lighten",
  },
  bonk: {
    name: "Bonk",
    logo: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg",
    fit: "rounded-full",
  },
} as const;

/** A token's logo, kept square and as large as the disc comfortably holds. */
function CoinLogo({
  coin,
  size = "62%",
}: {
  coin: keyof typeof COINS;
  size?: string;
}) {
  const c = COINS[coin];
  return (
    <div className="absolute inset-0 grid place-items-center">
      <span
        className={`relative aspect-square overflow-hidden ${c.fit}`}
        style={{ width: size }}
      >
        <Image
          src={c.logo}
          alt={c.name}
          fill
          sizes="200px"
          className="object-contain"
        />
      </span>
    </div>
  );
}

/** Phone showing a payment landing, drawn in HTML so it stays crisp. */
function Phone() {
  return (
    <div className="absolute left-1/2 top-1/2 w-[38%] -translate-x-1/2 -translate-y-1/2 -rotate-[24deg]">
      <div className="rounded-[1.6rem] bg-stocks p-[5px] shadow-[0_24px_40px_-18px_rgba(16,22,15,0.6)]">
        <div className="flex aspect-[9/18] flex-col items-center rounded-[1.35rem] bg-soil px-3 pt-8 pb-4 text-center text-clay">
          <span className="grid size-9 place-items-center rounded-full bg-lime text-soil">
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
              <path
                d="M3.5 8.5l3 3 6-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <p className="font-display mt-3 text-[15px] leading-tight font-bold">
            Paid in full
          </p>
          <p className="font-display mt-1 text-[13px] font-medium text-lime">
            ₦250,000
          </p>
          <p className="mt-1.5 text-[8px] leading-snug text-clay/60">
            Tolu received your payment
          </p>
          <span className="mt-auto rounded-full bg-clay px-3 py-1 text-[8px] font-semibold text-soil">
            Done
          </span>
        </div>
      </div>
    </div>
  );
}

/** Large faded letters set behind a disc's content. */
function Ghost({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`font-display pointer-events-none absolute leading-[0.8] font-extrabold text-white/45 select-none ${className}`}
    >
      {text}
    </span>
  );
}

const DISCS: Disc[] = [
  // Only seen when the row is height-limited and shifts right
  {
    cx: -215,
    cy: 215,
    w: 260,
    h: 360,
    rotate: 34,
    className: "bg-board text-clay",
    children: <CoinLogo coin="sol" />,
  },
  {
    cx: 85,
    cy: 225,
    w: 230,
    h: 340,
    rotate: -38,
    className: "bg-muted text-clay",
    children: <CoinLogo coin="jup" size="72%" />,
  },
  {
    cx: 385,
    cy: 205,
    w: 310,
    h: 385,
    rotate: 32,
    className: "bg-page",
    children: (
      <>
        <Ghost
          text="PAY"
          className="top-[8%] left-[6%] text-[9rem] -rotate-90 text-soil/[0.06]"
        />
        <Phone />
      </>
    ),
  },
  {
    cx: 715,
    cy: 200,
    w: 290,
    h: 400,
    rotate: -28,
    className: "bg-muted-light text-soil",
    ring: "Pay with any Solana token",
    children: <CoinLogo coin="bonk" size="58%" />,
  },
  {
    cx: 990,
    cy: 200,
    w: 305,
    h: 410,
    rotate: 24,
    className: "bg-gold",
    children: (
      <>
        <Ghost text="U" className="top-[4%] left-[38%] text-[9rem] rotate-12" />
        <Ghost
          text="S"
          className="top-[34%] left-[10%] text-[9rem] -rotate-12"
        />
        <Ghost text="D" className="top-[62%] left-[44%] text-[9rem] rotate-6" />
      </>
    ),
  },
  {
    cx: 1262,
    cy: 205,
    w: 410,
    h: 410,
    rotate: 0,
    className: "bg-stocks text-clay",
    ring: "Spend it in your own currency",
    children: (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <span className="grid size-[34%] place-items-center rounded-full bg-board">
          <LogoMark size={96} tone="light" />
        </span>
        <div className="text-center">
          <p className="font-display text-[2.4rem] leading-none font-bold">
            ₦412,500
          </p>
          <p className="mt-1 text-sm text-clay/75">
            landed in Tolu&apos;s spend pit
          </p>
        </div>
      </div>
    ),
  },
];

const pct = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * Fills whatever box it is given. The disc row scales to fit both the width and the height,
 * so the hero always fits one screen. When height is the limit the row hugs the right edge
 * and the extra disc on the left fills the space, so it still bleeds off-screen.
 */
export function HeroDiscs({ className = "" }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const reduce = useMedia("(prefers-reduced-motion: reduce)", false);
  const phone = size !== null && size.w < 768;

  let scale = 0;
  let left = 0;
  if (size && !phone) {
    const fitH = size.h / (STAGE_H + PAD * 2);
    scale = Math.min(size.w / STAGE_W, fitH);
    const stageW = STAGE_W * scale;
    left = stageW > size.w ? (size.w - stageW) / 2 : size.w - stageW;
  }

  return (
    <div ref={box} className={`relative overflow-x-clip ${className}`}>
      {size && phone && <Conveyor w={size.w} h={size.h} still={reduce} />}
      {size && !phone && (
        <div
          className="absolute"
          style={{
            left,
            top: (size.h - STAGE_H * scale) / 2,
            width: STAGE_W * scale,
            height: STAGE_H * scale,
          }}
        >
          {DISCS.map((d, i) => (
            <DiscView
              key={i}
              d={d}
              i={i}
              scale={scale}
              box={{
                left: pct(d.cx - d.w / 2, STAGE_W),
                top: pct(d.cy - d.h / 2, STAGE_H),
                width: pct(d.w, STAGE_W),
                height: pct(d.h, STAGE_H),
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Phones: the row drifts past endlessly, like coins on a counter, so every
 * disc gets its moment instead of being cropped. Soft fades at both edges.
 */
function Conveyor({ w, h, still }: { w: number; h: number; still: boolean }) {
  const scale = Math.min(h / (STAGE_H + PAD * 2), (w * 2.7) / STAGE_W);
  // Start with the BONK and USD discs in view, then drift one loop and repeat
  const start = (MOBILE_FOCUS + ROW_START) * scale - w / 2;
  const loop = LOOP * scale;

  return (
    <div className="absolute inset-0 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
      <motion.div
        className="absolute left-0"
        style={{
          // Centre the discs themselves (they sit around stage y 210), not the stage
          top: h / 2 - 210 * scale,
          height: STAGE_H * scale,
          width: loop * 3,
          x: -start,
        }}
        animate={still ? undefined : { x: [-start, -start - loop] }}
        transition={{ duration: 34, ease: "linear", repeat: Infinity }}
      >
        {[0, 1, 2].map((copy) =>
          DISCS.map((d, i) => (
            <DiscView
              key={`${copy}-${i}`}
              d={d}
              i={i}
              scale={scale}
              box={{
                left: (d.cx - d.w / 2 + ROW_START + copy * LOOP) * scale,
                top: (d.cy - d.h / 2) * scale,
                width: d.w * scale,
                height: d.h * scale,
              }}
            />
          )),
        )}
      </motion.div>
    </div>
  );
}

type Box = {
  left: number | string;
  top: number | string;
  width: number | string;
  height: number | string;
};

function DiscView({
  d,
  i,
  scale,
  box,
}: {
  d: Disc;
  i: number;
  scale: number;
  box: Box;
}) {
  return (
    // Idle float: neighbours move in opposite directions so the row ripples
    <motion.div
      className="absolute"
      style={{ ...box, zIndex: i }}
      animate={{
        y: (i % 2 ? [-1, 1] : [1, -1]).map((v) => v * FLOAT * scale),
      }}
      transition={{
        duration: 4.2 + (i % 3) * 0.5,
        delay: 1.2 + i * 0.15,
        repeat: Infinity,
        repeatType: "mirror",
        ease: "easeInOut",
      }}
    >
      <motion.div
        className={`absolute inset-0 overflow-hidden rounded-[50%] ${d.className}`}
        initial={{
          opacity: 0,
          y: 60,
          rotate: d.rotate - 14,
          scale: 0.92,
        }}
        animate={{ opacity: 1, y: 0, rotate: d.rotate, scale: 1 }}
        whileHover={{ y: -10 }}
        transition={{
          type: "spring",
          stiffness: 140,
          damping: 20,
          delay: 0.1 + i * 0.08,
        }}
      >
        {/* Content is authored at stage px size and scaled with the disc.
                    The transform isolates this layer, so it carries the disc
                    colour itself: blended logos need a backdrop to blend with. */}
        <div
          className={`absolute top-0 left-0 origin-top-left ${d.className}`}
          style={{
            width: d.w,
            height: d.h,
            transform: `scale(${scale})`,
          }}
        >
          {d.children}
          {d.ring && <RingText text={d.ring} w={d.w} h={d.h} />}
        </div>
      </motion.div>
    </motion.div>
  );
}
