"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  type MotionValue,
} from "motion/react";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { LogoMark } from "@/components/brand/logo";
import { TokenLogo } from "@/components/dashboard/ui";
import { Reveal, ease, press } from "@/components/motion";
import { useMedia } from "@/hooks/use-media";
import { formatMoney } from "@/lib/currencies";
import {
  SAMPLE_INVOICE,
  SAMPLE_PAYER_TOKENS,
  SAMPLE_USER,
} from "@/lib/sample-data";
import { FitHeight, SectionHead, wrap } from "./section";

/**
 * The client's side of a payment, told in five chapters. Wide screens pin the
 * whole section (heading, chapter, phone) and scroll swaps the chapter in
 * place. Phones pin the device and let the chapters scroll beneath it.
 */

const CHAPTERS = [
  {
    title: "No account needed",
    body: "They open your link and connect the wallet they already use.",
  },
  {
    title: "Their price, their currency",
    body: "A client in London sees pounds. One in Lagos sees naira.",
  },
  {
    title: "Any token they hold",
    body: "SOL, USDC, BONK and more. Each one is checked before it's accepted.",
  },
  {
    title: "One signature, under a minute",
    body: "The price is held for 30 seconds while they confirm.",
  },
  {
    title: "A receipt for both of you",
    body: "With a link to the payment on Solana as proof.",
  },
];

/** The same ₦50,000 invoice, as clients in different places see it (sample prices). */
const PLACES = [
  { city: "London", code: "GBP", price: SAMPLE_INVOICE.payerAmount },
  { city: "New York", code: "USD", price: "$30.61" },
  { city: "Berlin", code: "EUR", price: "€28.20" },
  { city: "Dubai", code: "AED", price: "AED 112.41" },
  { city: "Nairobi", code: "KES", price: "KSh 3,949" },
  {
    city: "Lagos",
    code: "NGN",
    price: formatMoney(SAMPLE_INVOICE.amountNgn, "ngn"),
  },
];

const FIRST = SAMPLE_USER.name.split(" ")[0];
const RECEIVES = formatMoney(SAMPLE_INVOICE.amountNgn, "ngn");
const BONK = SAMPLE_PAYER_TOKENS.find((t) => t.symbol === "BONK")!;

