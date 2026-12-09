"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiseItem, Stagger, press } from "@/components/motion";
import { HOME_CURRENCIES } from "@/lib/currencies";
import { useApi } from "@/lib/privy/client";
import { handleProblem } from "@/lib/profile";
import { SAMPLE_BANKS } from "@/lib/sample-data";
import { Icon } from "../icons";
import type { Profile } from "@/lib/profile";
import { useProfile } from "../app-gate";
import { useDash, useDisplayName } from "../shell";
import { AccountCard } from "./account-card";
import { CardHead, PageHead, card } from "../ui";

export function SettingsPage() {
  const { profile } = useProfile();
  // The form starts from the saved profile, so it mounts once that has loaded
  return profile ? <SettingsForm profile={profile} /> : null;
}

function SettingsForm({ profile }: { profile: Profile }) {
  const { setCur } = useDash();
  const { setProfile } = useProfile();
  const { name } = useDisplayName();
  const api = useApi();
  const [handle, setHandle] = useState(profile.handle);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [home, setHome] = useState(profile.home_currency);
  const [notify, setNotify] = useState({
    email: true,
    app: true,
    weekly: false,
  });
  const [saved, setSaved] = useState(false);
  const [bankNote, setBankNote] = useState(false);

  const handleError = handleProblem(handle) ?? saveError;
  const touch = () => {
    setSaved(false);
    setSaveError(null);
  };
  const changed = handle !== profile.handle || home !== profile.home_currency;

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const { profile: next } = await api<{ profile: Profile }>("/api/profile", {
        method: "PATCH",
        body: { handle, home_currency: home },
      });
      setProfile(next);
      setCur(next.home_currency);
      setSaved(true);
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHead
        title="Settings"
        sub="Your profile, the currency you think in, and where your money goes."
        right={
          <div className="flex items-center gap-3">
            <AnimatePresence>
              {saved && (
                <motion.span
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5 text-sm text-gain"
                >
                  <Icon name="check" size={15} /> Saved
                </motion.span>
              )}
            </AnimatePresence>
            <motion.button
              {...press}
              disabled={!!handleError || !changed || saving}
              onClick={save}
              className="h-12 rounded-full bg-lime px-7 font-medium disabled:cursor-not-allowed disabled:bg-white disabled:text-soil/40"
            >
              {saving ? "Saving…" : "Save changes"}
            </motion.button>
          </div>
        }
      />

      <Stagger className="grid gap-5 lg:grid-cols-2" gap={0.06}>
        <RiseItem className={card}>
          <CardHead icon="home" title="Profile" />
          <div className="mt-6 flex flex-col gap-5">
            <Field label="Your name">
              <span className="flex h-13 items-center rounded-2xl bg-page px-4 text-soil/70">
                {name}
                <span className="ml-auto text-xs text-soil/40">From your sign-in</span>
              </span>
            </Field>
            <Field label="Your link" error={handleError}>
              <span className="flex h-13 items-center rounded-2xl bg-page px-4 focus-within:ring-2 focus-within:ring-lime">
                <span className="text-soil/45">oware.to/</span>
                <input
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value.toLowerCase());
                    touch();
                  }}
                  aria-invalid={!!handleError}
                  className="h-full w-full bg-transparent outline-none"
                />
              </span>
            </Field>
          </div>
        </RiseItem>

        <RiseItem className={card}>
          <CardHead icon="coins" title="Home currency" />
          <p className="mt-2 text-sm text-soil/55">
            Amounts are shown in this currency first. You can switch any time.
          </p>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {HOME_CURRENCIES.map((c) => {
              const active = c.code === home;
              return (
                <button
                  key={c.code}
                  disabled={!c.launch}
                  onClick={() => {
                    setHome(c.code);
                    touch();
                  }}
                  aria-pressed={active}
                  className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? "border-board bg-page"
                      : "border-soil/10 hover:bg-page"
                  }`}
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-full bg-board text-lime ${
                      c.symbol.trim().length > 2 ? "text-[10px]" : "text-sm"
                    }`}
                  >
                    {c.symbol.trim()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{c.name}</span>
                    <span className="block truncate text-xs text-soil/45">
                      {c.launch ? c.country : "Coming soon"}
                    </span>
                  </span>
                  {active && <Icon name="check" size={16} />}
                </button>
              );
            })}
          </div>
        </RiseItem>

        <RiseItem className={card}>
          <CardHead icon="card" title="Bank accounts" />
          <ul className="mt-5 flex flex-col gap-2.5">
            {SAMPLE_BANKS.map((b, i) => (
              <li
                key={b.id}
                className="flex items-center gap-3.5 rounded-2xl bg-page p-4"
              >
                <span className="grid size-11 place-items-center rounded-full bg-board text-sm font-medium text-lime">
                  {b.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="flex-1">
                  {b.name} ••{b.mask}
                  <span className="block text-sm text-soil/45">{name} · sandbox account</span>
                </span>
                {i === 0 && (
                  <span className="rounded-full bg-white px-3 py-1 text-xs">
                    Default
                  </span>
                )}
              </li>
            ))}
          </ul>
          <button
            onClick={() => setBankNote(true)}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-soil/20 text-[15px] text-soil/70 hover:text-soil"
          >
            <Icon name="plus" size={16} /> Add a bank account
          </button>
          {bankNote && (
            <p className="mt-2 text-sm text-soil/55">
              Adding banks opens with live cash-outs. For now, payouts use the
              sandbox.
            </p>
          )}
        </RiseItem>

        <RiseItem className={card}>
          <CardHead icon="bell" title="Notifications" />
          <div className="mt-4 flex flex-col divide-y divide-soil/[0.06]">
            <Toggle
              label="Email me when pay lands"
              hint="“Your pay landed. ₦30,000 is ready to spend.”"
              on={notify.email}
              onChange={(v) => {
                setNotify((n) => ({ ...n, email: v }));
                touch();
              }}
            />
            <Toggle
              label="Alerts in the app"
              hint="Payments, cash-outs and stock buys."
              on={notify.app}
              onChange={(v) => {
                setNotify((n) => ({ ...n, app: v }));
                touch();
              }}
            />
            <Toggle
              label="Weekly summary"
              hint="How your money did against the naira."
              on={notify.weekly}
              onChange={(v) => {
                setNotify((n) => ({ ...n, weekly: v }));
                touch();
              }}
            />
          </div>
        </RiseItem>

        <AccountCard Toggle={Toggle} />
      </Stagger>
    </>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm text-soil/55">{label}</span>
      {children}
      {error && <span className="text-sm text-loss">{error}</span>}
    </label>
  );
}

function Toggle({
  label,
  hint,
  on,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <p>{label}</p>
        <p className="text-sm text-soil/45">{hint}</p>
      </div>
      <button
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors disabled:opacity-50 ${
          on ? "justify-end bg-board" : "justify-start bg-page"
        }`}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 34 }}
          className={`size-6 rounded-full ${on ? "bg-lime" : "bg-white shadow"}`}
        />
      </button>
    </div>
  );
}
