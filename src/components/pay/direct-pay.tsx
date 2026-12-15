"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Qr } from "@/components/qr";
import { press } from "@/components/motion";
import { Icon } from "@/components/dashboard/icons";
import type { DirectResponse, DirectStatus } from "@/lib/checkout/types";
import { formatPayerMoney } from "@/lib/currencies";

type Tab = "usdc" | "any" | "copy";

const TAB_LABEL: Record<Tab, string> = {
  usdc: "Pay with USDC",
  any: "Pay with SOL or another token",
  copy: "Copy and send",
};

export type DirectPaid = {
  signature: string;
  explorer: string;
  payer: { currency: string; amount: number };
  amountText: string;
};

/**
 * "Pay without connecting" (no wallet connection to this site): scan a Solana Pay QR with a phone
 * wallet, or copy the address and exact USDC amount into any wallet or exchange.
 * Polls the server, which finds the payment on-chain, until it lands.
 */
export function DirectPay({
  request,
  onPaid,
  onBack,
}: {
  /** Body for POST /api/checkout/direct */
  request: { handle: string; invoice?: string; amount?: number; payerCurrency: string };
  onPaid: (paid: DirectPaid) => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<Tab>("usdc");
  const [direct, setDirect] = useState<DirectResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const body = JSON.stringify(request);

  // Create the payment request (again on "Get a new amount")
  useEffect(() => {
    let live = true;
    fetch("/api/checkout/direct", { method: "POST", headers: { "content-type": "application/json" }, body })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!live) return;
        if (!res.ok) setProblem(data.error ?? "Something went wrong. Try again.");
        else {
          setProblem(null);
          setDirect(data as DirectResponse);
        }
      })
      .catch(() => live && setProblem("You seem to be offline."));
    return () => {
      live = false;
    };
  }, [body, attempt]);

  // Watch for the payment
  const paidRef = useRef(onPaid);
  useEffect(() => {
    paidRef.current = onPaid;
  });
  useEffect(() => {
    if (!direct) return;
    let live = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const res = await fetch(`/api/checkout/direct?id=${direct.checkoutId}`, { cache: "no-store" }).catch(() => null);
      const data = (await res?.json().catch(() => null)) as DirectStatus | null;
      if (live && data?.status === "paid")
        paidRef.current({ signature: data.signature, explorer: data.explorer, payer: direct.payer, amountText: direct.amountText });
    };
    const id = setInterval(check, 5000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [direct]);

  const left = useCountdown(direct?.expiresAt ?? null);

  if (problem)
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="rounded-2xl bg-loss/10 px-4 py-3 text-sm text-loss">
          {problem}
        </p>
        <BackLink onBack={onBack} />
      </div>
    );

  if (!direct)
    return (
      <div className="flex flex-col gap-3" aria-label="Preparing your payment">
        <div className="h-10 animate-pulse rounded-full bg-white" />
        <div className="mx-auto size-56 animate-pulse rounded-3xl bg-white" />
      </div>
    );

  return (
    <div className="flex flex-col gap-3.5">
      <div
        className={`relative grid rounded-[1.25rem] bg-white p-1 text-sm font-semibold ${direct.anyTokenPay ? "grid-cols-3" : "grid-cols-2"}`}
        role="tablist"
      >
        {(direct.anyTokenPay ? (["usdc", "any", "copy"] as const) : (["usdc", "copy"] as const)).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`relative min-h-9 rounded-2xl px-2 py-1.5 leading-tight ${tab === t ? "text-clay" : "text-muted"}`}
          >
            {tab === t && <motion.span layoutId="direct-tab" className="absolute inset-0 rounded-2xl bg-soil" />}
            <span className="relative">{TAB_LABEL[t]}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "usdc" ? (
          <motion.div
            key="usdc"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-col items-center gap-3 rounded-3xl bg-white p-5"
          >
            <Qr value={direct.solanaPay} label="Solana Pay QR code for USDC" />
            <p className="text-center text-sm text-muted">
              Scan with Phantom, Solflare or Backpack. The exact USDC amount is filled in: just approve it in your wallet.
            </p>
            <a href={direct.solanaPay} className="text-sm font-semibold underline underline-offset-4">
              On this phone? Open in your wallet
            </a>
          </motion.div>
        ) : tab === "any" && direct.anyTokenPay ? (
          <motion.div
            key="any"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-col items-center gap-3 rounded-3xl bg-white p-5"
          >
            <Qr value={direct.anyTokenPay} label="Solana Pay QR code for any token" />
            <p className="text-center text-sm text-muted">
              Scan with Phantom, Solflare or Backpack. Your wallet first asks to share its address with Oware, so we can
              see what you hold and turn it into the exact amount. Then it shows what you&apos;ll pay in SOL or your token.
            </p>
            <a href={direct.anyTokenPay} className="text-sm font-semibold underline underline-offset-4">
              On this phone? Open in your wallet
            </a>
          </motion.div>
        ) : (
          <motion.div
            key="copy"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-col gap-2"
          >
            <CopyRow label="Send exactly" value={direct.amountText} display={`${direct.amountText} USDC`} />
            <CopyRow label="To this Solana address" value={direct.address} mono />
            <ul className="flex flex-col gap-1.5 rounded-2xl bg-gold/15 px-4 py-3 text-sm">
              <li>
                Send <b>USDC on the Solana network</b> only. Other tokens or networks can&apos;t be recovered.
              </li>
              <li>
                Send this exact amount: it&apos;s how we recognise your payment. If your exchange takes its fee out of the amount,
                add the fee on top.
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-center text-sm text-muted">
        About {formatPayerMoney(direct.payer.amount, direct.payer.currency)}
      </p>

      <div className="flex items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm" role="status">
        <motion.span
          className="size-2.5 rounded-full bg-lime"
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        />
        {left > 0 ? (
          <span>
            Waiting for your payment · amount held for {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
        ) : (
          <span>Still watching. If you&apos;ve sent it, keep this page open.</span>
        )}
      </div>

      {left === 0 && (
        <motion.button
          {...press}
          onClick={() => {
            setDirect(null);
            setAttempt((n) => n + 1);
          }}
          className="h-12 rounded-full bg-soil font-semibold text-clay"
        >
          Haven&apos;t sent it yet? Get a new amount
        </motion.button>
      )}

      <BackLink onBack={onBack} />
    </div>
  );
}

function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <button onClick={onBack} className="mx-auto text-sm font-semibold text-muted underline underline-offset-4">
      Connect a wallet instead
    </button>
  );
}

function useCountdown(until: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!until) return 0;
  return Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
}

function CopyRow({ label, value, display, mono }: { label: string; value: string; display?: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-muted">{label}</span>
        <span className={`break-all font-semibold ${mono ? "font-mono text-sm" : "text-lg tabular-nums"}`}>
          {display ?? value}
        </span>
      </span>
      <motion.button
        {...press}
        onClick={copy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="flex shrink-0 items-center gap-1.5 rounded-full bg-page px-3 py-2 text-sm font-semibold"
      >
        <Icon name={copied ? "check" : "copy"} size={15} />
        {copied ? "Copied" : "Copy"}
      </motion.button>
    </div>
  );
}
