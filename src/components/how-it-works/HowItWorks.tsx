"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  motion,
  useInView,
  useMotionValueEvent,
  useScroll,
  type MotionValue,
} from "motion/react";
import { useMedia } from "@/hooks/use-media";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { FitHeight, SectionHead, wrap } from "@/components/landing/section";
import { FINALE, Stage } from "./Stage";
import { useTimeline } from "./useTimeline";

const STEPS = [
  {
    title: "Share your link",
    body: "One standing link, or an invoice for a set amount in your own currency with a note and an optional expiry.",
  },
  {
    title: "Your client pays with what they hold",
    body: "They see the price in their currency and pick any token in their wallet. Risky tokens are refused, with the reason.",
  },
  {
    title: "It lands and is sown",
    body: "You receive exactly what you asked for, split into your four pits straight away. Stocks wait for a fair price.",
  },
  {
    title: "Cash out at a fair rate",
    body: "Take naira to your bank from Spend first, then Dollars. You see the bank's rate beside the market rate.",
  },
];

/** ms per scene, then the finale (used for pacing hints; scroll moves the steps). */
const DURATIONS = [5000, 6300, 4700, 4800, 4300] as const;
const SEGMENTS = DURATIONS.length;

function subscribeVisibility(cb: () => void) {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}
function usePageHidden() {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.hidden,
    () => false,
  );
}