export function Clients() {
  const [chapter, setChapter] = useState(0);
  const lg = useMedia("(min-width: 1024px)", true);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  if (lg) return <ClientsWide />;

  const focus = (i: number) =>
    refs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <section
      id="clients"
      className="scroll-mt-4 bg-clay py-24 text-soil md:py-32"
    >
      <div className={wrap}>
        <div className="grid gap-x-20 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <SectionHead
              eyebrow="For your clients"
              title="Paying you takes less than a minute."
              sub="Most of your clients have a wallet but have never converted a token. They don't need to: Oware does it inside the same payment."
            />

            {/* Phones: the device pins to the top and chapters scroll beneath it */}
            {!lg && (
              <div className="sticky top-16 z-10 -mx-5 mt-10 bg-clay px-5 pt-4 pb-6 md:-mx-14 md:px-14 [@media(max-height:500px)]:static">
                <div className="mx-auto h-[388px] w-[198px] sm:h-[468px] sm:w-[240px] [@media(max-height:760px)]:h-[315px] [@media(max-height:760px)]:w-[160px]">
                  <div className="origin-top-left scale-[0.62] sm:scale-75 [@media(max-height:760px)]:scale-50">
                    <Phone chapter={chapter} />
                  </div>
                </div>
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 -bottom-8 h-8 bg-linear-to-b from-clay to-transparent"
                />
              </div>
            )}

            <ol className="relative mt-6 lg:mt-14">
              {CHAPTERS.map((c, i) => (
                <Chapter
                  key={c.title}
                  index={i}
                  active={chapter === i}
                  lg={lg}
                  onEnter={() => setChapter(i)}
                  onPick={() => focus(i)}
                  itemRef={(el) => {
                    refs.current[i] = el;
                  }}
                  {...c}
                />
              ))}
            </ol>

            <Reveal
              delay={0.1}
              className="mt-6 flex flex-wrap items-center gap-5 lg:mt-2"
            >
              <motion.div {...press} className="inline-block">
                <Link
                  href={`/pay/${SAMPLE_INVOICE.handle}`}
                  className="block rounded-full bg-soil px-7 py-4 font-semibold text-clay"
                >
                  Try it as a client
                </Link>
              </motion.div>
              <span className="text-sm text-soil/50">
                Opens a sample payment link. Nothing is charged.
              </span>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------- Wide screens ---- */

function ClientsWide() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(0);
  const progress = useMotionValue(0);
  const n = CHAPTERS.length;
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start 64px", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const at = Math.min(Math.max(p, 0), 0.9999) * n;
    const c = Math.floor(at);
    if (c !== chapter) setChapter(c);
    progress.set(at - c);
  });

  const jumpTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    // The stage pins 64px down, below the fixed header
    const top = track.getBoundingClientRect().top + window.scrollY - 64;
    const run = track.offsetHeight - window.innerHeight + 64;
    window.scrollTo({ top: top + run * ((i + 0.1) / n), behavior: "smooth" });
  };

  const c = CHAPTERS[chapter];

  return (
    <section id="clients" className="scroll-mt-4 bg-clay text-soil">
      <div ref={trackRef} className="relative h-[460svh]">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center overflow-hidden py-6">
          {/* Scale inside the page padding so edges line up with other sections */}
          <div className={`${wrap} flex min-h-0 flex-1 flex-col`}>
            <FitHeight>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-20">
                <div className="min-w-0">
                  <SectionHead
                    eyebrow="For your clients"
                    title="Paying you takes less than a minute."
                    sub="Most of your clients have a wallet but have never converted a token. They don't need to: Oware does it inside the same payment."
                  />

                  <div className="mt-12 flex gap-10">
                    {/* Rail: one segment per chapter, the current one fills as you scroll */}
                    <ol className="flex flex-col gap-2 pt-1.5">
                      {CHAPTERS.map((ch, i) => (
                        <li key={ch.title}>
                          <button
                            type="button"
                            onClick={() => jumpTo(i)}
                            aria-label={ch.title}
                            aria-current={i === chapter ? "step" : undefined}
                            className="group block py-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-soil"
                          >
                            <RailSegment
                              state={
                                i < chapter
                                  ? "past"
                                  : i === chapter
                                    ? "on"
                                    : "next"
                              }
                              progress={progress}
                            />
                          </button>
                        </li>
                      ))}
                    </ol>

                    <div
                      className="relative min-h-[13.5rem] flex-1"
                      aria-live="polite"
                    >
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                          key={chapter}
                          initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
                          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                          exit={{ opacity: 0, y: -28, filter: "blur(6px)" }}
                          transition={{ duration: 0.45, ease }}
                        >
                          <span className="font-display text-sm text-soil/50 tabular-nums">
                            {String(chapter + 1).padStart(2, "0")}
                            <span className="text-soil/25">
                              {" "}
                              / {String(n).padStart(2, "0")}
                            </span>
                          </span>
                          <h3 className="font-display mt-2 text-[2.5rem] leading-[1.1] font-medium tracking-[-0.02em]">
                            {c.title}
                          </h3>
                          <p className="mt-3 max-w-md text-lg leading-relaxed text-soil/60">
                            {c.body}
                          </p>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-5">
                    <motion.div {...press} className="inline-block">
                      <Link
                        href={`/pay/${SAMPLE_INVOICE.handle}`}
                        className="block rounded-full bg-soil px-7 py-4 font-semibold text-clay"
                      >
                        Try it as a client
                      </Link>
                    </motion.div>
                    <span className="text-sm text-soil/50">
                      Opens a sample payment link. Nothing is charged.
                    </span>
                  </div>
                </div>

                <div>
                  <Phone chapter={chapter} />
                  <CoingeckoAttribution className="mt-4 block text-center" />
                </div>
              </div>
            </FitHeight>
          </div>
        </div>
      </div>
    </section>
  );
}

function RailSegment({
  state,
  progress,
}: {
  state: "past" | "on" | "next";
  progress: MotionValue<number>;
}) {
  return (
    <span className="relative block h-9 w-[3px] overflow-hidden rounded-full bg-soil/10 transition-colors group-hover:bg-soil/25">
      {state === "past" && <span className="absolute inset-0 bg-soil/40" />}
      {state === "on" && (
        <motion.span
          className="absolute inset-0 origin-top bg-soil"
          style={{ scaleY: progress }}
        />
      )}
    </span>
  );
}

