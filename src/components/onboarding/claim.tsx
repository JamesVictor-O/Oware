"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LAUNCH_CURRENCIES } from "@/lib/currencies";
import { handleProblem } from "@/lib/profile";
import { Button, Spinner, StepHead } from "./ui";

type Check =
  | { state: "idle" | "checking" | "ok" }
  | { state: "no"; reason: string; suggestion?: string };

const CURRENCY_LABEL: Record<string, string> = { ngn: "₦ NGN", ghs: "₵ GHS", kes: "KSh KES" };

export function ClaimStep({
  handle,
  currency,
  onHandle,
  onCurrency,
  onNext,
}: {
  handle: string;
  currency: string;
  onHandle: (h: string) => void;
  onCurrency: (c: string) => void;
  onNext: () => void;
}) {
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const local = handle ? handleProblem(handle) : null;

  // Debounced availability check (300ms); stale answers are aborted
  useEffect(() => {
    if (!handle || local) return;
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      setCheck({ state: "checking" });
      try {
        const res = await fetch(`/api/handle?name=${encodeURIComponent(handle)}`, { signal: ctrl.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setCheck(body.available ? { state: "ok" } : { state: "no", reason: body.reason, suggestion: body.suggestion });
      } catch (e) {
        if (!ctrl.signal.aborted)
          setCheck({ state: "no", reason: (e as Error).message || "We couldn't check that link. Try again." });
      }
    }, 300);
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [handle, local]);

  const status: Check = local ? { state: "no", reason: local } : handle ? check : { state: "idle" };
  const ok = status.state === "ok";

  return (
    <form
      className="flex flex-col gap-7"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onNext();
      }}
    >
      <StepHead title="Claim your link." sub="Clients pay you here. Short and easy to say works best." />

      <div className="flex flex-col gap-2.5">
        <label htmlFor="handle" className="text-sm font-medium text-muted-light">
          Your link
        </label>
        <div
          className={`flex h-14 items-center rounded-full bg-soil pr-4 pl-5 ring-1 transition-shadow focus-within:ring-2 ${
            status.state === "no" ? "ring-gold/60 focus-within:ring-gold" : "ring-line focus-within:ring-lime"
          }`}
        >
          <span className="text-muted-light select-none">oware.to/</span>
          <input
            id="handle"
            value={handle}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={20}
            onChange={(e) => {
              onHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
              setCheck({ state: "idle" });
            }}
            aria-describedby="handle-status"
            className="h-full min-w-0 flex-1 bg-transparent font-medium text-clay outline-none"
          />
          <span className="grid size-6 place-items-center" aria-hidden>
            {status.state === "checking" && <Spinner />}
            {ok && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="grid size-6 place-items-center rounded-full bg-lime text-xs font-bold text-soil"
              >
                ✓
              </motion.span>
            )}
          </span>
        </div>
        <p id="handle-status" aria-live="polite" className="min-h-5 px-1 text-sm">
          <AnimatePresence mode="wait" initial={false}>
            {status.state === "no" ? (
              <motion.span key="no" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-gold">
                {status.suggestion ? (
                  <>
                    {status.reason.replace(/\.$/, "")}, try{" "}
                    <button type="button" onClick={() => onHandle(status.suggestion!)} className="font-semibold underline underline-offset-4">
                      {status.suggestion}
                    </button>
                  </>
                ) : (
                  status.reason
                )}
              </motion.span>
            ) : ok ? (
              <motion.span key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-lime">
                It&apos;s yours if you want it.
              </motion.span>
            ) : null}
          </AnimatePresence>
        </p>
      </div>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium text-muted-light">Your currency</legend>
        <div className="flex gap-2">
          {LAUNCH_CURRENCIES.map((c) => {
            const active = c.code === currency;
            return (
              <button
                key={c.code}
                type="button"
                aria-pressed={active}
                onClick={() => onCurrency(c.code)}
                className={`relative h-12 flex-1 rounded-full text-sm font-semibold transition-colors ${
                  active ? "text-soil" : "text-clay ring-1 ring-inset ring-line hover:ring-clay/30"
                }`}
              >
                {active && (
                  <motion.span layoutId="onboard-currency" className="absolute inset-0 rounded-full bg-lime" />
                )}
                <span className="relative">{CURRENCY_LABEL[c.code] ?? c.code.toUpperCase()}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <Button type="submit" disabled={!ok}>
        Continue
      </Button>
    </form>
  );
}
