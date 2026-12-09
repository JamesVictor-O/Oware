"use client";

import { motion } from "motion/react";
import { AnimatedNumber } from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import { PITS, SPLIT_MIN, rebalance, type PitId, type SplitRule } from "@/lib/split";
import { Button, ErrorLine, StepHead } from "./ui";

export const PIT_BG: Record<PitId, string> = {
  spend: "bg-lime",
  dollars: "bg-clay",
  stocks: "bg-stocks",
  gold: "bg-gold",
};
const PIT_ACCENT: Record<PitId, string> = {
  spend: "accent-lime",
  dollars: "accent-clay",
  stocks: "accent-stocks",
  gold: "accent-gold",
};

/** A round "every X you receive" figure per currency. */
const SAMPLE: Record<string, number> = { ngn: 100_000, ghs: 1_000, kes: 10_000 };

export function SplitStep({
  split,
  currency,
  onSplit,
  onNext,
  busy,
  error,
}: {
  split: SplitRule;
  currency: string;
  onSplit: (s: SplitRule) => void;
  onNext: () => void;
  busy: boolean;
  error: string | null;
}) {
  const sample = SAMPLE[currency] ?? 100_000;
  const fmt = (n: number) => formatMoney(n, currency);

  return (
    <div className="flex flex-col gap-6">
      <StepHead title="How should we sow each payment?" sub="Change it any time. Spend always keeps at least 10%." />

      <div className="rounded-3xl bg-soil p-5 ring-1 ring-line">
        <p className="text-sm text-muted-light">Of every {fmt(sample)} you receive:</p>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
          {PITS.map((p) => (
            <motion.span key={p.id} className={PIT_BG[p.id]} animate={{ width: `${split[p.id]}%` }} transition={{ type: "spring", stiffness: 300, damping: 34 }} />
          ))}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {PITS.map((p) => (
            <div key={p.id} className="flex flex-col">
              <dt className="flex items-center gap-2 text-xs text-muted-light">
                <span className={`size-2 rounded-full ${PIT_BG[p.id]}`} /> {p.name}
              </dt>
              <dd className="font-display text-lg font-bold tabular-nums">
                <AnimatedNumber value={(sample * split[p.id]) / 100} format={fmt} duration={0.35} />
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-4">
        {PITS.map((p) => (
          <label key={p.id} className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between text-sm">
              <span className="font-medium">
                {p.name} <span className="font-normal text-muted-light">· {p.hint}</span>
              </span>
              <span className="font-display font-bold tabular-nums">{split[p.id]}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={split[p.id]}
              aria-valuetext={`${split[p.id]} percent`}
              onChange={(e) => onSplit(rebalance(split, p.id, Math.max(Number(e.target.value), SPLIT_MIN[p.id])))}
              className={`h-6 w-full cursor-pointer ${PIT_ACCENT[p.id]}`}
            />
          </label>
        ))}
      </div>

      <ErrorLine message={error} />
      <Button onClick={onNext} busy={busy}>
        Continue
      </Button>
    </div>
  );
}
