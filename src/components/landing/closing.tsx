"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Reveal, press } from "@/components/motion";
import { wrap } from "./section";

export function Closing() {
  return (
    <section id="start" className="relative overflow-hidden py-28 md:py-40">
      {/* Seeds growing off the right edge, echoing the logo */}
      <div
        className="pointer-events-none absolute -right-24 bottom-10 hidden items-center xl:flex"
        aria-hidden
      >
        {[
          { size: "size-16", tone: "bg-clay/10", gap: "mr-8" },
          { size: "size-32", tone: "bg-clay/20", gap: "mr-10" },
          { size: "size-72", tone: "bg-board", gap: "" },
        ].map((s, i) => (
          <motion.span
            key={i}
            className={`block rounded-full ${s.size} ${s.tone} ${s.gap}`}
            initial={{ scale: 0.6, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{
              type: "spring",
              stiffness: 120,
              damping: 18,
              delay: 0.1 + i * 0.12,
            }}
          />
        ))}
      </div>

      <div className={`${wrap} relative`}>
        <Reveal>
          <LogoMark size={64} tone="light" />
          <h2 className="font-display mt-6 max-w-4xl text-[clamp(2.75rem,8vw,6.5rem)] leading-[0.96] font-medium tracking-[-0.045em]">
            Sow every payment.
            <br />
            <span className="text-clay/45">Watch it grow.</span>
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="mt-10 flex flex-wrap gap-3">
          <motion.div {...press}>
            <Link
              href="/start"
              className="block rounded-full bg-lime px-9 py-4 font-semibold text-soil"
            >
              Start getting paid
            </Link>
          </motion.div>
          <motion.div {...press}>
            <Link
              href="#clients"
              className="block rounded-full border border-clay/30 px-7 py-4 font-semibold transition-colors hover:border-clay"
            >
              See it as a client
            </Link>
          </motion.div>
        </Reveal>
      </div>
    </section>
  );
}

const FOOTER = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "For clients", href: "#clients" },
      { label: "Questions", href: "#faq" },
    ],
  },
  {
    title: "App",
    links: [
      { label: "Dashboard", href: "/app" },
      { label: "Payment links", href: "/app/links" },
      { label: "Cash out", href: "/app/cash-out" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className={`${wrap} grid gap-12 py-14 md:grid-cols-[1.5fr_1fr_1fr]`}>
        <div>
          <Logo dark height={52} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-clay/55">
            Get paid in any token, keep your money&apos;s value, and spend in
            your own currency only when you need to.
          </p>
        </div>
        {FOOTER.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="text-sm text-clay/45">{col.title}</p>
            <ul className="mt-4 flex flex-col gap-3">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="transition-colors hover:text-lime"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div
        className={`${wrap} flex flex-col gap-3 border-t border-line py-6 text-sm text-muted-light sm:flex-row sm:items-center sm:justify-between`}
      >
        <span>© 2026 Oware · Built on Solana for African freelancers</span>
        <CoingeckoAttribution tone="light" />
      </div>
    </footer>
  );
}