export function HowItWorks() {
  const reduced = useMedia("(prefers-reduced-motion: reduce)", false);
  const trackRef = useRef<HTMLDivElement>(null);
  // Any part of the tall track on screen means the pinned stage is visible
  const inView = useInView(trackRef);
  const hidden = usePageHidden();
  const lg = useMedia("(min-width: 1024px)", true);

  // Scroll is the single source of truth: the pinned track is cut into one
  // segment per scene plus the finale. Each scene plays when it's reached.
  const tl = useTimeline({
    durations: DURATIONS,
    running: inView && !hidden,
    auto: false,
  });
  const { goTo, progress, step } = tl;
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start 64px", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const at = Math.min(Math.max(p, 0), 0.9999) * SEGMENTS;
    const seg = Math.floor(at);
    if (seg !== step) goTo(seg);
    progress.set(at - seg);
  });

  const jumpTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    // The stage pins 64px down, below the fixed header
    const top = track.getBoundingClientRect().top + window.scrollY - 64;
    const run = track.offsetHeight - window.innerHeight + 64;
    window.scrollTo({
      top: top + run * ((i + 0.08) / SEGMENTS),
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const finale = step === FINALE;

  return (
    <section id="how" className="scroll-mt-4 bg-clay pt-24 text-soil md:pt-32">
      <div className={wrap}>
        <SectionHead
          eyebrow="How it works"
          title="From invoice to pocket in four steps."
          sub="You set it up once. After that, every payment is priced, checked, split and ready to spend without you lifting a finger."
        />
      </div>

      <div ref={trackRef} className="relative h-[460svh] lg:h-[520svh]">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center overflow-hidden py-6">
          {/* Scale inside the page padding so edges line up with other sections */}
          <div className={`${wrap} flex min-h-0 flex-1 flex-col`}>
            <FitHeight>
              <div className="grid gap-5 lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] lg:items-center lg:gap-12">
                {lg ? (
                  <StepList
                    step={step}
                    finale={finale}
                    progress={progress}
                    showProgress
                    onPick={jumpTo}
                  />
                ) : (
                  <StepPills
                    step={step}
                    finale={finale}
                    progress={progress}
                    showProgress
                    onPick={jumpTo}
                  />
                )}

                <div className="min-w-0">
                  <Stage
                    step={step}
                    run={tl.run}
                    clock={tl.clock}
                    reduced={reduced}
                    grid={!lg}
                  />
                  <div className="mt-3 flex items-center justify-between gap-4">
                    <CoingeckoAttribution className="inline-block" />
                    <ScrollHint show={step === 0} />
                  </div>
                </div>
              </div>
            </FitHeight>
          </div>
        </div>
      </div>
    </section>
  );
}

function ScrollHint({ show }: { show: boolean }) {
  return (
    <motion.span
      aria-hidden
      animate={{ opacity: show ? 1 : 0 }}
      transition={{ duration: 0.3 }}
      className="flex items-center gap-2 text-xs text-soil/45"
    >
      Scroll to follow the payment
      <motion.svg
        width="10"
        height="12"
        viewBox="0 0 10 12"
        animate={show ? { y: [0, 3, 0] } : { y: 0 }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M5 1v9M1.5 6.5 5 10l3.5-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.svg>
    </motion.span>
  );
}

type ListProps = {
  step: number;
  finale: boolean;
  progress: MotionValue<number>;
  showProgress: boolean;
  onPick: (i: number) => void;
};

function StepList({ step, finale, progress, showProgress, onPick }: ListProps) {
  return (
    <ol className="flex flex-col gap-2">
      {STEPS.map((s, i) => {
        const active = step === i;
        return (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => onPick(i)}
              aria-current={active ? "step" : undefined}
              className={`relative w-full overflow-hidden rounded-2xl p-5 text-left transition-[opacity,background-color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soil ${
                active
                  ? "bg-white"
                  : finale
                    ? ""
                    : "opacity-45 hover:opacity-75"
              }`}
            >
              <span className="flex items-start gap-4">
                <span className="font-display grid size-9 shrink-0 place-items-center rounded-full bg-soil text-sm text-clay">
                  {i + 1}
                </span>
                <span>
                  <span className="font-display block text-xl leading-tight font-medium tracking-[-0.01em]">
                    {s.title}
                  </span>
                  {/* Only the step in focus opens its description */}
                  <span
                    className={`grid transition-[grid-template-rows] duration-500 ease-[var(--ease-oware)] ${active ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                  >
                    <span className="overflow-hidden">
                      <span className="block pt-1.5 text-[0.95rem] leading-relaxed text-soil/60">
                        {s.body}
                      </span>
                    </span>
                  </span>
                </span>
              </span>
              {active && showProgress && (
                <motion.span
                  aria-hidden
                  className="absolute inset-x-5 bottom-0 h-[3px] origin-left rounded-full bg-lime"
                  style={{ scaleX: progress }}
                />
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepPills({
  step,
  finale,
  progress,
  showProgress,
  onPick,
}: ListProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const current = STEPS[Math.min(step, STEPS.length - 1)];

  // Keep the active pill in view without scrolling the page
  useEffect(() => {
    const row = rowRef.current;
    const pill = row?.children[step] as HTMLElement | undefined;
    if (!row || !pill) return;
    row.scrollTo({ left: pill.offsetLeft - 20, behavior: "smooth" });
  }, [step]);

  return (
    <div className="min-w-0">
      <div
        ref={rowRef}
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:-mx-14 md:px-14"
      >
        {STEPS.map((s, i) => {
          const active = step === i;
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => onPick(i)}
              aria-current={active ? "step" : undefined}
              className={`relative shrink-0 overflow-hidden rounded-full py-2.5 pr-4 pl-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soil ${
                active ? "bg-soil text-clay" : "bg-white text-soil/60"
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`grid size-6 place-items-center rounded-full text-xs ${active ? "bg-clay/15" : "bg-page"}`}
                >
                  {i + 1}
                </span>
                {s.title}
              </span>
              {active && showProgress && (
                <motion.span
                  aria-hidden
                  className="absolute inset-x-4 bottom-1 h-[2px] origin-left rounded-full bg-lime"
                  style={{ scaleX: progress }}
                />
              )}
            </button>
          );
        })}
      </div>
      <p
        className="mt-4 min-h-[3.25rem] leading-relaxed text-soil/65"
        aria-live="polite"
      >
        {finale
          ? "That's every payment: priced, checked, split and ready to cash out."
          : current.body}
      </p>
    </div>
  );
}
