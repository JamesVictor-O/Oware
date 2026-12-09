"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { press } from "@/components/motion";
import { SeedsGrow } from "./seeds";
import { StepHead } from "./ui";

export function ReadyStep({ handle }: { handle: string }) {
  const [copied, setCopied] = useState(false);
  const path = `/pay/${handle}`;
  const url = () => `${window.location.origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the link is still visible to copy by hand */
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Pay me with Oware", url: url() });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    copy();
  }

  return (
    <div className="flex flex-col items-center gap-7 text-center">
      <SeedsGrow size={112} />
      <StepHead title="Your link is ready." sub="Send it to a client. They pay in their currency, you get yours." />

      <div className="flex w-full items-center gap-1.5 rounded-full bg-lime p-1.5 pl-5 text-soil">
        <span className="min-w-0 flex-1 truncate text-left font-semibold">oware.to/{handle}</span>
        <motion.button {...press} onClick={copy} className="relative h-11 w-24 overflow-hidden rounded-full bg-soil text-sm font-semibold text-clay">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={copied ? "y" : "n"}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              className="block"
            >
              {copied ? "Copied ✓" : "Copy"}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <motion.button {...press} onClick={share} className="h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-soil/25">
          Share
        </motion.button>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? "Link copied" : ""}
      </span>

      <div className="flex w-full flex-col items-center gap-4">
        <Link href="/app" className="flex h-14 w-full items-center justify-center rounded-full bg-white font-semibold text-soil">
          Go to my dashboard
        </Link>
        <a href={path} target="_blank" rel="noreferrer" className="text-sm text-muted-light underline decoration-clay/25 underline-offset-4 hover:text-clay">
          Send yourself a test payment
        </a>
      </div>
    </div>
  );
}
