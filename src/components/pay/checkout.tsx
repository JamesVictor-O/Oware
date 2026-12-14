"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { LogoMark } from "@/components/brand/logo";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { AnimatedNumber, press } from "@/components/motion";
import { Icon } from "@/components/dashboard/icons";
import type { BuildResponse, ConfirmResponse, PayerToken, QuoteResponse } from "@/lib/checkout/types";
import { formatAmount, formatPayerMoney, getCurrency, PAYER_CURRENCIES, payerCurrencyFromLocale } from "@/lib/currencies";
import { DEFAULT_SPLIT, PITS } from "@/lib/split";
import type { PublicProfile } from "@/lib/profile";
import { USDC_MINT } from "@/lib/solana/constants";
import { DirectPay, type DirectPaid } from "./direct-pay";

/**
 * Payer checkout (PRD journey 2, CO-1 to CO-6).
 * Prices come from /api/checkout/quote (re-quoted every 30 seconds), the transaction from
 * /api/checkout/build, and the payment is verified on-chain by /api/checkout/confirm.
 */
export type Payer = {
  /** Connected Solana wallet, or null until the payer connects one */
  address: string | null;
  /** The wallet app's name, e.g. Phantom, so the payer knows which one is connected */
  name: string | null;
  /** Opens the wallet picker; null when wallet connect isn't configured */
  connect: (() => void) | null;
  /** Signs and sends a base64 transaction, resolving to its base58 signature */
  sign: ((transaction: string) => Promise<string>) | null;
  /** Disconnects the wallet so the payer can pick another one */
  disconnect: (() => Promise<void>) | null;
};

type Stage = "choose" | "paying" | "confirming" | "done";
type Receipt = {
  signature: string;
  explorer: string;
  confirmed: boolean;
  payer: { currency: string; amount: number };
  spend: { symbol: string; amount: number };
};

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const noop = () => () => {};
const localeCurrency = () => payerCurrencyFromLocale(navigator.language);

function formatToken(n: number) {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return n.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data as T;
}

/** Wallet errors in one plain sentence. */
function walletProblem(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  if (/reject|cancel|denied|declined|closed/i.test(msg)) return "You cancelled the payment in your wallet. Nothing was taken.";
  if (/insufficient|lamports|0x1\b/i.test(msg)) return "Your wallet doesn't have enough to cover this payment and its network fee.";
  return "Your wallet couldn't send the payment. Nothing was taken. Try again.";
}

/** Loads a quote, keeps the last one while refreshing, and re-quotes every lock period (CO-5). */
function useQuote(url: string | null, paused: boolean) {
  const [state, setState] = useState<{ url: string; data: QuoteResponse | null; error: string | null; at: number } | null>(null);
  const seq = useRef(0);

  const load = useCallback(() => {
    if (!url) return;
    const n = ++seq.current;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (n !== seq.current) return;
        if (!res.ok) setState({ url, data: null, error: body.error ?? "Prices are unavailable right now.", at: Date.now() });
        else setState({ url, data: body as QuoteResponse, error: null, at: Date.now() });
      })
      .catch(() => n === seq.current && setState((s) => ({ url, data: s?.data ?? null, error: "You seem to be offline.", at: Date.now() })));
  }, [url]);

  useEffect(() => {
    if (paused) return;
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [load, paused]);

  // Keep showing the last quote while a new one loads (amount typed, currency or wallet changed)
  const current = url ? state : null;
  return {
    quote: current?.data ?? null,
    error: current?.error ?? null,
    at: current?.at ?? 0,
    /** The quote for exactly this URL (with this wallet) hasn't arrived yet */
    loading: !!url && state?.url !== url,
  };
}

