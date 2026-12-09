"use client";

import { Button, ErrorLine, StepHead } from "./ui";

const LINES = [
  { icon: "◷", text: "Stocks are only bought when the price is fair, often after the US market opens." },
  { icon: "⛉", text: "Oware can only buy your chosen stocks and gold. It can never send your money anywhere else." },
  { icon: "↺", text: "You can turn this off any time in Settings." },
];

export function AllowStep({
  canAllow,
  busy,
  error,
  onAllow,
  onSkip,
}: {
  /** False for people who signed in with their own wallet: they confirm each buy themselves. */
  canAllow: boolean;
  busy: boolean;
  error: string | null;
  onAllow: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex flex-col gap-7">
      <StepHead title="Let Oware buy at fair prices while you're away." />
      <ul className="flex flex-col gap-4">
        {LINES.map((l) => (
          <li key={l.text} className="flex gap-3.5 text-[15px] leading-relaxed text-clay/85">
            <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-board text-sm text-lime">
              {l.icon}
            </span>
            {l.text}
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3">
        <ErrorLine message={error} />
        {canAllow ? (
          <>
            <Button onClick={onAllow} busy={busy}>
              Allow fair-price buying
            </Button>
            <Button tone="outline" onClick={onSkip} disabled={busy}>
              Not now, I&apos;ll confirm each buy
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-light">
              You signed in with your own Solana wallet, so you&apos;ll confirm each buy from it.
            </p>
            <Button onClick={onSkip}>Continue</Button>
          </>
        )}
      </div>
    </div>
  );
}
