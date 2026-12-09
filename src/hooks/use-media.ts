"use client";

import { useSyncExternalStore } from "react";

/**
 * A media query that hydrates safely: the server value is used for the first
 * client render, then the real value takes over.
 */
export function useMedia(query: string, serverValue: boolean) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}
