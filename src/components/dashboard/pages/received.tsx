"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiseItem, Stagger, ease } from "@/components/motion";
import { DEFAULT_SPLIT, PITS, type SplitRule } from "@/lib/split";
import { when } from "../dashboard";
import { useMonthName } from "../data";
import { Icon } from "../icons";
import { useDash } from "../shell";
import {
  CardHead,
  CurrencySwitch,
  PageHead,
  StatusPill,
  TokenLogo,
  card,
  initials,
} from "../ui";
import { PIT_DOT } from "./pits";

export function ReceivedPage() {
  const { money, activity, profile } = useDash();
  const [open, setOpen] = useState<string | null>(null);
  const payments = (activity?.rows ?? [])
    .filter((r) => r.kind === "in")
    .map((r) => ({
      id: r.id,
      from: r.title,
      paid: r.detail,
      token: r.token ?? "USDC",
      usd: r.usd,
      when: when(r.at),
      stocksWaiting: r.stocksWaiting,
      split: (r.split as SplitRule | null) ?? profile?.split ?? DEFAULT_SPLIT,
    }));
  const month = useMonthName();
  const stats = activity?.stats;
  const monthIn = stats?.monthIn ?? 0;
  const vsLast = stats && stats.lastMonthIn > 0 ? ((monthIn - stats.lastMonthIn) / stats.lastMonthIn) * 100 : null;

  const total = payments.reduce((s, r) => s + r.usd, 0);
  const byToken = Object.entries(
    payments.reduce<Record<string, number>>(
      (acc, r) => ({ ...acc, [r.token]: (acc[r.token] ?? 0) + r.usd }),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHead
        title="Received"
        sub="Every payment from your clients, and how it was sown into your pits."
        right={<CurrencySwitch />}
      />

      <Stagger className="grid gap-5 md:grid-cols-3" gap={0.06}>
        <RiseItem className="min-w-0 rounded-card bg-lime p-5 sm:p-6 lg:p-7">
          <p className="text-[15px] text-soil/70">
            {month ? `Since 1 ${month}` : "This month"}
          </p>
          <p className="mt-3 text-[2.6rem] leading-none tracking-[-0.03em] tabular-nums">
            {money(monthIn)}
          </p>
          <p className="mt-2 text-sm text-soil/70">
            {vsLast !== null ? (
              <>
                <span className={vsLast >= 0 ? "text-gain" : "text-loss"}>
                  {vsLast >= 0 ? "+" : "−"}
                  {Math.abs(vsLast).toFixed(0)}%
                </span>{" "}
                vs last month
              </>
            ) : (
              "Nothing from last month to compare yet"
            )}
          </p>
        </RiseItem>
        <RiseItem className={card}>
          <p className="text-[15px] text-soil/55">Payments</p>
          <p className="mt-3 text-[2.6rem] leading-none tracking-[-0.03em] tabular-nums">
            {payments.length}
          </p>
          <p className="mt-2 text-sm text-soil/55">
            {payments.length ? `About ${money(total / payments.length)} each` : "Your first one is a link away"}
          </p>
        </RiseItem>
        <RiseItem className={card}>
          <p className="text-[15px] text-soil/55">Clients paid with</p>
          <div className="mt-4 flex flex-col gap-2.5">
            {byToken.length === 0 && <p className="text-sm text-soil/45">Shows once clients pay you.</p>}
            {byToken.map(([token, usd]) => (
              <div key={token} className="flex items-center gap-3 text-sm">
                <TokenLogo symbol={token} size={22} />
                <span className="w-12">{token}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-page">
                  <motion.span
                    className="block h-full rounded-full bg-board"
                    initial={{ width: 0 }}
                    animate={{ width: `${(usd / total) * 100}%` }}
                    transition={{ duration: 0.8, delay: 0.3, ease }}
                  />
                </span>
                <span className="w-24 text-right tabular-nums text-soil/60">
                  {money(usd)}
                </span>
              </div>
            ))}
          </div>
        </RiseItem>
      </Stagger>

      <Stagger>
        <RiseItem className={card}>
          <CardHead icon="coins" title="Payments" />
          {activity && payments.length === 0 && (
            <p className="py-12 text-center text-soil/55">
              No payments yet. Share your link, and each payment appears here with how it was sown.
            </p>
          )}
          <ul className="mt-4 flex flex-col">
            {payments.map((r) => {
              const isOpen = open === r.id;
              return (
                <li
                  key={r.id}
                  className="border-b border-soil/[0.06] last:border-0"
                >
                  <button
                    onClick={() => setOpen(isOpen ? null : r.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-3.5 px-1 py-4 text-left"
                  >
                    <span className="relative grid size-12 shrink-0 place-items-center rounded-full border border-soil/10 text-sm font-medium">
                      {initials(r.from)}
                      <span className="absolute -right-1 -bottom-1 rounded-full ring-2 ring-white">
                        <TokenLogo symbol={r.token} size={20} />
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{r.from}</p>
                      <p className="truncate text-sm text-soil/45">
                        {r.paid ?? `Paid in ${r.token}`} · {r.when}
                      </p>
                    </div>
                    <p className="shrink-0 text-base text-gain tabular-nums sm:text-lg">
                      +{money(r.usd)}
                    </p>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      className="text-soil/40"
                    >
                      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                        <path
                          d="M4 6l4 4 4-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease }}
                        className="overflow-hidden"
                      >
                        <div className="mb-4 grid grid-cols-2 gap-2 rounded-3xl bg-page p-3 sm:grid-cols-4 sm:gap-2.5 sm:p-4">
                          {PITS.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-2xl bg-white px-4 py-3"
                            >
                              <span className="flex items-center gap-2 text-sm text-soil/60">
                                <span
                                  className={`size-2.5 rounded-full ${PIT_DOT[p.id]}`}
                                />
                                {p.name} · {r.split[p.id]}%
                              </span>
                              <p className="mt-1.5 text-lg tabular-nums">
                                {money((r.usd * r.split[p.id]) / 100)}
                              </p>
                              {p.id === "stocks" && r.stocksWaiting && (
                                <div className="mt-1.5">
                                  <StatusPill tone="wait">
                                    Waiting for a fair price
                                  </StatusPill>
                                </div>
                              )}
                            </div>
                          ))}
                          <p className="flex items-center gap-2 col-span-2 text-sm text-soil/55 sm:col-span-4">
                            <Icon name="check" size={15} />
                            Landed and sown in the same minute.
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </RiseItem>
      </Stagger>
    </>
  );
}
