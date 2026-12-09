"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue, type MotionValue } from "motion/react";

/** Anything we can pause and resume: motion's animation controls fit. */
export type Playback = {
  pause: () => void;
  play: () => void;
  state?: string;
  finished: Promise<unknown>;
};

type Timer = {
  remaining: number;
  started: number;
  id: number;
  fire: () => void;
};

/**
 * One pausable clock for the whole walkthrough. Scene waits, typing and
 * tracked animations all run on it, so pausing (hover, button, off-screen,
 * hidden tab) freezes everything at once and nothing piles up.
 * Starts paused; the timeline resumes it when the section is playing.
 */
export class Clock {
  private paused = true;
  private timers = new Set<Timer>();
  private anims = new Set<Playback>();

  wait(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortError());
      const onAbort = () => {
        window.clearTimeout(t.id);
        this.timers.delete(t);
        reject(abortError());
      };
      const t: Timer = {
        remaining: ms,
        started: 0,
        id: 0,
        fire: () => {
          this.timers.delete(t);
          signal.removeEventListener("abort", onAbort);
          resolve();
        },
      };
      signal.addEventListener("abort", onAbort, { once: true });
      this.timers.add(t);
      if (!this.paused) this.arm(t);
    });
  }

  /** Registers an animation so it pauses and resumes with the clock. */
  track<T extends Playback>(c: T): T {
    this.anims.add(c);
    const drop = () => this.anims.delete(c);
    c.finished.then(drop, drop);
    if (this.paused) c.pause();
    return c;
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    const now = performance.now();
    for (const t of this.timers) {
      window.clearTimeout(t.id);
      t.remaining = Math.max(0, t.remaining - (now - t.started));
    }
    for (const a of this.anims) if (a.state === "running") a.pause();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    for (const t of this.timers) this.arm(t);
    for (const a of this.anims) {
      if (a.state === "paused") a.play();
      else if (a.state !== "running") this.anims.delete(a);
    }
  }

  private arm(t: Timer) {
    t.started = performance.now();
    t.id = window.setTimeout(t.fire, t.remaining);
  }
}

export const abortError = () => new DOMException("Scene stopped", "AbortError");
export const isAbort = (e: unknown) =>
  e instanceof DOMException && e.name === "AbortError";

/**
 * The walkthrough's single source of time. With `auto` it advances itself;
 * without, the caller moves it with goTo and sets `progress`. `step` is the scene in focus
 * (the last index is the finale), `run` changes on every step start so scenes
 * remount fresh, and `progress` (0–1) drives the step list's progress bar
 * without re-rendering every frame.
 */
export function useTimeline({
  durations,
  running,
  auto = true,
}: {
  durations: readonly number[];
  running: boolean;
  /** false: steps only change through goTo (e.g. driven by scroll) */
  auto?: boolean;
}): {
  step: number;
  run: number;
  progress: MotionValue<number>;
  playing: boolean;
  userPaused: boolean;
  play: () => void;
  pause: () => void;
  goTo: (step: number) => void;
  clock: Clock;
} {
  const [clock] = useState(() => new Clock());
  const [pos, setPos] = useState({ step: 0, run: 0 });
  const [userPaused, setUserPaused] = useState(false);
  const progress = useMotionValue(0);
  const elapsed = useRef(0);
  const stepRef = useRef(0);
  const playing = running && !userPaused;

  useEffect(() => {
    stepRef.current = pos.step;
  }, [pos.step]);

  useEffect(() => {
    if (playing) clock.resume();
    else clock.pause();
  }, [playing, clock]);

  useEffect(() => {
    if (!playing || !auto) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // Clamp so a long frame (or a throttled tab) can't skip a scene
      elapsed.current += Math.min(now - last, 100);
      last = now;
      const dur = durations[stepRef.current];
      if (elapsed.current >= dur) {
        elapsed.current = 0;
        progress.set(0);
        stepRef.current = (stepRef.current + 1) % durations.length;
        setPos((p) => ({
          step: (p.step + 1) % durations.length,
          run: p.run + 1,
        }));
      } else {
        progress.set(elapsed.current / dur);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, auto, durations, progress]);

  const goTo = useCallback(
    (step: number) => {
      elapsed.current = 0;
      progress.set(0);
      stepRef.current = step;
      setPos((p) => ({ step, run: p.run + 1 }));
    },
    [progress],
  );
  const play = useCallback(() => setUserPaused(false), []);
  const pause = useCallback(() => setUserPaused(true), []);

  return {
    step: pos.step,
    run: pos.run,
    progress,
    playing,
    userPaused,
    play,
    pause,
    goTo,
    clock,
  };
}
