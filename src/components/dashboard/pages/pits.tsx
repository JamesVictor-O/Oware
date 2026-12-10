"use client";

import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AnimatedNumber, RiseItem, Stagger, press } from "@/components/motion";
import { formatMoney } from "@/lib/currencies";
import {
  DEFAULT_SPLIT,
  PITS,
  isUsMarketOpen,
  validateSplit,
  type PitId,
  type SplitRule,
} from "@/lib/split";
import { useApi } from "@/lib/privy/client";
import type { BuyOutcome, BuyPit } from "@/lib/buying";
import type { Profile } from "@/lib/profile";
import { useProfile } from "../app-gate";
import type { Portfolio } from "../data";
import { Icon } from "../icons";
import { useDash } from "../shell";
import { CurrencySwitch, PageHead, StatusPill, card } from "../ui";

export const PIT_DOT: Record<PitId, string> = {
  spend: "bg-lime",
  dollars: "bg-soil/25",
  stocks: "bg-stocks",
  gold: "bg-gold",
};

/** A round example payment per currency for the split preview */
const EXAMPLE: Record<string, number> = { ngn: 100_000, ghs: 1_000, kes: 10_000 };
const noop = () => () => {};

const num = (n: number, max = 2) => n.toLocaleString("en-US", { maximumFractionDigits: max });

/** One honest line under each pit, from the live portfolio. `money` formats US dollars in the chosen currency. */
function pitNote(id: PitId, p: Portfolio | null, money: (usd: number) => string): string {
  if (!p) return "Loading…";
  if (id === "spend") return "Ready to cash out";
  if (id === "dollars") return `Held as ${num(Number(p.pits.dollars.usdc) / 1e6)} USDC`;
  const pit = p.pits[id];
  const waitingUsd = Number(pit.waitingUsdc) / 1e6;
  const waiting = waitingUsd > 0 ? `${money(waitingUsd)} waiting to be bought` : "";
  const asset = pit.asset;
  if (!asset) return waiting || "Not set up yet";
  if (asset.amount <= 0) return waiting || `No ${asset.symbol} yet`;
  const move =
    asset.change24h == null ? "" : ` · ${asset.change24h >= 0 ? "up" : "down"} ${Math.abs(asset.change24h).toFixed(1)}% today`;
  const held = `${num(asset.amount, 4)} ${asset.symbol}${move}`;
  return waiting ? `${held} · ${waiting}` : held;
}