/** Seconds left on the rate lock, ticking once a second. */
function useLockSeconds(at: number, lock: number) {
  const [now, setNow] = useState(at);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, Math.min(lock, lock - Math.floor((Math.max(now, at) - at) / 1000)));
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function Checkout({
  receiver,
  invoiceId,
  payer,
}: {
  receiver: PublicProfile;
  invoiceId: string | null;
  payer: Payer;
}) {
  const handle = receiver.handle;
  const detected = useSyncExternalStore(noop, localeCurrency, () => "usd");
  const [chosenCurrency, setChosenCurrency] = useState<string | null>(null);
  const payerCurrency = chosenCurrency ?? detected;

  const [amountText, setAmountText] = useState("");
  const amount = useDebounced(Number(amountText.replace(/[^\d.]/g, "")) || 0, 400);

  const [stage, setStage] = useState<Stage>("choose");
  const [problem, setProblem] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [mint, setMint] = useState<string | null>(null);
  // "Pay without connecting": QR or copy the address
  const [direct, setDirect] = useState(false);
  const [scope, animate] = useAnimate();

  const params = new URLSearchParams({ handle, payer: payerCurrency });
  if (invoiceId) params.set("invoice", invoiceId);
  else if (amount > 0) params.set("amount", String(amount));
  if (payer.address) params.set("wallet", payer.address);
  const url = invoiceId || amount > 0 ? `/api/checkout/quote?${params}` : null;

  const { quote, error, at, loading } = useQuote(url, stage !== "choose" || direct);
  const lock = quote?.lockSeconds ?? 30;
  const seconds = useLockSeconds(at, lock);

  const tokens = quote?.wallet?.tokens ?? [];
  const token = tokens.find((t) => t.mint === mint) ?? tokens.find((t) => t.ok && t.enough) ?? null;
  const feeProblem = quote?.wallet?.feeProblem ?? null;
  const currency = quote?.currency ?? receiver.home_currency;
  const busy = stage === "paying" || stage === "confirming";

  function choose(t: PayerToken) {
    setMint(t.mint);
    setProblem(null);
    if (!t.ok || !t.enough) animate(`[data-token="${t.mint}"]`, { x: [0, -8, 8, -5, 5, 0] }, { duration: 0.4 });
  }

  async function pay() {
    if (!payer.address) return payer.connect?.();
    if (!quote || !token?.ok || !token.enough || !payer.sign) return;
    setProblem(null);
    setStage("paying");
    try {
      const built = await post<BuildResponse>("/api/checkout/build", {
        handle,
        invoice: invoiceId ?? undefined,
        amount: invoiceId ? undefined : quote.amount,
        payerCurrency,
        wallet: payer.address,
        mint: token.mint,
      });

      let signature: string;
      try {
        signature = await payer.sign(built.transaction);
      } catch (e) {
        throw new Error(walletProblem(e));
      }

      setStage("confirming");
      let confirmed: ConfirmResponse = { status: "pending" };
      for (let i = 0; i < 8 && confirmed.status === "pending"; i++) {
        confirmed = await post<ConfirmResponse>("/api/checkout/confirm", { checkoutId: built.checkoutId, signature });
      }
      setReceipt({
        signature,
        explorer: confirmed.status === "paid" ? confirmed.explorer : `https://explorer.solana.com/tx/${signature}`,
        confirmed: confirmed.status === "paid",
        payer: built.payer,
        spend: built.spend,
      });
      setStage("done");
    } catch (e) {
      setProblem((e as Error).message);
      setStage("choose");
    }
  }

  function directPaid(paid: DirectPaid) {
    setReceipt({
      signature: paid.signature,
      explorer: paid.explorer,
      confirmed: true,
      payer: paid.payer,
      spend: { symbol: "USDC", amount: Number(paid.amountText) },
    });
    setStage("done");
  }

  const needsAmount = !invoiceId;
  const ready = !!quote && !!token?.ok && token.enough && !feeProblem && !!payer.sign;
  // Connected, but this wallet can't pay: offer the QR/address route and another wallet instead of a dead end
  const stuck =
    !!payer.address && !!quote?.wallet && !loading && !busy && (!!feeProblem || !tokens.some((t) => t.ok && t.enough));
  // The fee reason comes first: a wallet holding only a little SOL isn't empty, it's short on fees
  const stuckMessage =
    feeProblem ??
    (!tokens.length
      ? "This wallet is empty, so it can't pay this. Pay from another wallet or an exchange instead."
      : "None of the tokens in this wallet cover this payment. Pick another wallet or pay by address.");

  async function switchWallet() {
    setMint(null);
    setProblem(null);
    await payer.disconnect?.().catch(() => {});
    payer.connect?.();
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
          {payer.address && payer.disconnect && stage !== "done" && !busy ? (
            <button
              onClick={switchWallet}
              className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs text-muted"
              aria-label="Use another wallet"
            >
              <Icon name="shield" size={14} />
              {payer.name ? `${payer.name} · ` : ""}
              {short(payer.address)}
              <span className="font-semibold text-soil">Switch</span>
            </button>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <Icon name="shield" size={14} />
              {payer.address ? short(payer.address) : "Secured on Solana"}
            </span>
          )}
        </header>

        <section className="rounded-[1.75rem] bg-soil p-5 text-clay">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-muted-light">Paying oware.to/{handle}</p>
              {quote?.invoice && <p className="truncate text-sm text-muted-light">{quote.invoice.note}</p>}
            </div>
            <label className="flex shrink-0 items-center gap-1 rounded-full bg-board px-2.5 py-1 text-xs">
              <span className="sr-only">Show prices in</span>
              <select
                value={payerCurrency}
                disabled={busy || direct || stage === "done"}
                onChange={(e) => setChosenCurrency(e.target.value)}
                className="cursor-pointer bg-transparent font-semibold uppercase outline-none"
              >
                {[...new Set([payerCurrency, ...PAYER_CURRENCIES])].map((c) => (
                  <option key={c} value={c} className="text-soil">
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {needsAmount && stage !== "done" && (
            <label className="mt-4 block">
              <span className="text-sm text-muted-light">How much should {handle} receive?</span>
              <span className="mt-1 flex items-baseline gap-1 border-b border-line pb-1 focus-within:border-lime">
                <span className="font-display text-2xl font-bold text-muted-light">
                  {getCurrency(currency)?.symbol.trim() ?? currency.toUpperCase()}
                </span>
                <input
                  inputMode="decimal"
                  autoFocus
                  placeholder="0"
                  value={amountText}
                  disabled={busy || direct}
                  onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,]/g, ""))}
                  className="font-display w-full bg-transparent text-3xl font-extrabold outline-none placeholder:text-muted"
                />
              </span>
            </label>
          )}

          {quote ? (
            <>
              <p className="font-display mt-3 text-5xl font-extrabold tabular-nums">
                You pay{" "}
                <AnimatedNumber
                  value={quote.payer.amount}
                  format={(n) => formatPayerMoney(n, quote.payer.currency)}
                  swapKey={quote.payer.currency}
                />
              </p>
              <p className="mt-2 inline-flex rounded-full bg-board px-3 py-1 text-sm">
                {handle} receives exactly{" "}
                <b className="ml-1 text-lime">{formatAmount(quote.amount, quote.currency)}</b>
              </p>
            </>
          ) : (
            !needsAmount &&
            !error && <div className="mt-3 h-[5.5rem] animate-pulse rounded-2xl bg-board" aria-label="Loading the price" />
          )}
        </section>

        {error && stage === "choose" && (
          <p role="alert" className="rounded-2xl bg-loss/10 px-4 py-3 text-sm text-loss">
            {error}
          </p>
        )}

        <AnimatePresence mode="wait">
          {stage !== "done" && direct && quote ? (
            <motion.div key="direct" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <DirectPay
                request={{
                  handle,
                  invoice: invoiceId ?? undefined,
                  amount: invoiceId ? undefined : quote.amount,
                  payerCurrency,
                }}
                onPaid={directPaid}
                onBack={() => setDirect(false)}
              />
            </motion.div>
          ) : stage !== "done" ? (
            <motion.div key="choose" exit={{ opacity: 0, y: -10 }} className="flex flex-col gap-3.5">
              {payer.address && quote && !(stuck && !tokens.length) && (
                <TokenList
                  tokens={tokens}
                  loading={loading && !quote.wallet}
                  selected={token?.mint ?? null}
                  onChoose={choose}
                  disabled={busy}
                />
              )}

              <AnimatePresence mode="wait" initial={false}>
                {problem ? (
                  <Note key="problem" tone="loss">
                    {problem}
                  </Note>
                ) : stuck ? (
                  <Note key="stuck" tone="info">
                    {stuckMessage}
                  </Note>
                ) : token && !token.ok ? (
                  <Note key={`blocked-${token.mint}`} tone="loss">
                    We can&apos;t accept {token.symbol}. {token.reason}
                  </Note>
                ) : token && !token.enough ? (
                  <Note key={`short-${token.mint}`} tone="loss">
                    You need about {formatToken(token.needed)} {token.symbol}, and this wallet has {formatToken(token.balance)}.
                  </Note>
                ) : quote && token ? (
                  <motion.p
                    key="lock"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-2 px-1 text-sm text-muted"
                  >
                    <LockRing seconds={seconds} lock={lock} />
                    {busy ? "Rate locked" : `Rate locked for 0:${String(seconds).padStart(2, "0")}`}
                  </motion.p>
                ) : null}
              </AnimatePresence>

              <motion.button
                {...press}
                disabled={busy || (stuck ? false : payer.address ? !ready : !payer.connect)}
                onClick={stuck ? () => setDirect(true) : pay}
                className="relative h-14 overflow-hidden rounded-full bg-soil font-semibold text-clay disabled:bg-muted-light disabled:text-clay/80"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${stage}-${!!payer.address}-${stuck}`}
                    initial={{ y: 18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -18, opacity: 0 }}
                    className="block"
                  >
                    {stuck
                      ? "Pay by QR code or address"
                      : !payer.address
                      ? payer.connect
                        ? "Connect a wallet to pay"
                        : "Wallet connect isn't set up yet"
                      : stage === "paying"
                        ? "Confirm in your wallet…"
                        : stage === "confirming"
                          ? "Confirming on Solana…"
                          : quote && token
                            ? `Pay ${formatPayerMoney(quote.payer.amount, quote.payer.currency)} with ${token.symbol}`
                            : needsAmount && !quote
                              ? "Enter an amount"
                              : "Pick a token"}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
              {stuck && payer.disconnect ? (
                <button
                  onClick={switchWallet}
                  className="-mt-1 mx-auto text-sm font-semibold text-muted underline underline-offset-4"
                >
                  Use another wallet
                </button>
              ) : (
                quote &&
                !busy && (
                  <button
                    onClick={() => setDirect(true)}
                    className="-mt-1 mx-auto text-sm font-semibold text-muted underline underline-offset-4"
                  >
                    {payer.address ? "Pay by QR code or address instead" : "Rather not connect? Pay by QR code or address"}
                  </button>
                )
              )}
              {token && token.mint !== USDC_MINT && ready && (
                <p className="-mt-1 px-1 text-center text-xs text-muted">
                  Any change from the conversion stays in your wallet as USDC.
                </p>
              )}
            </motion.div>
          ) : (
            receipt && quote && <Sown key="done" name={handle} receipt={receipt} quote={quote} />
          )}
        </AnimatePresence>

        <CoingeckoAttribution className="px-1 text-center" />
      </motion.div>
    </main>
  );
}

function Note({ tone, children }: { tone: "loss" | "info"; children: React.ReactNode }) {
  return (
    <motion.p
      role="alert"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className={
        tone === "loss" ? "rounded-2xl bg-loss/10 px-4 py-3 text-sm text-loss" : "rounded-2xl bg-white px-4 py-3 text-sm text-soil"
      }
    >
      {children}
    </motion.p>
  );
}

function TokenList({
  tokens,
  loading,
  selected,
  onChoose,
  disabled,
}: {
  tokens: PayerToken[];
  loading: boolean;
  selected: string | null;
  onChoose: (t: PayerToken) => void;
  disabled: boolean;
}) {
  if (loading)
    return (
      <div className="flex flex-col gap-2" aria-label="Checking your wallet">
        <p className="px-1 text-sm font-semibold">Checking your wallet…</p>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[3.25rem] animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
    );

  if (!tokens.length)
    return (
      <p className="rounded-2xl bg-white px-4 py-3.5 text-sm text-muted">
        This wallet has no tokens we can price. Add USDC or SOL and try again.
      </p>
    );

  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-sm font-semibold">Pay with a token you hold</p>
      {tokens.map((t) => {
        const active = t.mint === selected;
        const usable = t.ok && t.enough;
        return (
          <motion.button
            key={t.mint}
            data-token={t.mint}
            layout
            disabled={disabled}
            onClick={() => onChoose(t)}
            className={`relative flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-left ${usable ? "" : "opacity-70"}`}
          >
            {active && (
              <motion.span
                layoutId="token-ring"
                className={`absolute inset-0 rounded-2xl border-2 ${usable ? "border-soil" : "border-loss"}`}
              />
            )}
            <span className="relative flex min-w-0 flex-col">
              <span className="font-semibold">{t.symbol}</span>
              <span className="text-xs text-muted">You have {formatToken(t.balance)}</span>
            </span>
            <span className={`relative text-right text-sm ${t.ok ? "text-muted" : "font-semibold text-loss"}`}>
              {!t.ok ? "Not accepted" : t.enough ? `${formatToken(t.needed)} ${t.symbol}` : "Not enough"}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

function LockRing({ seconds, lock }: { seconds: number; lock: number }) {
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
        animate={{ strokeDashoffset: c * (1 - seconds / lock) }}
        transition={{ duration: 1, ease: "linear" }}
      />
    </svg>
  );
}

/** Success: the payment is "sown" into the receiver's pits, with the receipt (CO-6). */
function Sown({ name, receipt, quote }: { name: string; receipt: Receipt; quote: QuoteResponse }) {
  const colors = { spend: "bg-soil", dollars: "bg-white", stocks: "bg-stocks", gold: "bg-gold" } as const;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-4 py-2">
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className="grid size-16 place-items-center rounded-full bg-lime text-2xl"
      >
        ✓
      </motion.span>
      <p className="font-display text-center text-2xl font-bold">
        {receipt.confirmed ? `Paid. ${name} has been notified.` : "Sent. It's still confirming on Solana."}
      </p>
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

      <dl className="w-full divide-y divide-page rounded-2xl bg-white px-4 text-sm">
        <Row label={`${name} received`} value={formatAmount(quote.amount, quote.currency)} />
        <Row label="You paid" value={formatPayerMoney(receipt.payer.amount, receipt.payer.currency)} />
        <Row label="Spent" value={`${formatToken(receipt.spend.amount)} ${receipt.spend.symbol}`} />
        <Row label="Transaction" value={short(receipt.signature)} />
      </dl>
      <a
        className="text-sm font-semibold underline underline-offset-4"
        href={receipt.explorer}
        target="_blank"
        rel="noreferrer"
      >
        View receipt on Solana
      </a>
    </motion.div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
