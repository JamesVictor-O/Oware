"use client";

import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { LogoMark } from "@/components/brand/logo";
import { useApi, type MeResponse } from "@/lib/privy/client";
import type { Profile } from "@/lib/profile";

type Gate = { profile: Profile | null; setProfile: (p: Profile) => void };
const GateContext = createContext<Gate | null>(null);

/** The signed-in receiver's profile; null while it loads. Only inside /app. */
export function useProfile() {
  const ctx = use(GateContext);
  if (!ctx) throw new Error("useProfile must be used inside <AppGate>");
  return ctx;
}

/** For components that only render once the profile has loaded. */
export function useLoadedProfile() {
  const { profile, setProfile } = useProfile();
  if (!profile) throw new Error("useLoadedProfile used before the profile loaded");
  return { profile, setProfile };
}

/**
 * /app needs a signed-in user with a profile; everyone else goes to /start.
 * The pages always render (hidden and inert until the profile arrives) so Next.js
 * can validate instant navigation for every /app segment.
 */
export function AppGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();
  const api = useApi();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<MeResponse>("/api/profile/me")
      .then(({ profile }) => (profile ? setProfile(profile) : router.replace("/start")))
      .catch((e) => setError((e as Error).message));
  }, [api, router]);

  useEffect(() => {
    if (!ready) return;
    if (!authenticated) router.replace("/start");
    else load();
  }, [ready, authenticated, load, router]);

  return (
    <GateContext value={{ profile, setProfile }}>
      {!profile && (
        <div role="status" aria-label="Loading your Oware" className="fixed inset-0 z-50 grid place-items-center bg-clay px-5">
          <div className="flex flex-col items-center gap-4 text-center">
            <LogoMark size={48} className="animate-pulse motion-reduce:animate-none" />
            {error && (
              <>
                <p className="max-w-xs text-sm text-muted">{error}</p>
                <button
                  onClick={() => {
                    setError(null);
                    load();
                  }}
                  className="h-11 rounded-full bg-soil px-6 text-sm font-semibold text-clay"
                >
                  Try again
                </button>
              </>
            )}
          </div>
        </div>
      )}
      <div hidden={!profile} inert={!profile}>
        {children}
      </div>
    </GateContext>
  );
}
