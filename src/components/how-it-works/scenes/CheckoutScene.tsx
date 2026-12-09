"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { LogoMark } from "@/components/brand/logo";
import { TokenLogo } from "@/components/dashboard/ui";
import { formatMoney } from "@/lib/currencies";
import { SAMPLE_INVOICE, SAMPLE_PAYER_TOKENS, SAMPLE_USER } from "@/lib/sample-data";
import { useSceneRun, type SceneProps } from "../runtime";

const ROW = 44; // px, every token row is exactly this tall
const BONK = SAMPLE_PAYER_TOKENS.findIndex((t) => t.symbol === "BONK");
const RISKY = SAMPLE_PAYER_TOKENS.findIndex((t) => !t.ok);
const FIRST = SAMPLE_USER.name.split(" ")[0];
const LOCK = 30;

type Pay = "idle" | "confirm" | "paid";

export function CheckoutScene({ mode }: SceneProps) {
  const done = mode === "done";
  const [pick, setPick] = useState<number | null>(done ? BONK : null);
  const [refused, setRefused] = useState(done);
  const [lock, setLock] = useState(LOCK - 2);
  const [pay, setPay] = useState<Pay>(done ? "paid" : "idle");
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const payRef = useRef<HTMLDivElement>(null);

  useSceneRun(mode === "play", async (r) => {
    await r.wait(650);
    await r.move(rowRefs.current[RISKY]);
    await r.click();
    setPick(RISKY);
    setRefused(true);
    await r.play(
      animate(
        "[data-risky]",
        { x: [0, -7, 7, -5, 5, -2, 0] },
        { duration: 0.45, ease: "easeInOut" },
      ),
    );
    await r.wait(400);
    await r.move(rowRefs.current[BONK]);
    await r.click();
    setPick(BONK);
    setLock(LOCK);
    // The price lock ticks down on its own while the cursor moves on
    void (async () => {
      await r.wait(1000);
      setLock(LOCK - 1);
      await r.wait(1000);
      setLock(LOCK - 2);
    })().catch(() => {});
    await r.wait(250);
    await r.move(payRef.current);
    await r.click();
    setPay("confirm");
    await r.wait(950);
    setPay("paid");
  });

  const chosen = pick === BONK;
  const label =
    pay === "paid"
      ? "Paid ✓"
      : pay === "confirm"
        ? "Confirm in your wallet…"
        : chosen
          ? "Pay with BONK"
          : "Choose a token";

  return (
    <div ref={scope} className="flex h-full flex-col">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-medium">
          <LogoMark size={20} /> oware pay
        </span>
        <span className="text-soil/50">Secured on Solana</span>
      </div>

      <p className="mt-4 text-sm text-soil/55">You pay</p>
      <p className="font-display text-[2rem] leading-tight font-medium tracking-[-0.03em]">
        {SAMPLE_INVOICE.payerAmount}
      </p>
      <p className="text-sm text-soil/55">
        {FIRST} receives exactly {formatMoney(SAMPLE_INVOICE.amountNgn, "ngn")}
      </p>

      <ul className="relative mt-3 text-sm">
        <motion.span
          aria-hidden
          className={`absolute inset-x-0 top-0 rounded-xl ring-[1.5px] ${pick === RISKY ? "bg-loss/5 ring-loss/60" : "bg-lime/25 ring-soil"}`}
          style={{ height: ROW }}
          initial={false}
          animate={{ y: (pick ?? 0) * ROW, opacity: pick === null ? 0 : 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        />
        {SAMPLE_PAYER_TOKENS.map((t, i) => {
          const risky = i === RISKY;
          return (
            <li
              key={t.symbol}
              ref={(el) => {
                rowRefs.current[i] = el;
              }}
              data-risky={risky || undefined}
              className="relative flex items-center gap-3 px-3"
              style={{ height: ROW }}
            >
              <TokenLogo symbol={t.symbol} size={22} />
              <span className={`flex-1 ${risky && refused ? "text-soil/40 line-through" : ""}`}>
                {t.symbol}
              </span>
              <span className={`tabular-nums ${risky && refused ? "text-loss" : "text-soil/60"}`}>
                {risky ? (refused ? "Not accepted" : "910K MOONCAT") : t.amount}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="h-8 pt-1.5 pl-3">
        <motion.p
          className="origin-top text-xs leading-snug text-loss"
          initial={false}
          animate={refused ? { opacity: 1, scaleY: 1, y: 0 } : { opacity: 0, scaleY: 0.6, y: -4 }}
          transition={{ duration: 0.3 }}
        >
          Not accepted: 3 wallets hold 71% of it.
        </motion.p>
      </div>

      <div ref={payRef} className="relative mt-auto h-12 overflow-hidden rounded-2xl bg-page">
        <motion.span
          aria-hidden
          className="absolute inset-0 bg-lime"
          initial={false}
          animate={{ opacity: chosen ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />
        <span className="relative flex h-full items-center justify-between pr-2 pl-5 text-sm font-semibold">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={label}
              className={chosen ? "" : "text-soil/45"}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              {label}
            </motion.span>
          </AnimatePresence>
          <motion.span
            initial={false}
            animate={{ opacity: chosen && pay !== "paid" ? 1 : 0 }}
            transition={{ duration: 0.25 }}
          >
            <LockRing seconds={lock} />
          </motion.span>
        </span>
      </div>
    </div>
  );
}

/** Price lock: the ring empties as the 30 seconds run down. */
function LockRing({ seconds }: { seconds: number }) {
  return (
    <span className="relative grid size-9 place-items-center rounded-full bg-soil text-[10px] font-semibold text-clay tabular-nums">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
        <motion.circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          className="stroke-lime"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: seconds / LOCK }}
          transition={{ duration: 1, ease: "linear" }}
        />
      </svg>
      {seconds}s
    </span>
  );
}
