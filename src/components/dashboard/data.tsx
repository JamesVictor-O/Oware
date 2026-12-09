"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ActivityResponse } from "@/app/api/activity/route";
import type { Invoice } from "@/app/api/invoices/route";
import type { MonthFx } from "@/lib/fx";
import type { Portfolio } from "@/lib/portfolio";
import { useApi } from "@/lib/privy/client";

export type { ActivityResponse, ActivityRow } from "@/app/api/activity/route";
export type { Invoice } from "@/app/api/invoices/route";
export type { MonthFx } from "@/lib/fx";
export type { Portfolio } from "@/lib/portfolio";

type Remote<T> = { data: T | null; error: string | null; loading: boolean; refresh: () => void };

/**
 * Loads an authed API route, keeps the last good value while refreshing,
 * and optionally re-polls (prices move; CoinGecko results are cached ~30s on the server).
 */
export function useRemote<T>(path: string | null, { every }: { every?: number } = {}): Remote<T> {
  const api = useApi();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);

  const load = useCallback(() => {
    if (!path) return;
    const n = ++seq.current;
    api<T>(path)
      .then((d) => {
        if (n !== seq.current) return;
        setData(d);
        setError(null);
      })
      .catch((e) => n === seq.current && setError((e as Error).message))
      .finally(() => n === seq.current && setLoading(false));
  }, [api, path]);

  useEffect(() => {
    load();
    if (!every) return;
    const id = setInterval(() => document.visibilityState === "visible" && load(), every);
    return () => clearInterval(id);
  }, [load, every]);

  return { data, error, loading, refresh: load };
}

export const usePortfolio = (enabled: boolean) => useRemote<Portfolio>(enabled ? "/api/portfolio" : null, { every: 30_000 });
export const useActivity = (enabled: boolean) => useRemote<ActivityResponse>(enabled ? "/api/activity" : null, { every: 60_000 });
export const useMonthFx = (cur: string) => useRemote<MonthFx>(`/api/fx/month?cur=${cur}`);
export const useInvoices = () => useRemote<{ invoices: Invoice[] }>("/api/invoices");

const noop = () => () => {};
const monthName = () => new Date().toLocaleDateString("en-GB", { month: "long" });

/** This month's name, read on the client only (the server prerender has no "now"). */
export const useMonthName = () => useSyncExternalStore(noop, monthName, () => null);
