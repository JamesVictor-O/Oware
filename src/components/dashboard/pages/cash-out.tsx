"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useSignAndSendTransaction, useWallets } from "@privy-io/react-auth/solana";
import { getBase58Decoder } from "@solana/kit";
import { RiseItem, Stagger, ease, press } from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import { localToUsdcUnits, planCashOut, rateLabel, sandboxOffRampRate, usdcUnitsToLocal } from "@/lib/cashout";
import { explorerTx } from "@/lib/checkout/types";
import { useApi } from "@/lib/privy/client";
import type { Withdrawal } from "@/lib/withdraw";
import { useRemote } from "../data";
import { Icon } from "../icons";
import { useDash, useDisplayName } from "../shell";
import { PageHead, StatusPill, card } from "../ui";

type Mode = "bank" | "wallet";
type Bank = { id: string; name: string; mask: string };
type Done =
  | { kind: "bank"; amount: number; to: string }
  | { kind: "wallet"; amount: number; to: string; signature: string };

const dollars = (units: bigint) =>
  `$${(Number(units) / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Signs with the receiver's own Oware wallet (Privy embedded), never a connected extension. */
function useOwareWallet(address: string | undefined) {
  const { wallets } = useWallets();
  const { signAndSendTransaction } = useSignAndSendTransaction();
  const wallet = address ? wallets.find((w) => w.address === address) : undefined;
  return {
    ready: !!wallet,
    send: async (base64: string, sponsor: boolean) => {
      if (!wallet) throw new Error("Your Oware wallet isn't ready yet. Refresh the page and try again.");
      const transaction = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const { signature } = await signAndSendTransaction({
        transaction,
        wallet,
        chain: "solana:mainnet",
        options: { sponsor },
      });
      return getBase58Decoder().decode(signature);
    },
  };
}

export function CashOutPage() {
  const { portfolio, profile, refresh } = useDash();
  const { name } = useDisplayName();
  const api = useApi();
  const home = profile?.home_currency ?? "ngn";
  const local = (n: number) => formatMoney(Math.round(n), home);

  // Pit balances as USDC base units (bigint): these are what a cash-out moves
  const SPEND = BigInt(portfolio?.pits.spend.usdc ?? 0);
  const DOLLARS = BigInt(portfolio?.pits.dollars.usdc ?? 0);
  // CA-1: live market rate from CoinGecko; the bank rate is the sandbox quote until a partner is live
  const market = portfolio?.fx[home]?.perUsd ?? 0;
  const offRamp = sandboxOffRampRate(market);

  const [mode, setMode] = useState<Mode>("bank");
  const [amount, setAmount] = useState("");
  const cashouts = useRemote<{ banks: Bank[]; recent: Withdrawal[] }>(profile ? "/api/cashout" : null);
  const banks = cashouts.data?.banks ?? [];
  const recent = cashouts.data?.recent ?? [];
  const [picked, setBank] = useState<string | null>(null);
  const bank = picked ?? banks[0]?.id ?? null;
  const [to, setTo] = useState("");
  const [stage, setStage] = useState<"form" | "sending" | "confirming">("form");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const owareWallet = useOwareWallet(profile?.wallet_address);

  const value = Number(amount.replace(/,/g, "")) || 0;
  // A bank pays at the off-ramp rate; a wallet gets dollars at the market rate
  const rateUsed = mode === "bank" ? offRamp : market;
  const want = localToUsdcUnits(value, rateUsed);
  const plan = planCashOut(want, SPEND, DOLLARS);
  const rate = rateLabel(offRamp, market || 1);
  const chosen = banks.find((b) => b.id === bank);
  const spendLocal = usdcUnitsToLocal(SPEND, rateUsed);
  const maxLocal = usdcUnitsToLocal(SPEND + DOLLARS, rateUsed);
  const addressOk = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(to.trim());
  const canSend = plan.ok && !!market && stage === "form" && (mode === "bank" ? !!chosen : addressOk && owareWallet.ready);

  async function confirm() {
    setError(null);
    setStage("sending");
    try {
      if (mode === "bank") {
        await api("/api/cashout/bank", { method: "POST", body: { amount: value, bankId: bank } });
        setDone({ kind: "bank", amount: value, to: chosen ? `${chosen.name} ••${chosen.mask}` : "your bank" });
      } else {
        const built = await api<{ id: string; transaction: string; sponsor: boolean }>("/api/cashout/wallet", {
          method: "POST",
          body: { amount: value, to: to.trim() },
        });
        const signature = await owareWallet.send(built.transaction, built.sponsor);
        setStage("confirming");
        for (let i = 0; i < 20; i++) {
          const r = await api<{ status: "pending" | "sent" }>("/api/cashout/wallet/confirm", {
            method: "POST",
            body: { id: built.id, signature },
          });
          if (r.status === "sent") break;
          if (i === 19) throw new Error("It's taking longer than usual. Check Activity in a minute.");
          await sleep(1500);
        }
        setDone({ kind: "wallet", amount: value, to: to.trim(), signature });
        refresh();
      }
      cashouts.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      // Privy throws when the receiver closes the confirmation screen
      setError(/reject|cancel|denied|closed/i.test(msg) ? "You cancelled it, so nothing was sent." : msg || "Something went wrong. Please try again.");
    } finally {
      setStage("form");
    }
  }

  if (done) {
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
        {done.kind === "wallet" ? (
          <>
            <h1 className="mt-6 text-3xl tracking-[-0.02em]">{local(done.amount)} sent</h1>
            <p className="mt-2 text-soil/55">To wallet {short(done.to)}. It has already arrived.</p>
            <a
              href={explorerTx(done.signature)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 text-sm font-medium underline underline-offset-4"
            >
              View the transfer on Solana
            </a>
          </>
        ) : (
          <>
            <h1 className="mt-6 text-3xl tracking-[-0.02em]">{local(done.amount)} cash-out recorded</h1>
            <p className="mt-2 max-w-sm text-soil/55">
              To {done.to}. This is a sandbox cash-out: no money moved and your pits didn&apos;t change.
            </p>
          </>
        )}
        <motion.button
          {...press}
          onClick={() => {
            setAmount("");
            setDone(null);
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
        sub="To your bank or another wallet. We take it from Spend first, then Dollars. Stocks and gold stay invested."
      />

      <Stagger className="grid gap-5 lg:grid-cols-[1.3fr_1fr]" gap={0.07}>
        <RiseItem className={`${card} flex flex-col gap-7`}>
          <div className="flex w-fit rounded-full bg-page p-1" role="tablist">
            {(["bank", "wallet"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className="relative h-10 rounded-full px-5 text-[15px]"
              >
                {mode === m && (
                  <motion.span
                    layoutId="cashout-mode"
                    className="absolute inset-0 rounded-full bg-lime"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <span className="relative">{m === "bank" ? "To my bank" : "To a wallet"}</span>
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-sm text-soil/55">How much do you want?</span>
            <span className="flex items-center gap-2 rounded-3xl bg-page px-5 focus-within:ring-2 focus-within:ring-lime">
              <span className="text-4xl text-soil/45">{formatMoney(0, home).replace(/[\d.,\s]/g, "")}</span>
              <input
                inputMode="decimal"
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="0"
                className="h-24 w-full bg-transparent text-[3.25rem] tracking-[-0.03em] outline-none placeholder:text-soil/25"
              />
            </span>
          </label>

          <div className="flex flex-wrap gap-2">
            <motion.button
              {...press}
              onClick={() => setAmount(Math.floor(spendLocal).toLocaleString("en-US"))}
              className="rounded-full border border-soil/10 px-4 py-2 text-[15px]"
            >
              All of Spend · {local(spendLocal)}
            </motion.button>
          </div>

          {mode === "bank" ? (
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2.5 text-sm text-soil/55">Send it to</legend>
              {banks.map((b) => {
                const active = b.id === bank;
                return (
                  <label
                    key={b.id}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 transition-colors ${
                      active ? "border-board bg-page" : "border-soil/10 hover:bg-page"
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
                      <span className="block text-sm text-soil/45">{name} · sandbox account</span>
                    </span>
                    <span
                      className={`grid size-6 place-items-center rounded-full border ${
                        active ? "border-board bg-board text-lime" : "border-soil/20"
                      }`}
                    >
                      {active && <Icon name="check" size={13} />}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <label className="flex flex-col gap-2">
              <span className="text-sm text-soil/55">Solana wallet address</span>
              <input
                value={to}
                onChange={(e) => setTo(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                placeholder="Paste the address, e.g. from Phantom"
                className="h-14 rounded-2xl bg-page px-5 font-mono text-[15px] outline-none focus:ring-2 focus:ring-lime"
              />
              <span className="text-sm text-soil/55">
                {to && !addressOk
                  ? "That doesn't look like a Solana address. Check it and try again."
                  : "Solana only. Transfers can't be reversed, so check the address before you send."}
              </span>
            </label>
          )}
        </RiseItem>

        <RiseItem className={`${card} flex flex-col`}>
          <h2 className="text-[1.375rem] tracking-[-0.01em]">Summary</h2>

          {/* CA-1: off-ramp rate beside the market rate */}
          <div className="mt-5 rounded-3xl bg-page p-4">
            {mode === "bank" ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-soil/55">Bank rate for $1</span>
                  <StatusPill tone={rate.fair ? "good" : "wait"}>{rate.text}</StatusPill>
                </div>
                <p className="mt-1.5 text-2xl tracking-[-0.02em] tabular-nums">
                  {market ? formatMoney(offRamp, home, { decimals: 2 }) : "—"}
                </p>
                <p className="mt-1 text-sm text-soil/55">
                  Market rate {market ? formatMoney(market, home, { decimals: 2 }) : "—"} ·{" "}
                  {rate.gapPct <= 0 ? "at or above market" : `${rate.gapPct.toFixed(1)}% under`}
                </p>
              </>
            ) : (
              <>
                <span className="text-sm text-soil/55">Market rate for $1</span>
                <p className="mt-1.5 text-2xl tracking-[-0.02em] tabular-nums">
                  {market ? formatMoney(market, home, { decimals: 2 }) : "—"}
                </p>
                <p className="mt-1 text-sm text-soil/55">Sent as digital dollars (USDC). No bank in between.</p>
              </>
            )}
          </div>

          {/* CA-2: Spend first, then Dollars */}
          <div className="mt-5 flex flex-col gap-3 text-[15px]">
            <Row label="From Spend" value={plan.ok ? dollars(plan.fromSpend) : "—"} dot="bg-lime" />
            <Row label="From Dollars" value={plan.ok ? dollars(plan.fromDollars) : "—"} dot="bg-soil/25" />
            <Row label="Stocks and gold" value="Not touched" dot="bg-stocks" muted />
          </div>

          <div className="mt-5 border-t border-soil/[0.06] pt-5">
            <span className="text-sm text-soil/55">{mode === "bank" ? "You receive" : "They receive"}</span>
            <p className="mt-1 text-[2.25rem] leading-none tracking-[-0.03em] tabular-nums">
              {mode === "bank" ? local(value) : `${(Math.floor(Number(want) / 1e4) / 100).toFixed(2)} USDC`}
            </p>
            <p className="mt-1.5 text-sm text-soil/55">
              {mode === "bank"
                ? chosen
                  ? `In ${chosen.name} ••${chosen.mask}`
                  : "Pick a bank"
                : addressOk
                  ? `At wallet ${short(to.trim())} · worth ${local(value)}`
                  : "Enter an address"}
            </p>
          </div>

          <div className="mt-auto pt-6">
            <AnimatePresence mode="wait" initial={false}>
              {(error || (!plan.ok && value > 0)) && (
                <motion.p
                  key={error ?? "plan"}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-3 text-sm text-loss"
                  role="alert"
                >
                  {error ?? (!plan.ok ? `${plan.reason} You can cash out up to ${local(maxLocal)}.` : null)}
                </motion.p>
              )}
            </AnimatePresence>
            <motion.button
              {...press}
              disabled={!canSend}
              onClick={confirm}
              className="h-14 w-full rounded-full bg-lime font-medium disabled:cursor-not-allowed disabled:bg-page disabled:text-soil/40"
            >
              {stage === "sending"
                ? mode === "wallet"
                  ? "Confirm in your wallet…"
                  : "Sending…"
                : stage === "confirming"
                  ? "Confirming on Solana…"
                  : value > 0
                    ? `${mode === "bank" ? "Cash out" : "Send"} ${local(value)}`
                    : "Enter an amount"}
            </motion.button>
            <p className="mt-3 text-center text-xs text-soil/45">
              {mode === "bank"
                ? "Sandbox for now: the bank rate is simulated and no real money moves yet."
                : "A real transfer from your Oware wallet. Oware covers the network fee if you need it."}
            </p>
          </div>
        </RiseItem>
      </Stagger>

      {recent.length > 0 && (
        <section className={`${card} mt-5`}>
          <h2 className="text-[1.375rem] tracking-[-0.01em]">Recent cash-outs</h2>
          <ul className="mt-4 divide-y divide-soil/[0.06]">
            {recent.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-4 py-3.5 text-[15px]">
                <span>
                  {w.kind === "wallet" ? `Wallet ${short(w.destination)}` : w.destination}
                  <span className="block text-sm text-soil/45">
                    {new Date(w.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    {w.kind === "wallet" && w.signature && (
                      <>
                        {" · "}
                        <a href={explorerTx(w.signature)} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                          View on Solana
                        </a>
                      </>
                    )}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <StatusPill tone={w.status === "sent" ? "good" : "off"}>
                    {w.status === "sent" ? "Sent" : "Sandbox · no money moved"}
                  </StatusPill>
                  <span className="tabular-nums">{formatMoney(Math.round(Number(w.local_amount)), w.currency)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Row({ label, value, dot, muted }: { label: string; value: string; dot: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2.5 text-soil/70">
        <span className={`size-2.5 rounded-full ${dot}`} />
        {label}
      </span>
      <span className={`tabular-nums ${muted ? "text-soil/45" : ""}`}>{value}</span>
    </div>
  );
}
