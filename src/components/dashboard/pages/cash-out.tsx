"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiseItem, Stagger, ease, press } from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import {
  localToUsdcUnits,
  planCashOut,
  rateLabel,
  sandboxOffRampRate,
  usdcUnitsToLocal,
} from "@/lib/cashout";
import { SAMPLE_BANKS } from "@/lib/sample-data";
import { Icon } from "../icons";
import { useDash, useDisplayName } from "../shell";
import { PageHead, StatusPill, card } from "../ui";

const naira = (n: number) => formatMoney(Math.round(n), "ngn");
const dollars = (units: bigint) =>
  `$${(Number(units) / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function CashOutPage() {
  const { portfolio } = useDash();
  const { name } = useDisplayName();
  // Pit balances as USDC base units (bigint): these are what a cash-out moves
  const SPEND = BigInt(portfolio?.pits.spend.usdc ?? 0);
  const DOLLARS = BigInt(portfolio?.pits.dollars.usdc ?? 0);
  // CA-1: live market rate from CoinGecko; the bank rate is the sandbox quote until a partner is live
  const market = portfolio?.fx.ngn?.perUsd ?? 0;
  const offRamp = sandboxOffRampRate(market);
  const [amount, setAmount] = useState("");
  const [bank, setBank] = useState(SAMPLE_BANKS[0].id);
  const [stage, setStage] = useState<"form" | "sending" | "done">("form");

  const value = Number(amount.replace(/,/g, "")) || 0;
  // The bank pays at the off-ramp rate, so that's what sets how many dollars leave the pits
  const want = localToUsdcUnits(value, offRamp);
  const plan = planCashOut(want, SPEND, DOLLARS);
  const rate = rateLabel(offRamp, market || 1);
  const chosen = SAMPLE_BANKS.find((b) => b.id === bank)!;
  const spendNaira = usdcUnitsToLocal(SPEND, offRamp);
  const maxNaira = usdcUnitsToLocal(SPEND + DOLLARS, offRamp);

  function confirm() {
    setStage("sending");
    setTimeout(() => setStage("done"), 1400);
  }

  if (stage === "done") {
    return (
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease }}
        className={`${card} mx-auto flex w-full max-w-xl flex-col items-center py-14 text-center`}
      >
        <motion.span
          initial={{ scale: 0.5 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 22 }}
          className="grid size-20 place-items-center rounded-full bg-lime"
        >
          <Icon name="check" size={34} />
        </motion.span>
        <h1 className="mt-6 text-3xl tracking-[-0.02em]">
          {naira(value)} is on its way
        </h1>
        <p className="mt-2 text-soil/55">
          To {chosen.name} ••{chosen.mask}. It usually arrives within a few
          minutes.
        </p>
        <motion.button
          {...press}
          onClick={() => {
            setAmount("");
            setStage("form");
          }}
          className="mt-8 h-12 rounded-full bg-board px-8 font-medium text-clay"
        >
          Done
        </motion.button>
      </motion.section>
    );
  }

  return (
    <>
      <PageHead
        title="Cash out"
        sub="Naira to your bank. We take it from Spend first, then Dollars. Stocks and gold stay invested."
      />

      <Stagger className="grid gap-5 lg:grid-cols-[1.3fr_1fr]" gap={0.07}>
        <RiseItem className={`${card} flex flex-col gap-7`}>
          <label className="flex flex-col gap-2">
            <span className="text-sm text-soil/55">How much do you want?</span>
            <span className="flex items-center gap-2 rounded-3xl bg-page px-5 focus-within:ring-2 focus-within:ring-lime">
              <span className="text-4xl text-soil/45">₦</span>
              <input
                inputMode="decimal"
                autoFocus
                value={amount}
                onChange={(e) =>
                  setAmount(e.target.value.replace(/[^\d.,]/g, ""))
                }
                placeholder="0"
                className="h-24 w-full bg-transparent text-[3.25rem] tracking-[-0.03em] outline-none placeholder:text-soil/25"
              />
            </span>
          </label>

          <div className="flex flex-wrap gap-2">
            {[50_000, 100_000].map((n) => (
              <motion.button
                {...press}
                key={n}
                onClick={() => setAmount(n.toLocaleString("en-US"))}
                className="rounded-full border border-soil/10 px-4 py-2 text-[15px]"
              >
                {naira(n)}
              </motion.button>
            ))}
            <motion.button
              {...press}
              onClick={() =>
                setAmount(Math.floor(spendNaira).toLocaleString("en-US"))
              }
              className="rounded-full border border-soil/10 px-4 py-2 text-[15px]"
            >
              All of Spend · {naira(spendNaira)}
            </motion.button>
          </div>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-2.5 text-sm text-soil/55">Send it to</legend>
            {SAMPLE_BANKS.map((b) => {
              const active = b.id === bank;
              return (
                <label
                  key={b.id}
                  className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 transition-colors ${
                    active
                      ? "border-board bg-page"
                      : "border-soil/10 hover:bg-page"
                  }`}
                >
                  <input
                    type="radio"
                    name="bank"
                    value={b.id}
                    checked={active}
                    onChange={() => setBank(b.id)}
                    className="sr-only"
                  />
                  <span className="grid size-11 place-items-center rounded-full bg-board text-sm font-medium text-lime">
                    {b.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="flex-1">
                    {b.name} ••{b.mask}
                    <span className="block text-sm text-soil/45">
                      {name} · sandbox account
                    </span>
                  </span>
                  <span
                    className={`grid size-6 place-items-center rounded-full border ${
                      active
                        ? "border-board bg-board text-lime"
                        : "border-soil/20"
                    }`}
                  >
                    {active && <Icon name="check" size={13} />}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </RiseItem>

        <RiseItem className={`${card} flex flex-col`}>
          <h2 className="text-[1.375rem] tracking-[-0.01em]">Summary</h2>

          {/* CA-1: off-ramp rate beside the market rate */}
          <div className="mt-5 rounded-3xl bg-page p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-soil/55">Bank rate for $1</span>
              <StatusPill tone={rate.fair ? "good" : "wait"}>
                {rate.text}
              </StatusPill>
            </div>
            <p className="mt-1.5 text-2xl tracking-[-0.02em] tabular-nums">
              {market ? formatMoney(offRamp, "ngn", { decimals: 2 }) : "—"}
            </p>
            <p className="mt-1 text-sm text-soil/55">
              Market rate {market ? formatMoney(market, "ngn", { decimals: 2 }) : "—"}{" "}
              ·{" "}
              {rate.gapPct <= 0
                ? "at or above market"
                : `${rate.gapPct.toFixed(1)}% under`}
            </p>
          </div>

          {/* CA-2: Spend first, then Dollars */}
          <div className="mt-5 flex flex-col gap-3 text-[15px]">
            <Row
              label="From Spend"
              value={plan.ok ? dollars(plan.fromSpend) : "—"}
              dot="bg-lime"
            />
            <Row
              label="From Dollars"
              value={plan.ok ? dollars(plan.fromDollars) : "—"}
              dot="bg-soil/25"
            />
            <Row
              label="Stocks and gold"
              value="Not touched"
              dot="bg-stocks"
              muted
            />
          </div>

          <div className="mt-5 border-t border-soil/[0.06] pt-5">
            <span className="text-sm text-soil/55">You receive</span>
            <p className="mt-1 text-[2.25rem] leading-none tracking-[-0.03em] tabular-nums">
              {naira(value)}
            </p>
            <p className="mt-1.5 text-sm text-soil/55">
              In {chosen.name} ••{chosen.mask}
            </p>
          </div>

          <div className="mt-auto pt-6">
            <AnimatePresence mode="wait" initial={false}>
              {!plan.ok && value > 0 && (
                <motion.p
                  key="err"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-3 text-sm text-loss"
                  role="alert"
                >
                  {plan.reason} You can cash out up to {naira(maxNaira)}.
                </motion.p>
              )}
            </AnimatePresence>
            <motion.button
              {...press}
              disabled={!plan.ok || stage === "sending"}
              onClick={confirm}
              className="h-14 w-full rounded-full bg-lime font-medium disabled:cursor-not-allowed disabled:bg-page disabled:text-soil/40"
            >
              {stage === "sending"
                ? "Sending…"
                : value > 0
                  ? `Cash out ${naira(value)}`
                  : "Enter an amount"}
            </motion.button>
            <p className="mt-3 text-center text-xs text-soil/45">
              Sandbox for now: the bank rate is simulated and no real money moves yet.
            </p>
          </div>
        </RiseItem>
      </Stagger>
    </>
  );
}

function Row({
  label,
  value,
  dot,
  muted,
}: {
  label: string;
  value: string;
  dot: string;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2.5 text-soil/70">
        <span className={`size-2.5 rounded-full ${dot}`} />
        {label}
      </span>
      <span className={`tabular-nums ${muted ? "text-soil/45" : ""}`}>
        {value}
      </span>
    </div>
  );
}
