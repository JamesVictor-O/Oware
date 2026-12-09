"use client";

import { useCallback } from "react";
import { usePrivy } from "@privy-io/react-auth";
import type { Profile } from "@/lib/profile";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** fetch with the Privy access token; throws ApiError with the server's plain-English message. */
export function useApi() {
  const { getAccessToken } = usePrivy();
  return useCallback(
    async <T,>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
      const token = await getAccessToken();
      const res = await fetch(path, {
        method: init.method ?? "GET",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new ApiError(body.error ?? "Something went wrong. Please try again.", res.status, body);
      }
      return body as T;
    },
    [getAccessToken],
  );
}

export type MeResponse = { profile: Profile | null };
