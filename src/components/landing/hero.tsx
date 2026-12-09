"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { HeroDiscs } from "@/components/landing/discs";
import { Rise, press } from "@/components/motion";

export function Hero() {
  return (
    <section className="flex h-svh min-h-[560px] flex-col md:min-h-[600px]">
      {/* Room for the fixed header at full size */}
      <div aria-hidden className="h-16 shrink-0 md:h-24" />

      <HeroDiscs className="min-h-[190px] flex-1 md:min-h-0" />

      <div className="mx-auto grid w-full max-w-[96rem] shrink-0 items-end gap-x-10 gap-y-4 px-5 pt-2 pb-[clamp(1.25rem,4svh,3.5rem)] md:gap-y-5 md:px-14 md:pt-4 lg:grid-cols-[1.25fr_1fr_auto] lg:pl-32">
        <Rise delay={0.35}>
          <h1 className="font-display text-[clamp(2.5rem,12.5vw,3.75rem)] leading-[0.94] md:leading-[0.98] font-medium tracking-[-0.045em] md:text-[clamp(3.5rem,min(9vw,11svh),5rem)] lg:text-[clamp(2.75rem,min(7vw,11svh),6.5rem)]">
            Paid from anywhere.
            <br />
            {/* Phones: the second line steps back, like the other section heads */}
            <span className="max-md:text-clay/45">Spent at home.</span>
          </h1>
        </Rise>
        <Rise
          delay={0.45}
          className="md:max-w-lg lg:max-w-sm lg:self-center lg:pt-4"
        >
          <p className="text-[15px] leading-relaxed text-clay/70 md:text-lg md:text-clay/85">
            Share one link priced in naira, cedi or shilling. Clients pay with
            whatever they hold, and Oware splits it into spend, dollars, stocks
            and gold.
          </p>
          <motion.div {...press} className="mt-5 block md:mt-8 md:inline-block">
            <Link
              href="/start"
              className="block rounded-full bg-lime px-9 py-4 text-center font-semibold text-soil"
            >
              Start getting paid
            </Link>
          </motion.div>
          {/* Phones: a quiet second path for people who want to see it first */}
          <a
            href="#how"
            className="mt-3 flex items-center justify-center gap-2 py-1.5 text-sm text-clay/60 transition-colors hover:text-lime md:hidden"
          >
            See how it works
            <motion.svg
              viewBox="0 0 16 16"
              className="size-3.5"
              aria-hidden
              animate={{ y: [0, 2.5, 0] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <path
                d="M8 2v11M3.5 8.5 8 13l4.5-4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </motion.svg>
          </a>
        </Rise>
        <ScrollCue />
      </div>
    </section>
  );
}

/** Stacked rings that read as "more below". */
function ScrollCue() {
  return (
    <a
      href="#why"
      aria-label="Read on"
      className="group relative hidden h-36 w-14 self-end justify-self-end lg:block"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="absolute left-0 size-14 rounded-full border border-clay/20"
          style={{ bottom: `${(3 - i) * 1.4}rem`, opacity: 0.35 + i * 0.2 }}
        />
      ))}
      <motion.span
        className="absolute bottom-0 left-0 grid size-14 place-items-center rounded-full border border-clay/80 group-hover:border-lime group-hover:text-lime"
        animate={{ y: [0, 4, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <path
            d="M8 2v11M3.5 8.5 8 13l4.5-4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </motion.span>
    </a>
  );
}
