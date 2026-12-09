"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { abortError, isAbort, type Clock, type Playback } from "./useTimeline";

/** What the stage lends to scenes: the clock, the cursor and the seed. */
export type StageApi = {
  clock: Clock;
  moveTo: (el: Element | null) => Promise<void>;
  /** Parks the cursor out of the way, bottom right of the stage. */
  rest: () => Promise<void>;
  click: () => Promise<void>;
  /** Sends the lime seed along the connector from card `from` into the next. */
  sow: (from: number) => Promise<void>;
};

export const StageContext = createContext<StageApi | null>(null);

export function useStage() {
  const api = useContext(StageContext);
  if (!api) throw new Error("Scenes must render inside <Stage>.");
  return api;
}

/**
 * A scene's script handle. Every call checks the run is still current, so a
 * scene that is left mid-way (jump, loop, unmount) stops dead instead of
 * moving the cursor or changing state behind the next scene's back.
 */
export type Runner = {
  wait: (ms: number) => Promise<void>;
  move: (el: Element | null) => Promise<void>;
  rest: () => Promise<void>;
  click: () => Promise<void>;
  sow: (from: number) => Promise<void>;
  play: (c: Playback) => Promise<void>;
  until: (register: (done: () => void) => void) => Promise<void>;
};

export function makeRunner(api: StageApi, signal: AbortSignal): Runner {
  const stopped = new Promise<never>((_, reject) => {
    if (signal.aborted) reject(abortError());
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
  });
  stopped.catch(() => {});

  const guard = async <T,>(start: () => PromiseLike<T>): Promise<T> => {
    if (signal.aborted) throw abortError();
    const v = await Promise.race([start(), stopped]);
    if (signal.aborted) throw abortError();
    return v;
  };

  return {
    wait: (ms) => guard(() => api.clock.wait(ms, signal)),
    move: (el) => guard(() => api.moveTo(el)),
    rest: () => guard(() => api.rest()),
    click: () => guard(() => api.click()),
    sow: (from) => guard(() => api.sow(from)),
    play: (c) => guard(() => api.clock.track(c).finished).then(() => undefined),
    until: (register) => guard(() => new Promise<void>((res) => register(res))),
  };
}

/** Runs a scene's script while `play` is true, from scratch each time. */
export function useSceneRun(
  play: boolean,
  script: (r: Runner) => Promise<void>,
) {
  const api = useStage();
  const latest = useRef(script);
  useEffect(() => {
    latest.current = script;
  });
  useEffect(() => {
    if (!play) return;
    const ac = new AbortController();
    latest.current(makeRunner(api, ac.signal)).catch((e) => {
      if (!isAbort(e)) console.error(e);
    });
    return () => ac.abort();
  }, [play, api]);
}

/** Types `text` one character at a time on the stage clock, with a caret. */
export function TypeText({
  text,
  speed = 60,
  onDone,
  className,
}: {
  text: string;
  speed?: number;
  onDone?: () => void;
  className?: string;
}) {
  const { clock } = useStage();
  const [n, setN] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      for (let i = 1; i <= text.length; i++) {
        await clock.wait(speed, ac.signal);
        setN(i);
      }
      done.current?.();
    })().catch(() => {});
    return () => ac.abort();
  }, [text, speed, clock]);

  return (
    <span className={className}>
      {text.slice(0, n)}
      {n < text.length && <Caret />}
    </span>
  );
}

export function Caret() {
  return (
    <motion.span
      aria-hidden
      className="ml-px inline-block h-[1em] w-[1.5px] translate-y-[0.12em] bg-soil"
      animate={{ opacity: [1, 1, 0, 0] }}
      transition={{ duration: 1, times: [0, 0.5, 0.5, 1], repeat: Infinity }}
    />
  );
}

export type SceneMode = "idle" | "play" | "done";
export type SceneProps = { mode: SceneMode };
