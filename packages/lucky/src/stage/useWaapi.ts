"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { LUCKY_EASING, LUCKY_TIMING } from "../timeline";
import { type LuckyFrame, type LuckyPlayClock, luckyElapsedMs, luckyKeyframeAt, luckyKeyframes } from "./clock";

/**
 * WAAPI plumbing shared by the four designs (plan §S8). Every moving element gets ONE play-long animation
 * per track (0 → the message's durationMs) with precomputed keyframes, `fill: "both"`, seeked with
 * `currentTime`. So:
 * - a late mount (OBS source shown mid-play, reconnect) lands at the right frame instead of restarting;
 * - nothing runs per frame in JS (no rAF, no React state): the compositor animates transform / opacity;
 * - a pre-empt is one extra opacity animation on the design root, layered over its own track.
 */

/** A track: an element (read at effect time, so callback refs work) and its keyframes in local plan ms. */
export type LuckyTrack = {
  target: () => Element | null;
  frames: readonly LuckyFrame[];
};

/** A ref getter for `LuckyTrack.target`. */
export function luckyRefTarget(ref: RefObject<Element | null>): () => Element | null {
  return () => ref.current;
}

/**
 * Starts every track as one play-long animation seeked to now. Pass a memoized `tracks` array: a new array
 * restarts the animations (seeked, so it costs a frame, not a replay). Without WAAPI the stage holds the
 * frame at `stillAtMs` (local plan ms; the design passes its reveal end, so the result shows) instead.
 */
export function useLuckyTracks(
  tracks: readonly LuckyTrack[],
  clock: LuckyPlayClock,
  startedAtMs: number,
  stillAtMs: number,
): void {
  useLayoutEffect(() => {
    const elapsed = Math.min(luckyElapsedMs(startedAtMs), clock.durationMs);
    const animations: Animation[] = [];
    for (const track of tracks) {
      const element = track.target();
      if (!element || track.frames.length === 0) continue;
      const keyframes = luckyKeyframes(clock, track.frames);
      if (keyframes.length === 0) continue;
      if (typeof element.animate === "function") {
        const animation = element.animate(keyframes as Keyframe[], { duration: clock.durationMs, fill: "both" });
        animation.currentTime = elapsed;
        animations.push(animation);
      } else {
        // No WAAPI (jsdom, a very old CEF): hold the revealed result. Never a flash: values only change on mount.
        const frame = luckyKeyframeAt(keyframes, clock.offset(stillAtMs));
        const style = (element as HTMLElement | SVGElement).style;
        if (frame && style) {
          if (frame.transform !== undefined) style.transform = frame.transform;
          if (frame.opacity !== undefined) style.opacity = String(frame.opacity);
        }
      }
    }
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, [tracks, clock, startedAtMs, stillAtMs]);
}

/** The design root's enter / exit track (§S3: 300 ms opacity + scale 0.96 → 1 in, 400 ms fade out). */
export function luckyRootFrames(plan: { exitStartMs: number; durationMs: number }): LuckyFrame[] {
  return [
    { at: 0, opacity: 0, transform: "scale(0.96)", easing: LUCKY_EASING.fade },
    { at: LUCKY_TIMING.enterMs, opacity: 1, transform: "scale(1)" },
    { at: plan.exitStartMs, opacity: 1, transform: "scale(1)", easing: LUCKY_EASING.fade },
    { at: plan.durationMs, opacity: 0, transform: "scale(1)" },
  ];
}

/** An opacity + scale 0.9 → 1 reveal (result plate, nameplate, title) that then holds. */
export function luckyRevealFrames(startMs: number, durationMs: number = LUCKY_TIMING.plateMs): LuckyFrame[] {
  return [
    { at: startMs, opacity: 0, transform: "scale(0.9)", easing: LUCKY_EASING.standard },
    { at: startMs + durationMs, opacity: 1, transform: "scale(1)" },
  ];
}

/** An opacity-only fade (0 → 1 by default) that then holds. */
export function luckyFadeFrames(startMs: number, durationMs: number, from = 0, to = 1): LuckyFrame[] {
  return [
    { at: startMs, opacity: from, easing: LUCKY_EASING.fade },
    { at: startMs + durationMs, opacity: to },
  ];
}

/** Pre-empt fade length: the plan's exit, cut short. */
const PREEMPT_FADE_MS = LUCKY_TIMING.exitMs;
/** How long after the pre-empt fade the backup timer ends the play if no frame finished the fade. */
export const LUCKY_PREEMPT_BACKUP_MS = 100;

/**
 * Ends a design: `onDone` once, when the play's (message) duration has elapsed, or after a ≤ 400 ms fade
 * from wherever the root is when `preempted` turns true. `onDone` may change identity on every render.
 * Once is once per mount: a stage renders one play, so a re-render that rebuilds the clock (a host passing
 * an equal but new play object) re-arms the timer but never calls `onDone` a second time.
 */
export function useLuckyLifecycle(input: {
  rootRef: RefObject<HTMLElement | null>;
  clock: LuckyPlayClock;
  startedAtMs: number;
  preempted: boolean;
  onDone: () => void;
}): void {
  const { rootRef, clock, startedAtMs, preempted } = input;
  const onDoneRef = useRef(input.onDone);
  onDoneRef.current = input.onDone;
  const doneRef = useRef(false);

  useEffect(() => {
    if (doneRef.current) return;
    const remaining = clock.durationMs - luckyElapsedMs(startedAtMs);
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDoneRef.current();
    };
    const timer = setTimeout(finish, Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [clock, startedAtMs]);

  useEffect(() => {
    const root = rootRef.current;
    if (!preempted || doneRef.current) return;
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDoneRef.current();
    };
    const remaining = clock.durationMs - luckyElapsedMs(startedAtMs);
    const opacity = root ? Number(getComputedStyle(root).opacity) : 0;
    if (!root || typeof root.animate !== "function" || !(opacity > 0) || remaining <= 0) {
      if (root) root.style.opacity = "0";
      finish();
      return;
    }
    // Layered over the root's own track (a later animation wins), so it starts from the current opacity.
    const duration = Math.min(PREEMPT_FADE_MS, remaining);
    const fade = root.animate([{ opacity }, { opacity: 0 }], { duration, easing: LUCKY_EASING.fade, fill: "forwards" });
    fade.onfinish = finish;
    // A hidden page (a minimized preview, a throttled browser source) renders no frames, so `onfinish` would
    // wait for the next one and the host would keep the old stage mounted: a timer backs it up.
    const backup = setTimeout(finish, duration + LUCKY_PREEMPT_BACKUP_MS);
    return () => {
      clearTimeout(backup);
      fade.cancel();
    };
  }, [preempted, rootRef, clock, startedAtMs]);
}
