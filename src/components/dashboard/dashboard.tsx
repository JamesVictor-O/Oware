"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "@/components/brand/logo";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { AnimatedNumber, RiseItem, Stagger, press } from "@/components/motion";
import { LAUNCH_CURRENCIES, formatMoney } from "@/lib/currencies";
import { DEFAULT_SPLIT, PITS, type PitId } from "@/lib/split";
import {
  SAMPLE_ACTIVITY,
  SAMPLE_CLIENTS,
  SAMPLE_FX,
  SAMPLE_PITS,
  SAMPLE_USER,
} from "@/lib/sample-data";
import { Icon } from "./icons";

const PIT_STYLE: Record<PitId, { card: string; pill: string }> = {
  spend: { card: "bg-soil text-clay", pill: "bg-lime text-soil" },
  dollars: { card: "bg-white text-soil", pill: "bg-clay text-soil" },
  stocks: { card: "bg-board text-clay", pill: "bg-stocks text-clay" },
  gold: { card: "bg-gold text-soil", pill: "bg-soil/10 text-soil" },
};

export function Dashboard() {
  const [cur, setCur] = useState("ngn");
  const fx = SAMPLE_FX[cur];
  const money = (ngn: number) => formatMoney(Math.round(ngn * fx.rate), cur);
  const total = Object.values(SAMPLE_PITS).reduce((s, p) => s + p.ngn, 0);

  return (
    <div className="flex min-h-screen bg-clay">
      <Sidebar />

      <main className="flex min-w-0 flex-1 flex-col gap-6 px-6 py-7 lg:px-9">
        <Header />

        <Stagger className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* Balance */}
          <RiseItem className="relative overflow-hidden rounded-card bg-lime p-7 lg:p-8">
            <BoardWatermark />
            <div className="relative flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium">
                All your money <Icon name="eye" />
              </span>
              <CurrencySwitch value={cur} onChange={setCur} />
            </div>

            <div className="font-display relative mt-5 flex items-baseline font-extrabold leading-none">
              {/* Counts smoothly to the new total when the currency changes */}
              <AnimatedNumber
                className="text-6xl tracking-tight tabular-nums lg:text-[5.25rem]"
                value={total * fx.rate}
                swapKey={cur}
                format={(n) => formatMoney(Math.round(n), cur)}
              />
              <span className="text-3xl opacity-45 lg:text-4xl">.00</span>
            </div>

            <div className="relative mt-5 flex flex-wrap items-center gap-4 text-sm">
              <span className="text-soil/80">Today</span>
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="grid size-5.5 place-items-center rounded-full bg-soil text-lime">
                  <Icon name="in" size={12} />
                </span>
                {money(250_000)} in
              </span>
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="grid size-5.5 place-items-center rounded-full bg-soil/15">
                  <Icon name="out" size={12} />
                </span>
                {money(45_000)} out
              </span>
              <span className="rounded-full bg-soil/10 px-3 py-1 font-semibold">↑ 9.2% since June</span>
            </div>

            <div className="relative mt-6 flex gap-7">
              {[
                { label: "Request", icon: "in", href: "/pay/tolu" },
                { label: "Cash out", icon: "card", href: "#" },
                { label: "Send", icon: "out", href: "#" },
                { label: "My split", icon: "pits", href: "#" },
              ].map((a) => (
                <Link key={a.label} href={a.href} className="flex flex-col items-center gap-2 text-sm font-semibold">
                  <motion.span {...press} className="grid size-15 place-items-center rounded-full bg-soil text-lime">
                    <Icon name={a.icon as never} />
                  </motion.span>
                  {a.label}
                </Link>
              ))}
            </div>
          </RiseItem>

          {/* Payment link */}
          <RiseItem className="flex flex-col gap-4 rounded-card bg-soil p-6 text-clay">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-light">Your payment link</span>
              <span className="flex items-center gap-1.5 rounded-full bg-board px-2.5 py-1 text-xs font-semibold text-lime">
                <motion.span
                  className="size-1.5 rounded-full bg-lime"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity }}
                />
                Live
              </span>
            </div>
            <div>
              <p className="font-display text-2xl font-bold">oware.to/{SAMPLE_USER.handle}</p>
              <p className="mt-1 text-sm text-muted-light">
                Clients pay in their currency, with any token they hold.
              </p>
            </div>
            <div className="flex gap-2">
              <CopyButton text={`https://oware.to/${SAMPLE_USER.handle}`} />
              <motion.button {...press} className="h-11 flex-1 rounded-full border border-line font-semibold">
                Share
              </motion.button>
            </div>
            <div className="mt-auto flex justify-between border-t border-line pt-3.5 text-sm text-muted-light">
              <span>This week</span>
              <b className="text-clay">3 payments · {money(560_000)}</b>
            </div>
          </RiseItem>
        </Stagger>

        {/* Pits */}
        <section className="flex flex-col gap-3.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-bold">Your pits</h2>
            <span className="text-sm text-muted">
              {DEFAULT_SPLIT.spend} spend · {DEFAULT_SPLIT.dollars} dollars · {DEFAULT_SPLIT.stocks} stocks ·{" "}
              {DEFAULT_SPLIT.gold} gold
            </span>
          </div>
          <Stagger className="grid grid-cols-2 gap-4 xl:grid-cols-4" gap={0.07}>
            {PITS.map((p) => (
              <RiseItem key={p.id}>
                <motion.div
                  whileHover={{ y: -4 }}
                  className={`relative flex h-42 flex-col justify-between overflow-hidden rounded-pit p-5 ${PIT_STYLE[p.id].card}`}
                >
                  <svg viewBox="0 0 64 64" className="absolute -right-14 -bottom-16 size-50 opacity-10" aria-hidden>
                    <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="3" />
                    <circle cx="32" cy="32" r="14" fill="currentColor" />
                  </svg>
                  <div className="relative flex items-center justify-between">
                    <span className="font-semibold">{p.name}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${PIT_STYLE[p.id].pill}`}>
                      {DEFAULT_SPLIT[p.id]}% of pay
                    </span>
                  </div>
                  <AnimatedNumber
                    className="font-display relative text-3xl font-bold"
                    value={SAMPLE_PITS[p.id].ngn * fx.rate}
                    swapKey={cur}
                    format={(n) => formatMoney(Math.round(n), cur)}
                  />
                  <span className="relative text-sm opacity-80">{SAMPLE_PITS[p.id].note}</span>
                </motion.div>
              </RiseItem>
            ))}
          </Stagger>
        </section>

        {/* Activity + clients */}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-card bg-soil p-6 text-clay">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-[1.375rem] font-bold">Activity</h2>
              <span className="rounded-full border border-line px-3 py-1.5 text-sm">View all ›</span>
            </div>
            <Stagger gap={0.05}>
              {SAMPLE_ACTIVITY.map((t) => (
                <RiseItem key={t.id}>
                  <div className="flex items-center gap-3.5 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-white/5">
                    <span
                      className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
                        t.kind === "in" ? "bg-lime text-soil" : t.kind === "out" ? "bg-board" : "bg-gold text-soil"
                      }`}
                    >
                      <Icon name={t.kind === "in" ? "in" : t.kind === "out" ? "out" : "pits"} size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{t.who}</p>
                      <p className="truncate text-sm text-muted-light">{t.what}</p>
                    </div>
                    <div className="text-right">
                      <p className={`font-semibold ${t.kind === "in" ? "text-lime" : ""}`}>
                        {t.kind === "in" ? "+" : t.kind === "out" ? "−" : ""}
                        {money(t.ngn)}
                      </p>
                      <p className="text-xs text-muted-light">{t.when}</p>
                    </div>
                  </div>
                </RiseItem>
              ))}
            </Stagger>
          </section>

          <section className="flex flex-col gap-4 rounded-card bg-white p-6">
            <h2 className="font-display text-[1.375rem] font-bold">Clients</h2>
            <div className="flex gap-3">
              <div className="flex flex-col items-center gap-1.5 text-xs">
                <motion.span {...press} className="grid size-13 place-items-center rounded-full bg-lime text-2xl">
                  +
                </motion.span>
                Add
              </div>
              {SAMPLE_CLIENTS.map((c) => (
                <div key={c.initials} className="flex flex-col items-center gap-1.5 text-xs">
                  <span className={`grid size-13 place-items-center rounded-full font-semibold ${c.color}`}>
                    {c.initials}
                  </span>
                  {c.name}
                </div>
              ))}
            </div>
            <div className="mt-auto flex flex-col gap-2.5 rounded-3xl bg-clay p-4 text-sm">
              <span className="text-muted">This month</span>
              <div className="flex justify-between">
                <span>{fx.name} vs dollar</span>
                <b className="text-loss">{fx.move}</b>
              </div>
              <div className="flex justify-between">
                <span>Your money</span>
                <b className="text-gain">+9.2%</b>
              </div>
              <CoingeckoAttribution />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function CurrencySwitch({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div role="group" aria-label="Show amounts in" className="flex gap-1 rounded-full bg-soil p-1">
      {LAUNCH_CURRENCIES.map((c) => {
        const active = c.code === value;
        return (
          <button
            key={c.code}
            onClick={() => onChange(c.code)}
            aria-pressed={active}
            className={`relative rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              active ? "text-soil" : "text-clay/80 hover:text-clay"
            }`}
          >
            {/* The lime pill slides between options */}
            {active && <motion.span layoutId="cur-pill" className="absolute inset-0 rounded-full bg-lime" />}
            <span className="relative">
              {c.symbol.trim()} {c.code.toUpperCase()}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <motion.button
      {...press}
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
      className="relative h-11 flex-1 overflow-hidden rounded-full bg-lime font-semibold text-soil"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? "done" : "copy"}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          className="block"
        >
          {copied ? "Copied ✓" : "Copy link"}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

function Sidebar() {
  const items = [
    { label: "Home", icon: "home", href: "/app", active: true },
    { label: "Payment links", icon: "link", href: "/pay/tolu" },
    { label: "My pits", icon: "pits", href: "#" },
    { label: "Cash out", icon: "card", href: "#" },
    { label: "Activity", icon: "chart", href: "#" },
    { label: "Settings", icon: "gear", href: "#" },
  ] as const;
  return (
    <aside className="sticky top-0 hidden h-screen w-62 shrink-0 flex-col gap-8 bg-soil px-4.5 py-7 text-clay lg:flex">
      <div className="px-2">
        <Logo dark />
      </div>
      <nav className="flex flex-col gap-1">
        {items.map((i) => (
          <Link
            key={i.label}
            href={i.href}
            className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[0.95rem] transition-colors ${
              "active" in i && i.active ? "font-semibold text-soil" : "text-clay/75 hover:bg-board hover:text-clay"
            }`}
          >
            {"active" in i && i.active && (
              <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-2xl bg-lime" />
            )}
            <span className="relative flex items-center gap-3">
              <Icon name={i.icon} />
              {i.label}
            </span>
          </Link>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-2.5 rounded-3xl bg-board p-4.5">
        <span className="text-xs text-muted-light">Your split right now</span>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {(
            [
              ["spend", "bg-lime"],
              ["dollars", "bg-clay"],
              ["stocks", "bg-stocks"],
              ["gold", "bg-gold"],
            ] as const
          ).map(([id, color], i) => (
            <motion.span
              key={id}
              className={color}
              initial={{ flexGrow: 0 }}
              animate={{ flexGrow: DEFAULT_SPLIT[id] }}
              transition={{ duration: 0.9, delay: 0.2 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </div>
        <span className="text-sm text-clay/85">60 spend · 15 dollars · 15 stocks · 10 gold</span>
        <Link href="#" className="text-sm font-semibold text-lime">
          Change my split →
        </Link>
      </div>
    </aside>
  );
}

function Header() {
  return (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-3.5">
        <span className="grid size-13 place-items-center rounded-full bg-board text-lg font-semibold text-lime">
          {SAMPLE_USER.initials}
        </span>
        <div>
          <p className="text-sm text-muted">Good afternoon</p>
          <p className="text-xl font-bold">{SAMPLE_USER.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <motion.button {...press} aria-label="Search" className="grid size-12 place-items-center rounded-full bg-white">
          <Icon name="search" />
        </motion.button>
        <motion.button
          {...press}
          aria-label="Notifications"
          className="relative grid size-12 place-items-center rounded-full bg-white"
        >
          <Icon name="bell" />
          <span className="absolute top-3 right-3.5 size-2 rounded-full bg-gold" />
        </motion.button>
        <motion.div {...press}>
          <Link
            href="/pay/tolu"
            className="flex h-12 items-center gap-2 rounded-full bg-soil px-5.5 font-semibold text-clay"
          >
            <span className="text-lime">＋</span> New payment link
          </Link>
        </motion.div>
      </div>
    </header>
  );
}

function BoardWatermark() {
  return (
    <motion.svg
      viewBox="0 0 64 64"
      className="pointer-events-none absolute -top-10 -right-30 h-80 w-130 opacity-[0.09]"
      initial={{ rotate: -4, opacity: 0 }}
      animate={{ rotate: 0, opacity: 0.09 }}
      transition={{ duration: 1.2 }}
      aria-hidden
    >
      <rect x="3" y="14" width="58" height="36" rx="18" fill="none" stroke="#10160F" strokeWidth="2.4" />
      {[
        [18, 25, 1],
        [32, 25, 0],
        [46, 25, 1],
        [18, 39, 0],
        [32, 39, 1],
        [46, 39, 0],
      ].map(([cx, cy, full]) => (
        <circle
          key={`${cx}${cy}`}
          cx={cx}
          cy={cy}
          r="5.5"
          fill={full ? "#10160F" : "none"}
          stroke="#10160F"
          strokeWidth="2"
        />
      ))}
    </motion.svg>
  );
}
