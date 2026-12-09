"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { usePrivy, useSigners } from "@privy-io/react-auth";
import { useExportWallet } from "@privy-io/react-auth/solana";
import { RiseItem, press } from "@/components/motion";
import { PRIVY_POLICY_ID, PRIVY_SIGNER_ID } from "@/lib/privy/config";
import { useApi } from "@/lib/privy/client";
import { useLoadedProfile } from "../app-gate";
import { CardHead, card } from "../ui";

/** Fair-price buying, wallet export and sign-out (Settings). */
export function AccountCard({ Toggle }: { Toggle: (p: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => React.ReactNode }) {
  const router = useRouter();
  const { user, logout } = usePrivy();
  const { addSigners, removeSigners } = useSigners();
  const { exportWallet } = useExportWallet();
  const api = useApi();
  const { profile, setProfile } = useLoadedProfile();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warn, setWarn] = useState(false);

  const embedded = user?.linkedAccounts.find(
    (a) => a.type === "wallet" && a.chainType === "solana" && a.walletClientType?.startsWith("privy"),
  ) as { address: string } | undefined;
  const who = user?.google?.email ?? user?.email?.address ?? "Your Solana wallet";

  async function setAutoInvest(on: boolean) {
    if (!embedded) return;
    setBusy(true);
    setError(null);
    try {
      if (on) {
        if (!PRIVY_SIGNER_ID) throw new Error("Fair-price buying isn't available yet.");
        try {
          await addSigners({
            address: embedded.address,
            signers: [{ signerId: PRIVY_SIGNER_ID, policyIds: PRIVY_POLICY_ID ? [PRIVY_POLICY_ID] : [] }],
          });
        } catch {
          // May already be attached; the server confirms the real state
        }
      } else {
        // Removes every signer on the wallet. Oware's is the only one it adds.
        await removeSigners({ address: embedded.address });
      }
      const res = await api<{ auto_invest: boolean }>("/api/profile/auto-invest", {
        method: "POST",
        body: { enabled: on },
      });
      setProfile({ ...profile, auto_invest: res.auto_invest, auto_invest_granted_at: on ? new Date().toISOString() : null });
    } catch (e) {
      setError((e as Error).message || "That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <RiseItem className={`${card} lg:col-span-2`}>
      <CardHead icon="shield" title="Account" />
      <div className="mt-2 grid gap-x-8 lg:grid-cols-2">
        <div className="flex flex-col divide-y divide-soil/[0.06]">
          {embedded ? (
            <Toggle
              label="Fair-price buying"
              hint={
                profile.auto_invest
                  ? "On. Oware buys your stocks and gold at fair prices, and can't send money anywhere else."
                  : "Off. You'll confirm each stock and gold buy yourself."
              }
              on={profile.auto_invest}
              disabled={busy}
              onChange={setAutoInvest}
            />
          ) : (
            <div className="py-4">
              <p>Fair-price buying</p>
              <p className="text-sm text-soil/45">You signed in with your own wallet, so you confirm each buy from it.</p>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p>Signed in</p>
              <p className="text-sm break-all text-soil/45">{who}</p>
            </div>
            <motion.button
              {...press}
              onClick={async () => {
                await logout();
                router.replace("/");
              }}
              className="h-11 shrink-0 rounded-full bg-page px-5 text-sm font-medium"
            >
              Sign out
            </motion.button>
          </div>
        </div>

        {embedded && (
          <div className="flex flex-col gap-3 py-4">
            <p>Export my wallet</p>
            <p className="text-sm text-soil/45">
              Take your money anywhere by copying your private key into another Solana wallet.
            </p>
            <AnimatePresence initial={false} mode="wait">
              {warn ? (
                <motion.div
                  key="warn"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col gap-3 rounded-2xl bg-gold/15 p-4"
                >
                  <p className="text-sm">
                    Anyone who sees this key can take everything in your account. Never share it, and never paste it into a
                    website. Oware will never ask for it.
                  </p>
                  <div className="flex gap-2">
                    <motion.button
                      {...press}
                      onClick={() => {
                        setWarn(false);
                        exportWallet({ address: embedded.address }).catch(() =>
                          setError("We couldn't open the export screen. Please try again."),
                        );
                      }}
                      className="h-11 rounded-full bg-soil px-5 text-sm font-medium text-clay"
                    >
                      I understand, show it
                    </motion.button>
                    <button onClick={() => setWarn(false)} className="h-11 rounded-full px-4 text-sm">
                      Cancel
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.button
                  key="btn"
                  {...press}
                  onClick={() => setWarn(true)}
                  className="h-11 self-start rounded-full bg-page px-5 text-sm font-medium"
                >
                  Export my wallet
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-loss">
          {error}
        </p>
      )}
    </RiseItem>
  );
}
