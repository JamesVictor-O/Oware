"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Logo } from "@/components/brand/logo";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { Rise, RiseItem, Stagger, press } from "@/components/motion";

const PITS = [
  { name: "Spend", share: 60, color: "bg-lime", text: "Ready to cash out in naira, cedi or shilling" },
  { name: "Dollars", share: 15, color: "bg-clay", text: "Kept in USDC, safe from devaluation" },
  { name: "US stocks", share: 15, color: "bg-stocks", text: "Bought only at fair prices" },
  { name: "Gold", share: 10, color: "bg-gold", text: "Bought at the market price" },
];

export default function Landing() {
  return (
    <main className="min-h-screen bg-soil text-clay">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Logo dark />
        <motion.div {...press}>
          <Link href="/app" className="rounded-full bg-lime px-5 py-3 font-semibold text-soil">
            Open Oware
          </Link>
        </motion.div>
      </nav>

      <section className="mx-auto grid max-w-6xl items-center gap-14 px-6 pt-12 pb-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Rise>
            <p className="text-sm text-muted-light">oh-WAH-ray · from the African seed-sowing game</p>
          </Rise>
          <Rise delay={0.08}>
            <h1 className="font-display mt-4 text-6xl leading-[0.95] font-extrabold lg:text-[5.5rem]">
              Sow every payment.
              <br />
              <span className="text-lime">Watch it grow.</span>
            </h1>
          </Rise>
          <Rise delay={0.16}>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-clay/80">
              Share one link priced in your currency. Clients pay with any token they hold. Oware turns it into
              dollars and splits it your way, so you spend what you need and keep the rest growing.
            </p>
          </Rise>
          <Rise delay={0.24} className="mt-8 flex flex-wrap gap-3">
            <motion.div {...press}>
              <Link href="/app" className="block rounded-full bg-lime px-7 py-4 font-semibold text-soil">
                Create my payment link
              </Link>
            </motion.div>
            <motion.div {...press}>
              <Link href="/pay/tolu" className="block rounded-full border border-line px-7 py-4 font-semibold">
                See it as a client
              </Link>
            </motion.div>
          </Rise>
        </div>

        <Stagger className="grid grid-cols-2 gap-3.5" gap={0.1}>
          {PITS.map((p) => (
            <RiseItem key={p.name}>
              <motion.div
                whileHover={{ y: -6, rotate: -0.5 }}
                className="flex h-60 flex-col justify-between gap-4 rounded-pit bg-board p-5"
              >
                <div className="relative size-16 overflow-hidden rounded-full bg-soil">
                  <motion.span
                    className={`absolute bottom-0 w-full ${p.color}`}
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(p.share, 22)}%` }}
                    transition={{ delay: 0.6, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <div>
                  <p className="font-display text-3xl font-bold">{p.share}%</p>
                  <p className="font-semibold">{p.name}</p>
                  <p className="mt-1 text-sm text-clay/70">{p.text}</p>
                </div>
              </motion.div>
            </RiseItem>
          ))}
        </Stagger>
      </section>

      <footer className="mx-auto flex max-w-6xl items-center justify-between border-t border-line px-6 py-6 text-sm text-muted-light">
        <span>Built on Solana for African freelancers</span>
        <CoingeckoAttribution tone="light" />
      </footer>
    </main>
  );
}
