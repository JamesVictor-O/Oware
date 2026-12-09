"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import { motion } from "motion/react";
import { formatMoney } from "@/lib/currencies";
import { SAMPLE_INVOICE } from "@/lib/sample-data";
import { TypeText, useSceneRun, type SceneProps } from "../runtime";

const AMOUNT = SAMPLE_INVOICE.amountNgn.toLocaleString("en-US");
const SYMBOL = formatMoney(0, "ngn").replace("0", "");
const LINK = `oware.to/${SAMPLE_INVOICE.handle}/014`;
const FINAL = 4;

/**
 * Phases: 0 empty · 1 typing amount · 2 typing note · 3 filled · 4 link created.
 */
export function InvoiceScene({ mode }: SceneProps) {
  const [phase, setPhase] = useState(mode === "done" ? FINAL : 0);
  const amountRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const typed = useRef<(() => void) | null>(null);
  const onTyped = () => typed.current?.();

  useSceneRun(mode === "play", async (r) => {
    await r.wait(500);
    await r.move(amountRef.current);
    await r.click();
    setPhase(1);
    await r.until((done) => (typed.current = done));
    await r.move(noteRef.current);
    await r.click();
    setPhase(2);
    await r.until((done) => (typed.current = done));
    setPhase(3);
    await r.move(buttonRef.current);
    await r.click();
    setPhase(4);
  });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between text-sm">
        <span className="text-soil/55">Invoice link</span>
        <span className="rounded-full bg-gold/25 px-2.5 py-1 text-xs font-medium">
          Waiting
        </span>
      </div>

      <Field label="Amount" focused={phase === 1} innerRef={amountRef} className="mt-5">
        <span className="font-display text-[2rem] leading-none font-medium tracking-[-0.03em] tabular-nums">
          {SYMBOL}
          {phase === 1 ? (
            <TypeText text={AMOUNT} speed={80} onDone={onTyped} />
          ) : phase >= 2 ? (
            AMOUNT
          ) : (
            <span className="text-soil/25">0</span>
          )}
        </span>
      </Field>

      <Field label="Note" focused={phase === 2} innerRef={noteRef} className="mt-2.5">
        <span className="block truncate text-[0.95rem]">
          {phase === 2 ? (
            <TypeText text={SAMPLE_INVOICE.note} speed={26} onDone={onTyped} />
          ) : phase >= 3 ? (
            SAMPLE_INVOICE.note
          ) : (
            <span className="text-soil/30">What is it for?</span>
          )}
        </span>
      </Field>

      <div className="mt-2.5 flex items-center justify-between rounded-2xl bg-page px-4 py-3 text-sm">
        <span className="text-soil/55">Expires</span>
        <span>In 7 days</span>
      </div>

      <div className="mt-auto">
        <div ref={buttonRef} className="relative grid h-12">
          <motion.span
            className="col-start-1 row-start-1 grid place-items-center rounded-2xl bg-soil text-sm font-semibold text-clay"
            initial={false}
            animate={phase >= 4 ? { opacity: 0, scale: 0.96 } : { opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
          >
            Create link
          </motion.span>
          <motion.span
            className="col-start-1 row-start-1 flex items-center justify-between rounded-full bg-lime pr-2 pl-5 text-sm font-semibold"
            initial={false}
            animate={phase >= 4 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          >
            {LINK}
            <span className="grid size-8 place-items-center rounded-full bg-soil/10">
              <CopyIcon />
            </span>
          </motion.span>
        </div>
        <div className="mt-3 flex h-8 justify-center">
          <motion.span
            className="rounded-full bg-soil px-3.5 py-1.5 text-xs font-medium text-clay"
            initial={false}
            animate={phase >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
            transition={{ type: "spring", stiffness: 260, damping: 30, delay: 0.15 }}
          >
            Copied ✓
          </motion.span>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  focused,
  innerRef,
  className = "",
  children,
}: {
  label: string;
  focused: boolean;
  innerRef: Ref<HTMLDivElement>;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div ref={innerRef} className={`relative rounded-2xl bg-page px-4 py-3 ${className}`}>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-soil"
        initial={false}
        animate={{ opacity: focused ? 1 : 0 }}
        transition={{ duration: 0.2 }}
      />
      <span className="block text-xs text-soil/50">{label}</span>
      <span className="mt-1.5 block">{children}</span>
    </div>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="8" y="8" width="12" height="12" rx="3" stroke="currentColor" strokeWidth="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
