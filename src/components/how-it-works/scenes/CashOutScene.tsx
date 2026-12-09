"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ease } from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import { SAMPLE_BANKS, SAMPLE_OFFRAMP_NGN, SAMPLE_USD_NGN } from "@/lib/sample-data";
import { useSceneRun, type SceneProps } from "../runtime";

const WANT = 100_000;
const BANK = SAMPLE_BANKS[0];
const UNDER = (((SAMPLE_USD_NGN - SAMPLE_OFFRAMP_NGN) / SAMPLE_USD_NGN) * 100).toFixed(1);
// Display only: the real plan is worked out in USDC base units (lib/cashout)
const FROM_SPEND = `$${(WANT / SAMPLE_OFFRAMP_NGN).toFixed(2)}`;

const ROWS = [
  { dot: "bg-lime", label: "From Spend", value: FROM_SPEND, muted: false },
  { dot: "bg-soil/25", label: "From Dollars", value: "$0.00", muted: false },
  { dot: "bg-stocks", label: "Stocks and gold", value: "Not touched", muted: true },
];

/** Phases: 0 rates · 1 Fair badge · 2–4 rows · 5 filling · 6 sent. */
const FINAL = 6;

export function CashOutScene({ mode }: SceneProps) {
  const [phase, setPhase] = useState(mode === "done" ? FINAL : 0);
  const buttonRef = useRef<HTMLDivElement>(null);

  useSceneRun(mode === "play", async (r) => {
    await r.wait(700);
    setPhase(1);
    await r.wait(450);
    for (let i = 0; i < ROWS.length; i++) {
      setPhase(2 + i);
      await r.wait(260);
    }
    await r.move(buttonRef.current);
    await r.click();
    setPhase(5);
    await r.wait(800);
    setPhase(FINAL);
  });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between">
        <span className="text-sm text-soil/55">Bank rate for $1</span>
        <motion.span
          className="rounded-full bg-lime/50 px-2.5 py-1 text-xs font-medium"
          initial={false}
          animate={phase >= 1 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          Fair
        </motion.span>
      </div>
      <p className="font-display mt-1 text-[2rem] leading-tight font-medium tracking-[-0.03em] tabular-nums">
        {formatMoney(SAMPLE_OFFRAMP_NGN, "ngn", { decimals: 2 })}
      </p>
      <p className="mt-0.5 text-sm text-soil/55">
        Market rate {formatMoney(SAMPLE_USD_NGN, "ngn", { decimals: 2 })} · {UNDER}% under
      </p>

      <motion.div
        className="mt-6 flex flex-col gap-3 rounded-2xl bg-page p-4 text-sm"
        initial={false}
        animate={{ opacity: phase >= 2 ? 1 : 0 }}
        transition={{ duration: 0.3 }}
      >
        {ROWS.map((row, i) => (
          <motion.div
            key={row.label}
            className="flex items-center justify-between"
            initial={false}
            animate={phase >= 2 + i ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
            transition={{ duration: 0.35, ease }}
          >
            <span className="flex items-center gap-2 text-soil/70">
              <span className={`size-2 rounded-full ${row.dot}`} />
              {row.label}
            </span>
            <span className={`tabular-nums ${row.muted ? "text-soil/45" : ""}`}>
              {row.value}
            </span>
          </motion.div>
        ))}
      </motion.div>

      <div
        ref={buttonRef}
        className="relative mt-auto h-12 overflow-hidden rounded-2xl bg-soil"
      >
        <motion.span
          aria-hidden
          className="absolute inset-0 origin-left bg-lime"
          initial={false}
          animate={{ scaleX: phase >= 5 ? 1 : 0 }}
          transition={{ duration: 0.75, ease }}
        />
        <span
          className={`relative grid h-full place-items-center text-sm font-semibold transition-colors duration-500 ${phase >= 5 ? "text-soil" : "text-clay"}`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={phase >= FINAL ? "sent" : "cash"}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              {phase >= FINAL
                ? `Sent to ${BANK.name} ••${BANK.mask} ✓`
                : `Cash out ${formatMoney(WANT, "ngn")}`}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
}