function Chapter({
  index,
  title,
  body,
  active,
  lg,
  onEnter,
  onPick,
  itemRef,
}: {
  index: number;
  title: string;
  body: string;
  active: boolean;
  lg: boolean;
  onEnter: () => void;
  onPick: () => void;
  itemRef: (el: HTMLLIElement | null) => void;
}) {
  const ref = useRef<HTMLLIElement | null>(null);
  // A chapter is "on" while it crosses a thin band: mid-screen on desktop,
  // just under the pinned phone on mobile
  const inBand = useInView(ref, {
    margin: lg ? "-48% 0px -48% 0px" : "-62% 0px -30% 0px",
  });
  const enter = useRef(onEnter);
  useEffect(() => {
    enter.current = onEnter;
  });
  useEffect(() => {
    if (inBand) enter.current();
  }, [inBand]);

  return (
    <li
      ref={(el) => {
        ref.current = el;
        itemRef(el);
      }}
      className="relative flex min-h-[34svh] items-center lg:min-h-[48svh]"
    >
      {/* Rail: a soil bar marks the chapter you're on */}
      <span aria-hidden className="absolute inset-y-0 left-0 w-px bg-soil/10" />
      {active && (
        <motion.span
          layoutId="clients-rail"
          aria-hidden
          className="absolute inset-y-[22%] -left-px w-[3px] rounded-full bg-soil"
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        />
      )}
      <button
        type="button"
        onClick={onPick}
        aria-current={active ? "step" : undefined}
        className={`w-full py-6 pl-7 text-left transition-opacity duration-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-soil lg:pl-10 ${active ? "opacity-100" : "opacity-30 hover:opacity-60"}`}
      >
        <span className="font-display text-sm text-soil/50 tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="font-display mt-2 block text-[1.75rem] leading-[1.1] font-medium tracking-[-0.02em] lg:text-[2.5rem]">
          {title}
        </span>
        <span className="mt-3 block max-w-md text-lg leading-relaxed text-soil/60">
          {body}
        </span>
      </button>
    </li>
  );
}

/* ------------------------------------------------------------- Phone ---- */

