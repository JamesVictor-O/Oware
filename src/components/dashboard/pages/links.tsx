"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiseItem, Stagger, ease, press } from "@/components/motion";
import { getCurrency } from "@/lib/currencies";
import {
  SAMPLE_FX,
  SAMPLE_LINKS,
  SAMPLE_USER,
  type InvoiceLink,
} from "@/lib/sample-data";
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

const base = `oware.to/${SAMPLE_USER.handle}`;

function expiryDate(e: Expiry) {
  if (e === "never") return undefined;
  const days = { "1d": 1, "7d": 7, "30d": 30 }[e];
  return new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function LinksPage() {
  const { cur, money } = useDash();
  const [links, setLinks] = useState<InvoiceLink[]>(SAMPLE_LINKS);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [expiry, setExpiry] = useState<Expiry>("7d");
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const symbol = getCurrency(cur)?.symbol.trim() ?? cur.toUpperCase();

  function create() {
    const value = Number(amount.replace(/,/g, ""));
    if (!(value > 0)) return setError("Enter an amount above zero.");
    if (!note.trim())
      return setError("Add a note so your client knows what it's for.");
    const id = `inv-${String(15 + links.length - SAMPLE_LINKS.length).padStart(3, "0")}`;
    setLinks((l) => [
      {
        id,
        note: note.trim(),
        ngn: Math.round(value / SAMPLE_FX[cur].rate),
        status: "waiting",
        created: "Just now",
        expires: expiryDate(expiry),
      },
      ...l,
    ]);
    setFresh(id);
    setAmount("");
    setNote("");
    setError(null);
  }

  async function share() {
    const url = `https://${base}`;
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
            <CopyButtonLarge text={`https://${base}`} />
            <motion.button
              {...press}
              onClick={share}
              className="h-12 rounded-full border border-clay/30 px-6 font-medium"
            >
              Share
            </motion.button>
            <motion.div {...press}>
              <Link
                href={`/pay/${SAMPLE_USER.handle}`}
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
                  placeholder="50,000"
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
                className="h-12 rounded-full bg-lime px-7 font-medium"
              >
                Create link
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
                        {base}/{l.id} · {l.created}
                        {l.expires &&
                          ` · ${l.status === "expired" ? "expired" : "expires"} ${l.expires}`}
                      </p>
                    </div>
                    <p className="text-right text-lg tabular-nums sm:text-left">
                      {money(l.ngn)}
                    </p>
                    <div>
                      <StatusPill tone={STATUS[l.status].tone}>
                        {STATUS[l.status].label}
                      </StatusPill>
                    </div>
                    <div className="justify-self-end">
                      {l.status === "waiting" ? (
                        <CopyIconButton
                          text={`https://${base}/${l.id}`}
                          label={`Copy link for ${l.note}`}
                        />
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
    </>
  );
}

function CopyButtonLarge({ text }: { text: string }) {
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
          {copied ? "Copied ✓" : "Copy link"}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