export function PitsPage() {
  const { cur, hidden, ready, local, money, profile, portfolio } = useDash();
  const split = profile?.split ?? DEFAULT_SPLIT;
  // Read the clock on the client only, so the server render never disagrees with it
  const marketOpen = useSyncExternalStore(
    noop,
    () => isUsMarketOpen(),
    () => null,
  );

  return (
    <>
      <PageHead
        title="Your pits"
        sub="Every payment is sown into four pits. Spend is ready to cash out; the rest keeps its value."
        right={<CurrencySwitch />}
      />

      <Stagger className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4" gap={0.06}>
        {PITS.map((p) => (
          <RiseItem
            key={p.id}
            className={`${card} flex min-h-40 flex-col sm:min-h-56 ${p.id === "spend" ? "bg-lime!" : ""}`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2.5 text-[17px]">
                <span
                  className={`size-3 rounded-full ${p.id === "spend" ? "bg-board" : PIT_DOT[p.id]}`}
                />
                {p.name}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${p.id === "spend" ? "bg-white/50" : "bg-page"}`}
              >
                {split[p.id]}% of pay
              </span>
            </div>
            <p className="mt-auto pt-6 text-[2.1rem] sm:pt-8 leading-none tracking-[-0.03em] tabular-nums">
              {hidden ? (
                "••••••"
              ) : !ready ? (
                <span className="text-soil/25">—</span>
              ) : (
                <AnimatedNumber
                  value={local(portfolio?.pits[p.id].usd ?? 0)}
                  swapKey={cur}
                  format={(n) => formatMoney(Math.round(n), cur)}
                />
              )}
            </p>
            <p
              className={`mt-2 text-sm ${p.id === "spend" ? "text-soil/70" : "text-soil/55"}`}
            >
              {pitNote(p.id, portfolio, money)}
            </p>
            {p.id === "stocks" && marketOpen !== null && (
              <div className="mt-3">
                {marketOpen ? (
                  <StatusPill tone="good">
                    US market open · buying at fair prices
                  </StatusPill>
                ) : (
                  <StatusPill tone="wait">
                    Market closed · new slices wait in dollars
                  </StatusPill>
                )}
              </div>
            )}
          </RiseItem>
        ))}
      </Stagger>

      {profile && portfolio && <BuyWaiting autoInvest={profile.auto_invest} portfolio={portfolio} />}

      {profile && <SplitEditor profile={profile} cur={cur} />}
    </>
  );
}

const PIT_LABEL: Record<BuyPit, string> = { stocks: "US stocks", gold: "Gold" };

/** SP-3: what's waiting to be bought, why, and a way to try now. */
function BuyWaiting({ autoInvest, portfolio }: { autoInvest: boolean; portfolio: Portfolio }) {
  const api = useApi();
  const { money, refresh } = useDash();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<BuyOutcome[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const waiting = (["stocks", "gold"] as const).filter((id) => Number(portfolio.pits[id].waitingUsdc) > 0);
  if (!waiting.length && !results) return null;
  const waitingUsd = waiting.reduce((s, id) => s + Number(portfolio.pits[id].waitingUsdc) / 1e6, 0);

  async function buyNow() {
    setBusy(true);
    setError(null);
    try {
      const { results } = await api<{ results: BuyOutcome[] }>("/api/pits/buy", { method: "POST" });
      setResults(results);
      if (results.some((r) => r.status === "bought")) refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${card} mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
      <div className="space-y-1.5">
        {waiting.length > 0 && (
          <p className="text-[17px]">
            {money(waitingUsd)} waiting to be bought for {waiting.map((id) => PIT_LABEL[id]).join(" and ")}
          </p>
        )}
        <p className="text-sm text-soil/55">
          {autoInvest
            ? "Gold is bought at the market price. US stocks are bought only while the US market is open and the price is fair."
            : "Turn on fair-price buying in Settings and Oware will buy these for you."}
        </p>
        {results
          ?.filter((r) => r.status !== "nothing")
          .map((r) => (
            <p key={r.pit} className="flex items-center gap-2 text-sm">
              <StatusPill tone={r.status === "bought" ? "good" : "wait"}>{PIT_LABEL[r.pit]}</StatusPill>
              {r.status === "bought" ? `Bought ${money(Number(r.usdcUnits) / 1e6)}` : r.status === "waiting" ? r.reason : null}
            </p>
          ))}
        {error && <p className="text-sm text-loss">{error}</p>}
      </div>
      {autoInvest && waiting.length > 0 && (
        <motion.button
          {...press}
          onClick={buyNow}
          disabled={busy}
          className="h-12 shrink-0 rounded-full bg-lime px-7 font-medium disabled:cursor-not-allowed disabled:bg-page disabled:text-soil/40"
        >
          {busy ? "Buying…" : "Buy now"}
        </motion.button>
      )}
    </div>
  );
}

/** SP-1: set the four percentages; they must total 100. */
function SplitEditor({ profile, cur }: { profile: Profile; cur: string }) {
  const api = useApi();
  const { setProfile } = useProfile();
  const saved = profile.split;
  const [draft, setDraft] = useState<SplitRule>(profile.split);
  const [justSaved, setJustSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const example = EXAMPLE[cur] ?? 100_000;
  const money = (n: number) => formatMoney(Math.round(n), cur);

  const total = Object.values(draft).reduce((a, b) => a + b, 0);
  const error =
    validateSplit(draft) ?? (draft.spend < 10 ? "Keep at least 10% in Spend so there's always cash to live on." : saveError);

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const { profile: next } = await api<{ profile: Profile }>("/api/profile", { method: "PATCH", body: { split: draft } });
      setProfile(next);
      setJustSaved(true);
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const changed = PITS.some((p) => draft[p.id] !== saved[p.id]);
  const set = (id: PitId, v: number) => {
    setJustSaved(false);
    setSaveError(null);
    setDraft((d) => ({ ...d, [id]: Math.max(0, Math.min(100, v)) }));
  };

  return (
    <Stagger className="grid gap-5 lg:grid-cols-[1.4fr_1fr]" gap={0.07}>
      <RiseItem className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.375rem] tracking-[-0.01em]">Your split</h2>
          <button
            onClick={() => {
              setDraft(DEFAULT_SPLIT);
              setJustSaved(false);
            }}
            className="text-sm text-soil/55 underline-offset-4 hover:text-soil hover:underline"
          >
            Use the suggested split
          </button>
        </div>

        {/* Live preview of the split */}
        <div className="mt-6 flex h-3 gap-1 overflow-hidden rounded-full bg-page">
          {PITS.map((p) => (
            <motion.span
              key={p.id}
              className={`rounded-full ${PIT_DOT[p.id]}`}
              animate={{ flexGrow: draft[p.id] }}
              style={{ flexBasis: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
            />
          ))}
        </div>

        <div className="mt-6 flex flex-col divide-y divide-soil/[0.06]">
          {PITS.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 sm:grid-cols-[10rem_1fr_auto]"
            >
              <span className="flex items-center gap-2.5">
                <span className={`size-3 rounded-full ${PIT_DOT[p.id]}`} />
                <span>
                  {p.name}
                  <span className="block text-xs text-soil/45">{p.hint}</span>
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={draft[p.id]}
                onChange={(e) => set(p.id, Number(e.target.value))}
                aria-label={`${p.name} percentage`}
                className="col-span-2 row-start-2 w-full accent-board sm:col-span-1 sm:row-start-auto"
              />
              <div className="flex items-center gap-1.5">
                <motion.button
                  {...press}
                  onClick={() => set(p.id, draft[p.id] - 5)}
                  aria-label={`Less to ${p.name}`}
                  className="grid size-9 place-items-center rounded-full border border-soil/10"
                >
                  −
                </motion.button>
                <span className="w-12 text-center text-lg tabular-nums">
                  {draft[p.id]}%
                </span>
                <motion.button
                  {...press}
                  onClick={() => set(p.id, draft[p.id] + 5)}
                  aria-label={`More to ${p.name}`}
                  className="grid size-9 place-items-center rounded-full border border-soil/10"
                >
                  <Icon name="plus" size={14} />
                </motion.button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-soil/[0.06] pt-5">
          <div aria-live="polite">
            <p className={`text-lg tabular-nums ${error ? "text-loss" : ""}`}>
              Total {total}%
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={error ?? (justSaved ? "saved" : "ok")}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className={`text-sm ${error ? "text-loss" : justSaved ? "text-gain" : "text-soil/55"}`}
              >
                {error ??
                  (justSaved
                    ? "Saved. Your next payment is sown this way."
                    : "Applies to every payment from now on.")}
              </motion.p>
            </AnimatePresence>
          </div>
          <motion.button
            {...press}
            disabled={!!error || !changed || saving}
            onClick={save}
            className="h-12 rounded-full bg-lime px-7 font-medium disabled:cursor-not-allowed disabled:bg-page disabled:text-soil/40"
          >
            {saving ? "Saving…" : "Save split"}
          </motion.button>
        </div>
      </RiseItem>

      <RiseItem className={`${card} flex flex-col`}>
        <h2 className="text-[1.375rem] tracking-[-0.01em]">
          On a {money(example)} payment
        </h2>
        <p className="mt-1 text-sm text-soil/55">
          What lands in each pit with this split.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {PITS.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-2xl bg-page px-4 py-3.5"
            >
              <span className="flex items-center gap-2.5">
                <span className={`size-2.5 rounded-full ${PIT_DOT[p.id]}`} />
                {p.name}
              </span>
              <span className="tabular-nums">
                {money((example * draft[p.id]) / 100)}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-auto pt-6 text-sm leading-relaxed text-soil/55">
          US stocks are only bought while the US market is open and the price is
          fair. Until then that slice waits in dollars.
        </p>
      </RiseItem>
    </Stagger>
  );
}
