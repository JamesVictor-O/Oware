"use client";

import { useRef } from "react";

/** Six-digit code: auto-advances, Backspace steps back, paste fills every box. */
export function CodeInput({
  value,
  onChange,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  function set(from: number, text: string) {
    const clean = text.replace(/\D/g, "");
    if (!clean) return;
    const next = (value.slice(0, from) + clean).slice(0, 6);
    onChange(next);
    refs.current[Math.min(next.length, 5)]?.focus();
  }

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          maxLength={6}
          onChange={(e) => set(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            set(0, e.clipboardData.getData("text"));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              const at = d ? i : Math.max(i - 1, 0);
              onChange(value.slice(0, at));
              refs.current[at]?.focus();
            } else if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
          }}
          onFocus={(e) => e.target.select()}
          className={`h-14 w-full min-w-0 rounded-2xl bg-soil text-center font-display text-2xl font-bold text-clay outline-none ring-1 transition-shadow focus:ring-2 focus:ring-lime disabled:opacity-60 ${
            invalid ? "ring-gold" : "ring-line"
          }`}
        />
      ))}
    </div>
  );
}
