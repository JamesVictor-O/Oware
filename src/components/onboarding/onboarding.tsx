"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePrivy, useSigners, type User } from "@privy-io/react-auth";
import { useCreateWallet } from "@privy-io/react-auth/solana";
import { LAUNCH_CURRENCIES, payerCurrencyFromLocale } from "@/lib/currencies";
import { PRIVY_POLICY_ID, PRIVY_SIGNER_ID } from "@/lib/privy/config";
import { ApiError, useApi, type MeResponse } from "@/lib/privy/client";
import { toHandle, type Profile } from "@/lib/profile";
import { DEFAULT_SPLIT, type SplitRule } from "@/lib/split";
import { AllowStep } from "./allow";
import { ClaimStep } from "./claim";
import { ReadyStep } from "./ready";
import { SeedProgress } from "./seeds";
import { SignInStep } from "./sign-in";
import { SplitStep } from "./split-step";
import { Spinner } from "./ui";

const STEPS = ["sign-in", "claim", "split", "allow", "ready"] as const;
type Step = (typeof STEPS)[number];

/** The user's Privy-made (embedded) Solana wallet, if they have one. */
function anySolana(user: User | null) {
  return user?.linkedAccounts.some((a) => a.type === "wallet" && a.chainType === "solana");
}

function embeddedSolana(user: User | null) {
  return user?.linkedAccounts.find(
    (a) => a.type === "wallet" && a.chainType === "solana" && a.walletClientType?.startsWith("privy"),
  ) as { address: string } | undefined;
}

function localeCurrency() {
  const guess = payerCurrencyFromLocale(navigator.language || "en-NG");
  return LAUNCH_CURRENCIES.some((c) => c.code === guess) ? guess : "ngn";
}

const noop = () => () => {};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Onboarding() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { ready, authenticated, user } = usePrivy();
  const { addSigners } = useSigners();
  const { createWallet } = useCreateWallet();
  const api = useApi();

  const [step, setStep] = useState<Step>("sign-in");
  const [dir, setDir] = useState(1);
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const [handle, setHandle] = useState("");
  const [picked, setCurrency] = useState<string | null>(null);
  const [split, setSplit] = useState<SplitRule>(DEFAULT_SPLIT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef<string | null>(null);
  // Browser locale guess (server renders NGN) until the person picks
  const guess = useSyncExternalStore(noop, localeCurrency, () => "ngn");
  const currency = picked ?? guess;

  const go = (next: Step) => {
    setDir(STEPS.indexOf(next) >= STEPS.indexOf(step) ? 1 : -1);
    setError(null);
    setStep(next);
  };

  // On sign-in (or arriving already signed in): returning users go to /app, new users claim a link
  useEffect(() => {
    if (!ready) return;
    if (!authenticated || !user) {
      inflight.current = null;
      return;
    }
    if (inflight.current === user.id) return;
    inflight.current = user.id;
    api<MeResponse>("/api/profile/me")
      .then(({ profile }) => {
        if (profile) return router.replace("/app");
        setHandle((h) => h || toHandle(user.google?.name ?? user.email?.address ?? user.google?.email ?? ""));
        setDir(1);
        setStep("claim");
        setCheckedFor(user.id);
      })
      .catch((e) => {
        setError((e as Error).message);
        setCheckedFor(user.id);
      });
  }, [ready, authenticated, user, api, router]);

  async function saveProfile() {
    setBusy(true);
    setError(null);
    try {
      // Normally Privy makes the wallet on sign-in; if it hasn't, make it now
      if (!anySolana(user)) {
        try {
          await createWallet();
        } catch {
          // Already exists or still being made: the retry loop below covers both
        }
      }
      // The silent wallet can take a moment after first sign-in; the server says when to retry
      for (let attempt = 0; ; attempt++) {
        try {
          await api<{ profile: Profile }>("/api/profile", {
            method: "POST",
            body: { handle, home_currency: currency, split },
          });
          break;
        } catch (e) {
          if (e instanceof ApiError && e.body.retry && attempt < 4) await wait(1500);
          else throw e;
        }
      }
      go("allow");
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 409 && !e.body.retry) {
        setDir(-1);
        setStep("claim"); // link was taken in the meantime
      }
    } finally {
      setBusy(false);
    }
  }

  async function allow() {
    const wallet = embeddedSolana(user);
    if (!wallet || !PRIVY_SIGNER_ID) {
      setError("Fair-price buying isn't available yet. You can turn it on later in Settings.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      try {
        await addSigners({
          address: wallet.address,
          signers: [{ signerId: PRIVY_SIGNER_ID, policyIds: PRIVY_POLICY_ID ? [PRIVY_POLICY_ID] : [] }],
        });
      } catch {
        // Already attached from an earlier try? The server checks the real state next.
      }
      await api("/api/profile/auto-invest", { method: "POST", body: { enabled: true } });
      go("ready");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const checking = !ready || (authenticated && checkedFor !== user?.id);
  // Signed out (or just signed out) always means the sign-in step
  const current: Step = authenticated ? step : "sign-in";
  const index = STEPS.indexOf(current);
  const filled = !authenticated ? 0 : Math.min(index, 3);
  const blur = reduce ? "blur(0px)" : "blur(6px)";

  return (
    <main className="flex min-h-dvh flex-col items-center bg-soil px-4 pt-6 pb-10 text-clay sm:justify-center sm:py-12">
      <div className="w-full max-w-md">
        <div className="relative mb-6 flex h-14 items-center justify-center">
          <AnimatePresence>
            {index > 0 && current !== "ready" && !checking && (
              <motion.button
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                onClick={() => go(STEPS[index - 1])}
                disabled={busy}
                className="absolute left-0 flex h-11 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm text-muted-light hover:text-clay"
              >
                <span aria-hidden>←</span> Back
              </motion.button>
            )}
          </AnimatePresence>
          <SeedProgress filled={filled} />
        </div>

        <section className="overflow-hidden rounded-[2rem] bg-board/45 p-6 ring-1 ring-line sm:p-8">
          {checking ? (
            <div className="grid min-h-72 place-items-center text-muted-light">
              {error ? <p className="text-center text-sm text-gold">{error}</p> : <Spinner />}
            </div>
          ) : (
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.div
                key={current}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ x: d * 48, opacity: 0, filter: blur }),
                  center: { x: 0, opacity: 1, filter: "blur(0px)" },
                  exit: (d: number) => ({ x: d * -48, opacity: 0, filter: blur }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
              >
                {current === "sign-in" && <SignInStep onContinue={() => go("claim")} />}
                {current === "claim" && (
                  <ClaimStep
                    handle={handle}
                    currency={currency}
                    onHandle={setHandle}
                    onCurrency={setCurrency}
                    onNext={() => go("split")}
                  />
                )}
                {current === "split" && (
                  <SplitStep
                    split={split}
                    currency={currency}
                    onSplit={setSplit}
                    onNext={saveProfile}
                    busy={busy}
                    error={error}
                  />
                )}
                {current === "allow" && (
                  <AllowStep
                    canAllow={!!embeddedSolana(user)}
                    busy={busy}
                    error={error}
                    onAllow={allow}
                    onSkip={() => go("ready")}
                  />
                )}
                {current === "ready" && <ReadyStep handle={handle} />}
              </motion.div>
            </AnimatePresence>
          )}
        </section>
      </div>
    </main>
  );
}
