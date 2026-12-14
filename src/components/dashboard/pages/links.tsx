"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Qr } from "@/components/qr";
import { RiseItem, Stagger, ease, press } from "@/components/motion";
import { formatAmount, getCurrency } from "@/lib/currencies";
import { useApi } from "@/lib/privy/client";
import { useInvoices, type Invoice } from "../data";
import { Icon } from "../icons";
import { useDash } from "../shell";
import {
  CardHead,
  CopyIconButton,
  PageHead,
  Segmented,
  StatusPill,
  card,
} from "../ui";

const EXPIRY = [
  { value: "never", label: "Never" },
  { value: "1d", label: "1 day" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
] as const;
type Expiry = (typeof EXPIRY)[number]["value"];

const STATUS = {
  waiting: { tone: "wait", label: "Waiting" },
  paid: { tone: "good", label: "Paid" },
  expired: { tone: "off", label: "Expired" },
} as const;

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? "Today"
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export function LinksPage() {
  const { cur, profile } = useDash();
  const api = useApi();
  const remote = useInvoices();
  const [created, setCreated] = useState<Invoice[]>([]);
  const links = [...created, ...(remote.data?.invoices ?? []).filter((i) => !created.some((c) => c.id === i.id))];
  const [busy, setBusy] = useState(false);
  const handle = profile?.handle ?? "";
  const base = `oware.to/${handle}`;
  const payUrl = (suffix = "") =>
    typeof window === "undefined" ? "" : `${window.location.origin}/pay/${handle}${suffix}`;
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [expiry, setExpiry] = useState<Expiry>("7d");
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [sharing, setSharing] = useState<Sharing | null>(null);
  // Price the invoice in the home currency, or in US dollars
  const [priceIn, setPriceIn] = useState<"home" | "usd">("home");
  const invoiceCur = priceIn === "usd" ? "usd" : cur;
  const symbol = priceIn === "usd" ? "$" : (getCurrency(cur)?.symbol.trim() ?? cur.toUpperCase());

  async function create() {
    const value = Number(amount.replace(/,/g, ""));
    if (!(value > 0)) return setError("Enter an amount above zero.");
    if (!note.trim())
      return setError("Add a note so your client knows what it's for.");
    setBusy(true);
    setError(null);
    try {
      const { invoice } = await api<{ invoice: Invoice }>("/api/invoices", {
        method: "POST",
        body: { amount: value, currency: invoiceCur, note: note.trim(), expiry },
      });
      setCreated((c) => [invoice, ...c]);
      setFresh(invoice.id);
      setAmount("");
      setNote("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = payUrl();
    if (navigator.share)
      await navigator
        .share({ title: "Pay me with Oware", url })
        .catch(() => {});
    else navigator.clipboard?.writeText(url);
  }

  return (
    <>
      <PageHead
        title="Payment links"
        sub="Clients see the price in their own currency and pay with any token they hold. You receive exactly what you asked for."
      />

      <Stagger className="grid gap-5 lg:grid-cols-[1fr_1.2fr]" gap={0.07}>
        <RiseItem className="relative flex min-w-0 flex-col overflow-hidden rounded-card bg-board p-5 text-clay sm:p-6 lg:p-7">
          <span className="w-fit rounded-full bg-white/10 px-3.5 py-1.5 text-sm">
            Your standing link
          </span>
          <p className="mt-8 text-[clamp(2rem,4vw,2.75rem)] leading-none tracking-[-0.03em]">
            {base}
          </p>
          <p className="mt-3 max-w-sm text-[15px] text-clay/65">
            Share it anywhere. Your client types the amount and pays in their
            currency.
          </p>
          <div className="mt-auto flex flex-wrap gap-2.5 pt-8">
            <CopyButtonLarge text={payUrl()} />
            <motion.button
              {...press}
              onClick={share}
              className="h-12 rounded-full border border-clay/30 px-6 font-medium"
            >
              Share
            </motion.button>
            <motion.button
              {...press}
              onClick={() => setSharing({ title: "Your standing link", url: payUrl() })}
              className="flex h-12 items-center gap-2 rounded-full border border-clay/30 px-5 font-medium"
            >
              <Icon name="qr" size={17} /> QR code
            </motion.button>
            <motion.div {...press}>
              <Link
                href={`/pay/${handle}`}
                className="flex h-12 items-center gap-2 rounded-full px-4 font-medium text-clay/80 hover:text-clay"
              >
                See it as a client <Icon name="out" size={16} />
              </Link>
            </motion.div>
          </div>
        </RiseItem>

        <RiseItem id="new" className={`${card} scroll-mt-6`}>
          <CardHead icon="link" title="New invoice link" />
          <form
            className="mt-6 flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <div className="flex flex-col gap-2">
              <span className="text-sm text-soil/55">Price it in</span>
              <Segmented
                id="invoice-currency-pill"
                label="Price it in"
                className="bg-page"
                options={[
                  { value: "home", label: getCurrency(cur)?.name ?? cur.toUpperCase() },
                  { value: "usd", label: "US dollars" },
                ]}
                value={priceIn}
                onChange={setPriceIn}
              />
            </div>
            <label className="flex flex-col gap-2">
              <span className="text-sm text-soil/55">
                Amount you want to receive
              </span>
              <span className="flex items-center gap-2 rounded-2xl bg-page px-4 focus-within:ring-2 focus-within:ring-lime">
                <span className="text-2xl text-soil/50">{symbol}</span>
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) =>
                    setAmount(e.target.value.replace(/[^\d.,]/g, ""))
                  }
                  placeholder={priceIn === "usd" ? "25.00" : "50,000"}
                  className="h-16 w-full bg-transparent text-3xl tracking-[-0.02em] outline-none placeholder:text-soil/25"
                />
              </span>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-sm text-soil/55">What it&apos;s for</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Brand identity · invoice #015"
                className="h-13 rounded-2xl bg-page px-4 outline-none placeholder:text-soil/30 focus:ring-2 focus:ring-lime"
              />
            </label>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-soil/55">Link expires</span>
              <Segmented
                id="expiry-pill"
                label="Link expires"
                className="bg-page"
                options={[...EXPIRY]}
                value={expiry}
                onChange={setExpiry}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p aria-live="polite" className="text-sm text-loss">
                {error}
              </p>
              <motion.button
                {...press}
                type="submit"
                disabled={busy}
                className="h-12 rounded-full bg-lime px-7 font-medium disabled:opacity-60"
              >
                {busy ? "Creating…" : "Create link"}
              </motion.button>
            </div>
          </form>
        </RiseItem>
      </Stagger>

      <Stagger>
        <RiseItem className={card}>
          <CardHead
            icon="receipt"
            title="Invoice links"
            right={
              <span className="text-sm text-soil/55">{links.length} links</span>
            }
          />
          {remote.data && links.length === 0 && (
            <p className="py-10 text-center text-soil/55">
              No invoice links yet. Create one above for a fixed amount.
            </p>
          )}
          {remote.error && <p className="py-6 text-center text-sm text-loss">{remote.error}</p>}
          <ul className="mt-4 flex flex-col">
            <AnimatePresence initial={false}>
              {links.map((l) => (
                <motion.li
                  key={l.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  transition={{ duration: 0.35, ease }}
                  className="overflow-hidden"
                >
                  <div
                    className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-soil/[0.06] px-2 py-4 transition-colors sm:grid-cols-[1fr_9rem_7rem_auto] ${
                      fresh === l.id ? "rounded-2xl bg-lime/20" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{l.note}</p>
                      <p className="truncate text-sm text-soil/45">
                        {base}/{l.id} · {shortDate(l.createdAt)}
                        {l.expiresAt &&
                          ` · ${l.status === "expired" ? "expired" : "expires"} ${shortDate(l.expiresAt)}`}
                      </p>
                    </div>
                    <p className="text-right text-lg tabular-nums sm:text-left">
                      {formatAmount(l.amount, l.currency)}
                    </p>
                    <div>
                      <StatusPill tone={STATUS[l.status].tone}>
                        {STATUS[l.status].label}
                      </StatusPill>
                    </div>
                    <div className="justify-self-end">
                      {l.status === "waiting" ? (
                        <span className="flex gap-2">
                          <button
                            onClick={() =>
                              setSharing({
                                title: l.note,
                                amount: formatAmount(l.amount, l.currency),
                                url: payUrl(`?invoice=${l.id}`),
                                invoiceId: l.id,
                              })
                            }
                            aria-label={`QR code and Solana Pay for ${l.note}`}
                            className="grid size-10 shrink-0 place-items-center rounded-full border border-soil/10 text-soil/70 transition-colors hover:text-soil"
                          >
                            <Icon name="qr" size={17} />
                          </button>
                          <CopyIconButton
                            text={payUrl(`?invoice=${l.id}`)}
                            label={`Copy link for ${l.note}`}
                          />
                        </span>
                      ) : (
                        <span className="block size-10" />
                      )}
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </RiseItem>
      </Stagger>

      <AnimatePresence>
        {sharing && (
          <ShareSheet
            key={sharing.url}
            sharing={sharing}
            handle={handle}
            onClose={() => setSharing(null)}
            onPaid={remote.refresh}
          />
        )}
      </AnimatePresence>
    </>
  );
}

type Sharing = { title: string; url: string; amount?: string; invoiceId?: string };

/**
 * PL-2: share a link as a QR code, and an invoice as a Solana Pay QR. A wallet that scans the
 * Solana Pay code asks Oware for a ready-made payment (transaction request), so the payer only approves.
 */
function ShareSheet({
  sharing,
  handle,
  onClose,
  onPaid,
}: {
  sharing: Sharing;
  handle: string;
  onClose: () => void;
  onPaid: () => void;
}) {
  const api = useApi();
  const [tab, setTab] = useState<"link" | "solana">(sharing.invoiceId ? "solana" : "link");
  const [paid, setPaid] = useState(false);
  const solanaPay = sharing.invoiceId
    ? `solana:${encodeURIComponent(
        `${window.location.origin}/api/solana-pay?${new URLSearchParams({ handle, invoice: sharing.invoiceId })}`,
      )}`
    : null;
  const local = /localhost|127\.0\.0\.1/.test(window.location.hostname);

  // While the Solana Pay code is on screen, watch for the payment
  useEffect(() => {
    if (!sharing.invoiceId || tab !== "solana" || paid) return;
    const id = setInterval(async () => {
      try {
        const r = await api<{ paid: boolean }>(`/api/solana-pay/status?invoice=${sharing.invoiceId}`);
        if (r.paid) {
          setPaid(true);
          onPaid();
        }
      } catch {
        /* keep watching */
      }
    }, 4000);
    return () => clearInterval(id);
  }, [api, sharing.invoiceId, tab, paid, onPaid]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const value = tab === "solana" && solanaPay ? solanaPay : sharing.url;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 grid place-items-center bg-soil/50 p-4"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Share ${sharing.title}`}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.25, ease }}
        onClick={(e) => e.stopPropagation()}
        className={`${card} flex w-full max-w-md flex-col items-center gap-5 text-center`}
      >
        <div className="flex w-full items-start justify-between gap-4 text-left">
          <div className="min-w-0">
            <p className="truncate text-lg">{sharing.title}</p>
            {sharing.amount && <p className="text-sm text-soil/55">{sharing.amount}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-soil/10 text-soil/70 hover:text-soil"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {solanaPay && (
          <div className="flex w-fit rounded-full bg-page p-1" role="tablist">
            {(["solana", "link"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className="relative h-10 rounded-full px-5 text-[15px]"
              >
                {tab === t && (
                  <motion.span
                    layoutId="share-tab"
                    className="absolute inset-0 rounded-full bg-lime"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <span className="relative">{t === "solana" ? "Pay in a wallet" : "Open the page"}</span>
              </button>
            ))}
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {paid ? (
            <motion.div
              key="paid"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex size-56 flex-col items-center justify-center gap-3"
            >
              <span className="grid size-20 place-items-center rounded-full bg-lime">
                <Icon name="check" size={34} />
              </span>
              <p className="text-lg">Paid. Your pay landed.</p>
            </motion.div>
          ) : (
            <motion.div key={value} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Qr
                value={value}
                label={tab === "solana" ? "Solana Pay QR code" : "Payment link QR code"}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <p className="max-w-xs text-sm text-soil/55">
          {paid
            ? "It's in your pits now."
            : tab === "solana"
              ? "Your client scans this with Phantom, Solflare or another Solana wallet and approves one payment. Watching for it now…"
              : "Your client scans this with their phone camera to open the payment page."}
        </p>
        {tab === "solana" && local && !paid && (
          <p className="max-w-xs text-xs text-loss">
            Wallets can&apos;t reach localhost. Solana Pay works once Oware is deployed.
          </p>
        )}

        <div className="flex w-full gap-2.5">
          <CopyButtonLarge text={value} label={tab === "solana" ? "Copy Solana Pay link" : "Copy link"} />
        </div>
      </motion.div>
    </motion.div>
  );
}

function CopyButtonLarge({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <motion.button
      {...press}
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
      className="relative h-12 min-w-36 overflow-hidden rounded-full bg-lime px-6 font-medium text-soil"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? "done" : "copy"}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          className="block"
        >
          {copied ? "Copied ✓" : label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
