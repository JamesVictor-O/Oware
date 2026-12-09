"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AnimatedNumber,
  RiseItem,
  Stagger,
  ease,
  press,
} from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import { DEFAULT_SPLIT, PITS } from "@/lib/split";
import { SAMPLE_ACTIVITY, SAMPLE_PITS, SAMPLE_USER } from "@/lib/sample-data";
import { Icon } from "./icons";
import { useDash } from "./shell";
import {
  CardHead,
  CopyIconButton,
  CurrencySwitch,
  Pill,
  card,
  initials,
} from "./ui";

/* Sample month figures until payments come from the database */
const RECEIVED_THIS_MONTH = 560_000;
const RECEIVED_GOAL = 800_000;
const CASHED_OUT_THIS_MONTH = 45_000;
const PENDING_CASH_OUT = 60_000;

export function Dashboard() {
  const { cur, hidden, setHidden, local, money, short } = useDash();
  const total = Object.values(SAMPLE_PITS).reduce((s, p) => s + p.ngn, 0);
  const growing = total - SAMPLE_PITS.spend.ngn;
  const big = (ngn: number) =>
    hidden ? (
      "••••••"
    ) : (
      <AnimatedNumber
        value={local(ngn)}
        swapKey={cur}
        format={(n) => formatMoney(Math.round(n), cur)}
      />
    );

  return (
    <>
      {/* Row 1: balance + growing */}
      <Stagger className="grid gap-5 lg:grid-cols-[1.4fr_1fr]" gap={0.07}>
        <RiseItem className={`${card} flex flex-col gap-8 sm:gap-10`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <CurrencySwitch />
            <div className="sm:text-right">
              <p className="text-sm text-soil/55">Your payment link</p>
              <div className="mt-1 flex items-center gap-2 text-lg tracking-[-0.01em] sm:justify-end sm:text-xl">
                oware.to/{SAMPLE_USER.handle}
                <CopyIconButton
                  text={`https://oware.to/${SAMPLE_USER.handle}`}
                  label="Copy payment link"
                />
              </div>
            </div>
          </div>

          <div>
            <p className="text-[15px] text-muted">All your money</p>
            <div className="mt-2 flex items-center gap-3 sm:gap-4">
              <p className="min-w-0 text-[clamp(2.4rem,11vw,4.75rem)] leading-none font-normal tracking-[-0.03em] tabular-nums">
                {big(total)}
              </p>
              <motion.button
                {...press}
                onClick={() => setHidden((h) => !h)}
                aria-label={hidden ? "Show amounts" : "Hide amounts"}
                aria-pressed={hidden}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-page text-soil/70"
              >
                <Icon name={hidden ? "eyeOff" : "eye"} size={18} />
              </motion.button>
            </div>
          </div>

          <div className="flex items-end justify-between gap-4">
            <div className="grid flex-1 grid-cols-2 items-center gap-2.5 sm:flex sm:flex-none sm:flex-wrap">
              <motion.div {...press}>
                <Link
                  href="/app/cash-out"
                  className="flex h-12 items-center justify-center gap-2 rounded-full bg-board px-4 font-medium text-clay sm:px-5"
                >
                  <Icon name="out" size={18} />
                  Cash out
                </Link>
              </motion.div>
              <motion.div {...press}>
                <Link
                  href="/app/links"
                  className="flex h-12 items-center justify-center gap-2 rounded-full border border-soil/80 px-4 font-medium sm:px-5"
                >
                  <Icon name="in" size={18} />
                  <span className="sm:hidden">Request</span>
                  <span className="hidden sm:inline">Request payment</span>
                </Link>
              </motion.div>
              <Link
                href="/app/activity"
                aria-label="All activity"
                className="hidden size-10 place-items-center rounded-full text-soil/70 sm:grid"
              >
                <Icon name="more" />
              </Link>
            </div>
            <motion.div
              {...press}
              whileHover={{ rotate: 45 }}
              className="hidden sm:block"
            >
              <Link
                href="/app/links#new"
                aria-label="New payment link"
                className="grid size-20 place-items-center rounded-full bg-lime text-soil lg:size-24"
              >
                <Icon name="out" size={34} />
              </Link>
            </motion.div>
          </div>
        </RiseItem>

        <RiseItem className="relative flex min-w-0 flex-col overflow-hidden rounded-card bg-lime p-5 sm:p-6 lg:p-7">
          <motion.svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute -top-6 right-2 size-64 text-soil/[0.07]"
            initial={{ rotate: -20, scale: 0.8, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            transition={{ duration: 1, ease }}
            aria-hidden
          >
            <path
              fill="currentColor"
              d="M12 2c.8 6 3.6 8.8 10 10-6.4 1.2-9.2 4-10 10-.8-6-3.6-8.8-10-10 6.4-1.2 9.2-4 10-10z"
            />
          </motion.svg>

          <div className="relative flex items-center justify-between">
            <span className="flex items-center gap-3 rounded-full bg-board py-1.5 pr-1.5 pl-5 text-sm font-medium tracking-[0.08em] text-clay">
              GROWING
              <span className="grid size-8 place-items-center rounded-full bg-lime text-board">
                <Icon name="spark" size={16} />
              </span>
            </span>
            <Link
              href="/app/pits"
              aria-label="Open pits"
              className="grid size-11 place-items-center rounded-full bg-white/40"
            >
              <Icon name="more" />
            </Link>
          </div>

          <p className="relative mt-8 text-[15px] text-soil/75">
            Kept for later
          </p>
          <div className="relative mt-2 flex flex-wrap items-center gap-3">
            <p className="text-[clamp(2.25rem,4vw,3.25rem)] leading-none tracking-[-0.03em] tabular-nums">
              {big(growing)}
            </p>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-gain">
              +9.2% since June
            </span>
          </div>

          <div className="relative mt-auto grid grid-cols-3 gap-2 pt-7 sm:gap-2.5 sm:pt-8">
            {(["dollars", "stocks", "gold"] as const).map((id) => (
              <div
                key={id}
                className="min-w-0 rounded-2xl bg-white/35 p-3 sm:p-3.5"
              >
                <div className="flex items-center justify-between gap-1 text-xs text-soil/70">
                  <span className="truncate">
                    {PITS.find((p) => p.id === id)!.name}
                  </span>
                  <span className="font-medium">{DEFAULT_SPLIT[id]}%</span>
                </div>
                {/* Full amount where it fits, short form (₦1.24M) on phones */}
                <p className="mt-2 truncate text-lg tabular-nums">
                  <span className="sm:hidden">
                    {short(SAMPLE_PITS[id].ngn)}
                  </span>
                  <span className="hidden sm:inline">
                    {money(SAMPLE_PITS[id].ngn)}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </RiseItem>
      </Stagger>

      {/* Row 2: spend, received, activity */}
      <Stagger className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" gap={0.07}>
        <RiseItem className={`${card} flex flex-col`}>
          <CardHead icon="bag" title="Spend" right={<Pill>December</Pill>} />
          <SpendRing
            left={SAMPLE_PITS.spend.ngn}
            out={CASHED_OUT_THIS_MONTH}
            label={money(SAMPLE_PITS.spend.ngn)}
          />
          <p className="mx-auto mt-5 flex items-center gap-2 rounded-full border border-soil/10 px-4 py-2 text-sm">
            <Icon name="spark" size={14} />
            Cash-outs are down <span className="text-gain">8.4%</span>
          </p>
          <div className="mt-5 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm text-soil/70">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-lime" /> Ready{" "}
              {money(SAMPLE_PITS.spend.ngn)}
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-page ring-1 ring-soil/15" />{" "}
              Cashed out {money(CASHED_OUT_THIS_MONTH)}
            </span>
          </div>
        </RiseItem>

        <RiseItem className={`${card} flex flex-col`}>
          <CardHead
            icon="coins"
            title="Received"
            right={
              <div className="flex flex-col items-end gap-1.5">
                <span className="flex items-center gap-1.5 text-lg">
                  <Icon name="target" size={18} />
                  {money(RECEIVED_GOAL)}
                </span>
                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-page">
                  <motion.span
                    className="block h-full rounded-full bg-gold"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${(RECEIVED_THIS_MONTH / RECEIVED_GOAL) * 100}%`,
                    }}
                    transition={{ duration: 0.9, delay: 0.4, ease }}
                  />
                </span>
              </div>
            }
          />
          <Link href="/app/received" className="mt-5 block w-fit">
            <p className="text-[2.6rem] leading-none tracking-[-0.03em] tabular-nums">
              {money(RECEIVED_THIS_MONTH)}
            </p>
          </Link>
          <p className="mt-2 text-sm text-soil/55">
            <span className="text-gain">+18%</span> vs last month
          </p>
          <div className="mt-6 flex flex-col gap-4">
            {PITS.map((p, i) => {
              const share = DEFAULT_SPLIT[p.id];
              const lead = p.id === "spend";
              return (
                <div key={p.id}>
                  <div
                    className={`flex justify-between text-sm ${lead ? "text-soil" : "text-soil/50"}`}
                  >
                    <span>{p.name}</span>
                    <span className="tabular-nums">
                      {money((RECEIVED_THIS_MONTH * share) / 100)}
                    </span>
                  </div>
                  <div className="relative mt-2 h-2.5 rounded-full bg-page">
                    <motion.div
                      className={`absolute inset-y-0 left-0 rounded-full ${lead ? "bg-lime" : "bg-soil/15"}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${share}%` }}
                      transition={{
                        duration: 0.8,
                        delay: 0.3 + i * 0.07,
                        ease,
                      }}
                    >
                      {lead && (
                        <span className="absolute top-1/2 -right-5 -translate-y-1/2 rounded-full bg-board px-2.5 py-1 text-xs font-medium text-lime">
                          {share}%
                        </span>
                      )}
                    </motion.div>
                  </div>
                </div>
              );
            })}
          </div>
        </RiseItem>

        <RiseItem
          className={`${card} flex flex-col md:col-span-2 xl:col-span-1`}
        >
          <CardHead
            icon="receipt"
            title="Activity"
            right={
              <Link
                href="/app/activity"
                aria-label="All activity"
                className="grid size-11 place-items-center rounded-full border border-soil/10"
              >
                <Icon name="more" />
              </Link>
            }
          />
          <div className="mt-4 flex flex-col">
            <PendingCashOut amount={money(PENDING_CASH_OUT)} />
            {SAMPLE_ACTIVITY.slice(0, 4).map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3.5 border-b border-soil/[0.06] py-3.5 last:border-0"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-soil/10 text-sm font-medium">
                  {t.kind === "in" ? (
                    initials(t.who)
                  ) : (
                    <Icon name={t.kind === "out" ? "out" : "coins"} size={17} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate">{t.who}</p>
                  <p className="truncate text-sm text-soil/45">
                    {t.day}, {t.when}
                  </p>
                </div>
                <p
                  className={`shrink-0 tabular-nums ${
                    t.kind === "in"
                      ? "text-gain"
                      : t.kind === "out"
                        ? "text-loss"
                        : "text-soil/70"
                  }`}
                >
                  {t.kind === "in" ? "+" : t.kind === "out" ? "−" : ""}
                  {money(t.ngn)}
                </p>
              </div>
            ))}
          </div>
        </RiseItem>
      </Stagger>
    </>
  );
}

/** Ring: lime is what's left to spend, grey is what's been cashed out this month. */
function SpendRing({
  left,
  out,
  label,
}: {
  left: number;
  out: number;
  label: string;
}) {
  const share = left / (left + out);
  return (
    <div className="relative mx-auto mt-6 size-48">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="var(--color-page)"
          strokeWidth="9"
          strokeDasharray="6 4"
        />
        <motion.circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="var(--color-lime)"
          strokeWidth="9"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: share }}
          transition={{ duration: 1.1, delay: 0.3, ease }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="text-[1.6rem] leading-none tracking-[-0.02em] tabular-nums">
          {label}
        </p>
        <p className="mt-1.5 text-sm text-soil/55">ready to cash out</p>
      </div>
    </div>
  );
}

/** A cash-out waiting for the user's OK, highlighted at the top of activity. */
function PendingCashOut({ amount }: { amount: string }) {
  const [state, setState] = useState<"waiting" | "confirmed" | "cancelled">(
    "waiting",
  );
  return (
    <AnimatePresence initial={false}>
      {state !== "cancelled" && (
        <motion.div
          layout
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3, ease }}
          className="overflow-hidden"
        >
          <div className="mb-1 flex items-center gap-3.5 rounded-3xl border border-gold/40 p-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-page">
              <Icon name="out" size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate">Cash out {amount} to GTBank</p>
              <p
                className={`text-sm ${state === "confirmed" ? "text-gain" : "text-gold"}`}
              >
                {state === "confirmed"
                  ? "Confirmed · on its way"
                  : "Waiting for you to confirm"}
              </p>
            </div>
            {state === "waiting" && (
              <div className="flex gap-2">
                <motion.button
                  {...press}
                  onClick={() => setState("confirmed")}
                  aria-label="Confirm cash out"
                  className="grid size-10 place-items-center rounded-full bg-lime"
                >
                  <Icon name="check" size={18} />
                </motion.button>
                <motion.button
                  {...press}
                  onClick={() => setState("cancelled")}
                  aria-label="Cancel cash out"
                  className="grid size-10 place-items-center rounded-full border border-soil/10"
                >
                  <Icon name="close" size={16} />
                </motion.button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
