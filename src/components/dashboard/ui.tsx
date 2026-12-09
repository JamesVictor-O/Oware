"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Rise } from "@/components/motion";
import { LAUNCH_CURRENCIES } from "@/lib/currencies";
import { Icon, type IconName } from "./icons";
import { useDash } from "./shell";

/** White dashboard card */
export const card = "min-w-0 rounded-card bg-white p-5 sm:p-6 lg:p-7";

export function PageHead({
  title,
  sub,
  right,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
}) {
  return (
    <Rise className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[clamp(2rem,4vw,2.75rem)] leading-none tracking-[-0.03em]">
          {title}
        </h1>
        {sub && <p className="mt-2 max-w-xl text-[15px] text-soil/55">{sub}</p>}
      </div>
      {right}
    </Rise>
  );
}

export function CardHead({
  icon,
  title,
  right,
}: {
  icon: IconName;
  title: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3.5">
        <span className="grid size-11 place-items-center rounded-full border border-soil/10">
          <Icon name={icon} size={18} />
        </span>
        <h2 className="text-[1.375rem] tracking-[-0.01em]">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function Pill({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`rounded-full border border-soil/10 px-4 py-2 text-[15px] ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: "good" | "wait" | "off";
  children: ReactNode;
}) {
  const styles = {
    good: "bg-lime/40 text-board",
    wait: "bg-gold/25 text-soil",
    off: "bg-page text-soil/50",
  } as const;
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

/** NGN / GHS / KES switch. The white pill slides between options. */
export function CurrencySwitch({ id = "cur-pill" }: { id?: string }) {
  const { cur, setCur } = useDash();
  return (
    <div
      role="group"
      aria-label="Show amounts in"
      className="flex w-fit gap-1 rounded-full bg-page p-1.5"
    >
      {LAUNCH_CURRENCIES.map((c) => {
        const active = c.code === cur;
        return (
          <button
            key={c.code}
            onClick={() => setCur(c.code)}
            aria-pressed={active}
            className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-[15px] transition-colors ${
              active ? "text-soil" : "text-soil/60 hover:text-soil"
            }`}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_-2px_rgba(16,22,15,0.15)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative grid size-6 place-items-center rounded-full bg-board text-[11px] text-lime">
              {c.symbol.trim().slice(0, 2)}
            </span>
            <span className="relative">{c.code.toUpperCase()}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Copies text and briefly shows a tick. */
export function CopyIconButton({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
      aria-label={copied ? "Copied" : label}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-soil/10 text-soil/70 transition-colors hover:text-soil"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? "done" : "copy"}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={copied ? "text-gain" : ""}
        >
          <Icon name={copied ? "check" : "copy"} size={16} />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/** Segmented filter with a sliding lime pill. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  id,
  label,
  className = "bg-white",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  id: string;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none] ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={`relative shrink-0 rounded-full px-3.5 py-2 text-[15px] transition-colors sm:px-4 ${
              active ? "text-soil" : "text-soil/55 hover:text-soil"
            }`}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-full bg-lime"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function initials(name: string) {
  return name
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** Token logos from CoinGecko's image CDN (ids: bonk, solana, usd-coin, jupiter-exchange-solana). */
const TOKEN_LOGOS: Record<string, string> = {
  BONK: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg",
  SOL: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png",
  USDC: "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png",
  JUP: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png",
};

export function TokenLogo({
  symbol,
  size = 20,
}: {
  symbol: string;
  size?: number;
}) {
  const src = TOKEN_LOGOS[symbol];
  if (!src) {
    return (
      <span
        className="grid shrink-0 place-items-center rounded-full bg-page text-[9px] font-medium"
        style={{ width: size, height: size }}
      >
        {symbol.slice(0, 2)}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full"
    />
  );
}