function Phone({ chapter }: { chapter: number }) {
  const [place, setPlace] = useState(0);

  // Chapter 2 tours the world; every other chapter is the London client
  useEffect(() => {
    if (chapter !== 1) return;
    const t = setInterval(() => setPlace((p) => (p + 1) % PLACES.length), 1500);
    return () => {
      clearInterval(t);
      setPlace(0);
    };
  }, [chapter]);

  const here = PLACES[place];

  return (
    <div className="relative w-[320px] rounded-[2.75rem] bg-soil p-3 shadow-[0_50px_90px_-40px_rgba(16,22,15,0.55)]">
      <div className="flex h-[600px] flex-col overflow-hidden rounded-[2.25rem] bg-page">
        <div className="flex items-center justify-between px-5 pt-5 text-xs">
          <span className="flex items-center gap-1.5 font-semibold">
            <LogoMark size={22} /> oware{" "}
            <span className="font-normal text-soil/50">pay</span>
          </span>
          <span className="text-soil/50">Secured on Solana</span>
        </div>

        {/* The invoice stays put; only the price changes with the client */}
        <div className="m-3 rounded-[1.6rem] bg-soil p-5 text-clay">
          <p className="text-xs text-clay/60">Tolu Adeyemi Design</p>
          <p className="text-sm">{SAMPLE_INVOICE.note}</p>
          <div className="relative mt-4 flex h-11 items-center justify-between gap-3">
            <div className="relative h-11 min-w-0 flex-1 overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={here.price}
                  className="font-display text-4xl leading-tight font-medium tracking-[-0.03em] tabular-nums"
                  initial={{ opacity: 0, y: 22, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -22, filter: "blur(6px)" }}
                  transition={{ duration: 0.45, ease }}
                >
                  {here.price}
                </motion.p>
              </AnimatePresence>
            </div>
            <span className="relative shrink-0 overflow-hidden rounded-full bg-clay/10 px-2.5 py-1 text-[11px] text-clay/80">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={here.city}
                  className="block"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3, ease }}
                >
                  {here.city}
                </motion.span>
              </AnimatePresence>
            </span>
          </div>
          <p className="mt-1 text-xs text-clay/60">
            {FIRST} receives exactly {RECEIVES}
          </p>
        </div>

        <div className="relative mx-3 mb-3 flex-1">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={chapter}
              className="absolute inset-0 flex flex-col"
              initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
              transition={{ duration: 0.45, ease }}
            >
              {chapter === 0 && <ConnectScreen />}
              {chapter === 1 && <CurrencyScreen place={place} />}
              {chapter === 2 && <TokensScreen />}
              {chapter === 3 && <SignScreen />}
              {chapter === 4 && <ReceiptScreen />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-[1.6rem] bg-white p-3 ${className}`}>
      {children}
    </div>
  );
}

/** Staggered entrance for rows inside a screen. */
function Row({
  i,
  children,
  className = "",
}: {
  i: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease, delay: 0.12 + i * 0.07 }}
    >
      {children}
    </motion.div>
  );
}

const WALLETS = ["Phantom", "Solflare", "Backpack"];

function ConnectScreen() {
  return (
    <>
      <Panel>
        <p className="px-2 pt-1 pb-2 text-xs text-soil/50">
          Connect a wallet to pay
        </p>
        {WALLETS.map((w, i) => (
          <Row
            key={w}
            i={i}
            className="flex items-center gap-3 rounded-2xl px-2 py-2.5 text-sm"
          >
            <span className="grid size-[26px] place-items-center rounded-lg bg-page text-[11px] font-semibold">
              {w[0]}
            </span>
            <span className="flex-1 font-medium">{w}</span>
            {i === 0 ? (
              <span className="rounded-full bg-lime/40 px-2 py-0.5 text-[10px] font-medium">
                Detected
              </span>
            ) : (
              <span className="text-soil/30">›</span>
            )}
          </Row>
        ))}
        <Row i={3} className="px-2 py-2.5 text-sm text-soil/50">
          Other Solana wallets
        </Row>
      </Panel>
      <Row i={5} className="mt-auto text-center text-xs text-soil/50">
        No sign-up, no password, no Oware account.
      </Row>
    </>
  );
}

function CurrencyScreen({ place }: { place: number }) {
  return (
    <>
      <Panel>
        <p className="px-2 pt-1 pb-2 text-xs text-soil/50">
          The same invoice, seen from
        </p>
        {PLACES.map((p, i) => (
          <Row
            key={p.code}
            i={i}
            className="relative flex items-center justify-between rounded-2xl px-3 py-2 text-sm"
          >
            {i === place && (
              <motion.span
                layoutId="clients-currency"
                className="absolute inset-0 rounded-2xl bg-lime/40"
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
              />
            )}
            <span className="relative">{p.city}</span>
            <span
              className={`relative tabular-nums ${i === place ? "font-medium" : "text-soil/55"}`}
            >
              {p.price}
            </span>
          </Row>
        ))}
      </Panel>
      <Row
        i={7}
        className="mt-auto px-2 text-center text-xs leading-relaxed text-soil/50"
      >
        Wherever they pay from, {FIRST} gets exactly {RECEIVES}.
      </Row>
    </>
  );
}

function TokensScreen() {
  const ok = SAMPLE_PAYER_TOKENS.filter((t) => t.ok);
  const risky = SAMPLE_PAYER_TOKENS.find((t) => !t.ok)!;
  return (
    <Panel>
      <p className="px-2 pt-1 pb-2 text-xs text-soil/50">Pay with</p>
      {ok.map((t, i) => (
        <div
          key={t.symbol}
          className="flex items-center gap-3 rounded-2xl px-2 py-2.5 text-sm"
        >
          <TokenLogo symbol={t.symbol} size={26} />
          <span className="flex-1 font-medium">{t.symbol}</span>
          <span className="text-soil/55 tabular-nums">{t.amount}</span>
          <motion.span
            className="grid size-5 place-items-center rounded-full bg-stocks text-[10px] text-clay"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              type: "spring",
              stiffness: 260,
              damping: 30,
              delay: 0.3 + i * 0.35,
            }}
          >
            ✓
          </motion.span>
        </div>
      ))}
      <motion.div
        className="px-2 py-2.5 text-sm"
        initial={{ opacity: 0.4 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 + ok.length * 0.35, duration: 0.3 }}
      >
        <div className="flex items-center gap-3">
          <TokenLogo symbol={risky.symbol} size={26} />
          <span className="flex-1 text-soil/45 line-through">
            {risky.symbol}
          </span>
          <span className="text-xs text-loss">Not accepted</span>
        </div>
        <motion.p
          className="mt-1 pl-[38px] text-xs leading-snug text-soil/50"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 + ok.length * 0.35, duration: 0.35, ease }}
        >
          {risky.reason}
        </motion.p>
      </motion.div>
    </Panel>
  );
}

function SignScreen() {
  const [left, setLeft] = useState(30);
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    const tick = setInterval(() => setLeft((s) => Math.max(s - 1, 1)), 1000);
    const open = setTimeout(() => setSheet(true), 1400);
    return () => {
      clearInterval(tick);
      clearTimeout(open);
    };
  }, []);

  return (
    <>
      <Panel className="p-4">
        <div className="flex items-center gap-3 text-sm">
          <TokenLogo symbol="BONK" size={26} />
          <span className="flex-1">You pay</span>
          <span className="font-medium tabular-nums">{BONK.amount}</span>
        </div>
      </Panel>
      <div className="mt-3 flex items-center gap-3 rounded-full bg-lime p-1.5 pl-5">
        <span className="flex-1 text-sm font-semibold">Pay {BONK.amount}</span>
        <span className="relative grid size-10 place-items-center rounded-full bg-soil text-xs font-medium text-clay tabular-nums">
          <svg
            viewBox="0 0 40 40"
            className="absolute inset-0 -rotate-90"
            aria-hidden
          >
            <motion.circle
              cx="20"
              cy="20"
              r="17"
              fill="none"
              className="stroke-lime"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 1 }}
              animate={{ pathLength: left / 30 }}
              transition={{ duration: 1, ease: "linear" }}
            />
          </svg>
          {left}s
        </span>
      </div>
      <p className="mt-2 text-center text-[11px] text-soil/45">
        Price held while the timer runs
      </p>

      {/* The wallet's own approval sheet */}
      <AnimatePresence>
        {sheet && (
          <motion.div
            className="absolute inset-x-0 bottom-0 rounded-[1.6rem] bg-soil p-5 text-clay shadow-[0_-20px_40px_-20px_rgba(16,22,15,0.5)]"
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            exit={{ y: "110%" }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          >
            <span className="mx-auto mb-4 block h-1 w-10 rounded-full bg-clay/20" />
            <p className="text-xs text-clay/55">Your wallet</p>
            <p className="font-display mt-1 text-xl font-medium">
              Approve this payment?
            </p>
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-clay/60">Amount</span>
              <span className="tabular-nums">{BONK.amount}</span>
            </div>
            <div className="mt-1.5 flex justify-between text-sm">
              <span className="text-clay/60">To</span>
              <span>Tolu Adeyemi Design</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-semibold">
              <span className="rounded-full bg-clay/10 py-2.5 text-center">
                Cancel
              </span>
              <span className="rounded-full bg-lime py-2.5 text-center text-soil">
                Approve
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ReceiptScreen() {
  const rows = [
    ["You paid", BONK.amount],
    [`${FIRST} received`, RECEIVES],
    ["Invoice", "#014"],
    ["When", "Just now"],
  ];
  return (
    <Panel className="flex flex-1 flex-col p-5">
      <div className="flex items-center gap-3">
        <motion.span
          className="grid size-11 place-items-center rounded-full bg-lime text-lg"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{
            type: "spring",
            stiffness: 260,
            damping: 30,
            delay: 0.1,
          }}
        >
          ✓
        </motion.span>
        <div>
          <p className="font-display text-xl font-medium">Paid</p>
          <p className="text-xs text-soil/50">{FIRST} has been told.</p>
        </div>
      </div>
      {/* Receipt edge */}
      <div className="my-4 border-t border-dashed border-soil/15" />
      {rows.map(([k, v], i) => (
        <Row key={k} i={i + 1} className="flex justify-between py-1.5 text-sm">
          <span className="text-soil/55">{k}</span>
          <span className="tabular-nums">{v}</span>
        </Row>
      ))}
      <Row i={6} className="mt-auto">
        <span className="flex items-center justify-center gap-1.5 rounded-full bg-page py-3 text-sm font-medium">
          View on Solana <span aria-hidden>↗</span>
        </span>
      </Row>
    </Panel>
  );
}
