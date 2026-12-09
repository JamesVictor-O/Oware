"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { AnimatedNumber, ease } from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import { SAMPLE_INVOICE } from "@/lib/sample-data";
import { DEFAULT_SPLIT, PITS, type PitId } from "@/lib/split";
import { useSceneRun, type SceneProps } from "../runtime";

const FILL: Record<PitId, string> = {
  spend: "bg-lime",
  dollars: "bg-soil/25",
  stocks: "bg-stocks",
  gold: "bg-gold",
};
const SHARE = PITS.map((p) => ({
  ...p,
  pct: DEFAULT_SPLIT[p.id],
  ngn: (SAMPLE_INVOICE.amountNgn * DEFAULT_SPLIT[p.id]) / 100,
}));
const SPEND = SHARE.find((p) => p.id === "spend")!.ngn;
const ngn = (n: number) => formatMoney(Math.round(n), "ngn");

/** Phases: 0 waiting · 1 landed · 2–5 pits fill in turn · 6 stocks wait note. */
const FINAL = 2 + SHARE.length;

export function SownScene({ mode }: SceneProps) {
  const [phase, setPhase] = useState(mode === "done" ? FINAL : 0);

  useSceneRun(mode === "play", async (r) => {
    void r.rest().catch(() => {});
    await r.wait(500);
    await r.sow(1);
    setPhase(1);
    await r.wait(550);
    for (let i = 0; i < SHARE.length; i++) {
      setPhase(2 + i);
      await r.wait(300);
    }
    await r.wait(350);
    setPhase(FINAL);
  });

  return (
    <div className="flex h-full flex-col">
      <p className="text-sm text-soil/55">Your pay landed</p>
      <motion.p
        className="font-display mt-1 text-[1.75rem] leading-[1.1] font-medium tracking-[-0.02em]"
        initial={false}
        animate={{ opacity: phase >= 1 ? 1 : 0.35 }}
        transition={{ duration: 0.3 }}
      >
        <AnimatedNumber
          value={phase >= 1 ? SPEND : 0}
          format={ngn}
          duration={0.9}
          className="tabular-nums"
        />{" "}
        is ready to spend.
      </motion.p>

      <div className="mt-6 flex flex-col gap-4">
        {SHARE.map((p, i) => {
          const filled = phase >= 2 + i;
          return (
            <div key={p.id}>
              <div className="flex justify-between text-sm">
                <span>{p.name}</span>
                <AnimatedNumber
                  value={filled ? p.ngn : 0}
                  format={ngn}
                  duration={0.7}
                  className="text-soil/60 tabular-nums"
                />
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-page">
                <motion.div
                  className={`h-full w-full origin-left rounded-full ${FILL[p.id]}`}
                  initial={false}
                  animate={{ scaleX: filled ? p.pct / 100 : 0 }}
                  transition={{ duration: 0.7, ease }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <motion.p
        className="mt-auto rounded-xl bg-gold/20 px-3 py-2.5 text-xs leading-snug"
        initial={false}
        animate={phase >= FINAL ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.4, ease }}
      >
        Waiting for a fair price. US market opens 2:30pm Lagos.
      </motion.p>
    </div>
  );
}
