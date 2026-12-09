"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { LogoMark } from "@/components/brand/logo";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { press } from "@/components/motion";
import { Icon } from "@/components/dashboard/icons";
import { formatMoney } from "@/lib/currencies";
import { DEFAULT_SPLIT, PITS } from "@/lib/split";
import type { PublicProfile } from "@/lib/profile";
import { SAMPLE_INVOICE, SAMPLE_PAYER_TOKENS } from "@/lib/sample-data";

type Stage = "choose" | "paying" | "done";
const LOCK_SECONDS = 30;

/**
 * Payer checkout (PRD journey 2). Uses SAMPLE data for now.
 * Wiring: GET /api/quote for prices, /api/token-check per token, then build the
 * Jupiter exact-output swap + Oware program instruction and ask the wallet to sign.
 */
export type Payer = {
  /** Connected Solana wallet, or null until the payer connects one */
  address: string | null;
  /** Opens the wallet picker; null when wallet connect isn't configured */
  connect: (() => void) | null;
};

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function Checkout({ receiver, payer }: { receiver: PublicProfile; payer: Payer }) {
  const handle = receiver.handle;
  const [picked, setPicked] = useState("BONK");
  const [stage, setStage] = useState<Stage>("choose");
  const [seconds, setSeconds] = useState(LOCK_SECONDS);
  const [scope, animate] = useAnimate();
  const inv = SAMPLE_INVOICE;
  const token = SAMPLE_PAYER_TOKENS.find((t) => t.symbol === picked)!;

  // Rate lock countdown; re-quotes when it runs out
  useEffect(() => {
    if (stage !== "choose") return;
    const id = setInterval(() => setSeconds((s) => (s <= 1 ? LOCK_SECONDS : s - 1)), 1000);
    return () => clearInterval(id);
  }, [stage]);

  function choose(symbol: string, ok: boolean) {
    setPicked(symbol);
    if (!ok) animate(`[data-token="${symbol}"]`, { x: [0, -8, 8, -5, 5, 0] }, { duration: 0.4 });
  }

  async function pay() {
    if (!payer.address) return payer.connect?.();
    if (!token.ok) return;
    setStage("paying");
    await new Promise((r) => setTimeout(r, 1600)); // TODO: real wallet signature + confirmation
    setStage("done");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-4 py-10">
      <motion.div
        ref={scope}
        layout
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex w-full max-w-[420px] flex-col gap-3.5 rounded-[2.25rem] bg-clay p-5 shadow-[0_30px_80px_-40px_rgba(16,22,15,0.45)]"
      >
        <header className="flex items-center justify-between px-1">
          <span className="flex items-center gap-2">
            <LogoMark size={34} />
            <span className="font-display text-lg font-extrabold">
              oware <span className="font-medium text-muted">pay</span>
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <Icon name="shield" size={14} />
            {payer.address ? short(payer.address) : "Secured on Solana"}
          </span>
        </header>

        <section className="rounded-[1.75rem] bg-soil p-5 text-clay">
          <p className="text-sm text-muted-light">
            Paying oware.to/{handle}
          </p>
          <p className="text-sm text-muted-light">{inv.note}</p>
          <p className="font-display mt-3 text-5xl font-extrabold">You pay {inv.payerAmount}</p>
          <p className="mt-2 inline-flex rounded-full bg-board px-3 py-1 text-sm">
            {handle} receives exactly <b className="ml-1 text-lime">{formatMoney(inv.amountNgn, "ngn")}</b>
          </p>
        </section>

        <AnimatePresence mode="wait">
          {stage !== "done" ? (
            <motion.div key="choose" exit={{ opacity: 0, y: -10 }} className="flex flex-col gap-3.5">
              <p className="px-1 text-sm font-semibold">Pay with a token you hold</p>
              <div className="flex flex-col gap-2">
                {SAMPLE_PAYER_TOKENS.map((t) => {
                  const active = t.symbol === picked;
                  return (
                    <motion.button
                      key={t.symbol}
                      data-token={t.symbol}
                      layout
                      onClick={() => choose(t.symbol, t.ok)}
                      className={`relative flex items-center justify-between rounded-2xl bg-white px-4 py-3.5 text-left ${
                        t.ok ? "" : "opacity-70"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="token-ring"
                          className={`absolute inset-0 rounded-2xl border-2 ${t.ok ? "border-soil" : "border-loss"}`}
                        />
                      )}
                      <span className="relative font-semibold">{t.symbol}</span>
                      <span className={`relative text-sm ${t.ok ? "text-muted" : "font-semibold text-loss"}`}>
                        {t.amount}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {token.ok ? (
                  <motion.p
                    key="lock"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-2 px-1 text-sm text-muted"
                  >
                    <LockRing seconds={seconds} /> Rate locked for 0:{String(seconds).padStart(2, "0")}
                  </motion.p>
                ) : (
                  <motion.p
                    key="blocked"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-2xl bg-loss/10 px-4 py-3 text-sm text-loss"
                  >
                    We can&apos;t accept {token.symbol}. {"reason" in token ? token.reason : ""}
                  </motion.p>
                )}
              </AnimatePresence>

              <motion.button
                {...press}
                disabled={payer.address ? !token.ok || stage === "paying" : !payer.connect}
                onClick={pay}
                className="relative h-14 overflow-hidden rounded-full bg-soil font-semibold text-clay disabled:bg-muted-light disabled:text-clay/80"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={stage}
                    initial={{ y: 18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -18, opacity: 0 }}
                    className="block"
                  >
                    {!payer.address
                      ? payer.connect
                        ? "Connect a wallet to pay"
                        : "Wallet connect isn't set up yet"
                      : stage === "paying"
                        ? "Confirm in your wallet…"
                        : `Pay ${inv.payerAmount} with ${token.symbol}`}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </motion.div>
          ) : (
            <Sown key="done" name={handle} />
          )}
        </AnimatePresence>

        <CoingeckoAttribution className="px-1 text-center" />
      </motion.div>
    </main>
  );
}

function LockRing({ seconds }: { seconds: number }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="-rotate-90" aria-hidden>
      <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2" />
      <motion.circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke="var(--color-soil)"
        strokeWidth="2"
        strokeDasharray={c}
        animate={{ strokeDashoffset: c * (1 - seconds / LOCK_SECONDS) }}
        transition={{ duration: 1, ease: "linear" }}
      />
    </svg>
  );
}

/** Success: the payment is "sown" into the receiver's four pits. */
function Sown({ name }: { name: string }) {
  const colors = { spend: "bg-soil", dollars: "bg-white", stocks: "bg-stocks", gold: "bg-gold" } as const;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-4 py-2">
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
        className="grid size-16 place-items-center rounded-full bg-lime text-2xl"
      >
        ✓
      </motion.span>
      <p className="font-display text-2xl font-bold">Paid. {name} has been notified.</p>
      <div className="grid w-full grid-cols-4 gap-2">
        {PITS.map((p, i) => (
          <div key={p.id} className="flex flex-col items-center gap-1.5">
            <div className="relative grid size-14 place-items-center overflow-hidden rounded-full bg-page">
              <motion.span
                className={`absolute bottom-0 w-full ${colors[p.id]}`}
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(DEFAULT_SPLIT[p.id], 25)}%` }}
                transition={{ delay: 0.3 + i * 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="text-xs font-semibold">{p.name}</span>
          </div>
        ))}
      </div>
      <a className="text-sm font-semibold underline underline-offset-4" href="#">
        View receipt on Solana
      </a>
    </motion.div>
  );
}
