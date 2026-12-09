"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  AnimatedNumber,
  RiseItem,
  Stagger,
  ease,
  press,
} from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import { DEFAULT_SPLIT, PITS } from "@/lib/split";
import { useMonthFx, useMonthName } from "./data";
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

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;

export function Dashboard() {
  const { cur, hidden, setHidden, ready, local, money, short, profile, portfolio, activity } = useDash();
  const split = profile?.split ?? DEFAULT_SPLIT;
  const handle = profile?.handle ?? "";
  const pits = portfolio?.pits;
  const total = portfolio?.totalUsd ?? 0;
  const growing = total - (pits?.spend.usd ?? 0);
  const month = useMonthName();
  const stats = activity?.stats;
  const monthIn = stats?.monthIn ?? 0;
  const monthOut = stats?.monthOut ?? 0;
  const vsLast = stats && stats.lastMonthIn > 0 ? ((monthIn - stats.lastMonthIn) / stats.lastMonthIn) * 100 : null;
  const big = (usd: number) =>
    hidden ? (
      "••••••"
    ) : !ready ? (
      <span className="text-soil/25">—</span>
    ) : (
      <AnimatedNumber
        value={local(usd)}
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
                oware.to/{handle}
                <CopyIconButton
                  text={typeof window === "undefined" ? "" : `${window.location.origin}/pay/${handle}`}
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
            {portfolio?.growing24h != null && (
              <span
                className={`rounded-full bg-white px-3 py-1 text-xs font-medium ${portfolio.growing24h >= 0 ? "text-gain" : "text-loss"}`}
              >
                {pct(portfolio.growing24h)} today
              </span>
            )}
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
                  <span className="font-medium">{split[id]}%</span>
                </div>
                {/* Full amount where it fits, short form (₦1.24M) on phones */}
                <p className="mt-2 truncate text-lg tabular-nums">
                  <span className="sm:hidden">{short(pits?.[id].usd ?? 0)}</span>
                  <span className="hidden sm:inline">{money(pits?.[id].usd ?? 0)}</span>
                </p>
              </div>
            ))}
          </div>
        </RiseItem>
      </Stagger>

      {/* Row 2: spend, received, activity */}
      <Stagger className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" gap={0.07}>
        <RiseItem className={`${card} flex flex-col`}>
          <CardHead icon="bag" title="Spend" right={<Pill>{month ?? "This month"}</Pill>} />
          <SpendRing
            left={pits?.spend.usd ?? 0}
            out={monthOut}
            label={money(pits?.spend.usd ?? 0)}
          />
          <CurrencyMonth cur={cur} />
          <div className="mt-5 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm text-soil/70">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-lime" /> Ready{" "}
              {money(pits?.spend.usd ?? 0)}
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-page ring-1 ring-soil/15" />{" "}
              Cashed out {money(monthOut)}
            </span>
          </div>
        </RiseItem>

        <RiseItem className={`${card} flex flex-col`}>
          <CardHead
            icon="coins"
            title="Received"
            right={<Pill>{stats ? `${stats.monthCount} this month` : "This month"}</Pill>}
          />
          <Link href="/app/received" className="mt-5 block w-fit">
            <p className="text-[2.6rem] leading-none tracking-[-0.03em] tabular-nums">
              {money(monthIn)}
            </p>
          </Link>
          <p className="mt-2 text-sm text-soil/55">
            {vsLast !== null ? (
              <>
                <span className={vsLast >= 0 ? "text-gain" : "text-loss"}>{pct(vsLast)}</span> vs last month
              </>
            ) : monthIn > 0 ? (
              "Your first month on Oware"
            ) : (
              "Nothing yet. Share your link to get paid."
            )}
          </p>
          <div className="mt-6 flex flex-col gap-4">
            {PITS.map((p, i) => {
              const share = split[p.id];
              const lead = p.id === "spend";
              return (
                <div key={p.id}>
                  <div
                    className={`flex justify-between text-sm ${lead ? "text-soil" : "text-soil/50"}`}
                  >
                    <span>{p.name}</span>
                    <span className="tabular-nums">
                      {money((monthIn * share) / 100)}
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
            {activity && activity.rows.length === 0 && (
              <p className="py-10 text-center text-soil/55">
                No activity yet. Payments show up here the moment they land.
              </p>
            )}
            {activity?.rows.slice(0, 4).map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3.5 border-b border-soil/[0.06] py-3.5 last:border-0"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-soil/10 text-sm font-medium">
                  {t.kind === "in" ? (
                    initials(t.title)
                  ) : (
                    <Icon name={t.kind === "out" ? "out" : "coins"} size={17} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate">{t.title}</p>
                  <p className="truncate text-sm text-soil/45">{when(t.at)}</p>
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
                  {money(t.usd)}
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
  const share = left + out > 0 ? left / (left + out) : 0;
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

/** "Today, 11:42" / "Yesterday, 16:20" / "5 Dec, 10:05" in the viewer's time zone. */
export function when(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = (x: Date) => x.toDateString();
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (day(d) === day(now)) return `Today, ${time}`;
  if (day(d) === day(yesterday)) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}`;
}

const CURRENCY_NAME: Record<string, string> = { ngn: "Naira", ghs: "Cedi", kes: "Shilling" };
const shortDay = (day: string) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** PRD DB-3: the local currency against the dollar this month (CoinGecko, or Oware's snapshots). */
function CurrencyMonth({ cur }: { cur: string }) {
  const { data, error } = useMonthFx(cur);
  const name = CURRENCY_NAME[cur] ?? cur.toUpperCase();
  let text: React.ReactNode = "Checking the dollar rate…";
  if (error) text = "Dollar rate history isn't available right now";
  else if (data && data.vsUsdPct === null)
    text = `Tracking ${name.toLowerCase()} vs dollar ${data.from ? `since ${shortDay(data.from.day)}` : "from today"}`;
  else if (data && data.vsUsdPct !== null)
    text = (
      <>
        {name} vs dollar, 30 days:{" "}
        <span className={data.vsUsdPct >= 0 ? "text-gain" : "text-loss"}>{pct(data.vsUsdPct)}</span>
      </>
    );
  return (
    <p className="mx-auto mt-5 flex items-center gap-2 rounded-full border border-soil/10 px-4 py-2 text-center text-sm">
      <Icon name="spark" size={14} />
      <span>{text}</span>
    </p>
  );
}
