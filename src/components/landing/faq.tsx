"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Reveal, ease } from "@/components/motion";
import { SectionHead, wrap } from "./section";

const FAQ = [
  {
    q: "Do my clients need an Oware account?",
    a: "No. They open your link, connect the Solana wallet they already use and pay. It takes under a minute.",
  },
  {
    q: "Which tokens can they pay with?",
    a: "Most tokens on Solana, including SOL, USDC, BONK and JUP. Before a token is accepted, Oware checks there's enough trading in it and that a few wallets don't hold most of it. If it fails, your client sees why.",
  },
  {
    q: "Do I need a crypto wallet?",
    a: "No. Sign in with your email and Oware creates a wallet for you, with no seed phrase to write down. You can also use a wallet you already have.",
  },
  {
    q: "How do I get money into my bank?",
    a: "Cash out from your Spend pit to your bank in naira. You see the bank's rate beside the market rate before you confirm. While we finish our banking partnership, payouts run in a clearly labelled test mode.",
  },
  {
    q: "Is all my money invested?",
    a: "Only the share you choose. The default keeps 60% ready to spend, and you can set Spend to 100% if you'd rather not save or invest at all.",
  },
  {
    q: "Where do the prices come from?",
    a: "Live market data from CoinGecko: what your client owes, what each token is worth, whether it's safe to accept, and whether a cash-out rate is fair.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-4 bg-clay pb-24 text-soil md:pb-32">
      <div
        className={`${wrap} grid gap-12 border-t border-soil/10 pt-24 md:pt-32 lg:grid-cols-[1fr_1.4fr]`}
      >
        <SectionHead
          eyebrow="Questions"
          title="Good to know."
          className="lg:sticky lg:top-28 lg:self-start"
        />

        <Reveal className="flex flex-col divide-y divide-soil/10 border-y border-soil/10">
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q}>
                <h3>
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    className="flex w-full items-center justify-between gap-6 py-6 text-left text-lg font-medium md:text-xl"
                  >
                    {f.q}
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 28,
                      }}
                      className={`grid size-10 shrink-0 place-items-center rounded-full transition-colors ${
                        isOpen ? "bg-soil text-clay" : "bg-white"
                      }`}
                      aria-hidden
                    >
                      <svg viewBox="0 0 16 16" className="size-4">
                        <path
                          d="M8 3v10M3 8h10"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </motion.span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-2xl pb-6 leading-relaxed text-soil/65">
                        {f.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
