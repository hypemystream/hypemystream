import type { LuckyCardDesign, LuckyKind, LuckyWheelDesign } from "../constants";
import { MIN_HOLD_MS } from "../photosafe";
import type { LuckySoundCue } from "../themes";
import type { LuckyFireOn } from "../types";

/**
 * Timeline building blocks shared by the design planners (plan §S3). Times are ms from the play's start
 * on the page. `pace` (0.45..1, fast mode on a deep queue) shortens MOTION phases only; enter, settle, reveal,
 * hold and exit keep their length, and every photosafe clamp is applied after pace.
 */

export const LUCKY_TIMING = {
  enterMs: 300,
  exitMs: 400,
  /** Result plate / nameplate fade + scale 0.9 → 1. */
  plateMs: 300,
  /** The wheel/reel plate starts this far into the settle. */
  plateDelayMs: 200,
  /** The event fires this long after the result is clear on stream. */
  fireAfterMs: 400,
  wheel: { windupMs: 250, decelMs: 4950, minWindupMs: 150, settleMs: 500, minLaps: 1 },
  reel: { scrollMs: 5200, minScrollMs: 1500, settleMs: 400 },
  carousel: { scrollMs: 5200, minScrollMs: 1500, settleMs: 450 },
  orbit: { spinMs: 5000, minSpinMs: 1500, settleMs: 500 },
  fan: {
    openMs: 700,
    minOpenMs: 400,
    openStaggerMs: 45,
    sweepMs: 3600,
    minSweepMs: 1500,
    /** Half-swings of the pendulum pip (3 = out, back, out again, settling on the winner). */
    swings: 3,
    settleMs: 450,
    revealMs: 700,
  },
  tiles: {
    shufflePassMs: 600,
    minShufflePassMs: 350,
    shufflePasses: 3,
    pickMs: 600,
    minPickMs: 400,
    flipMs: 600,
    revealMs: 600,
  },
  spotlight: {
    cutPassMs: 350,
    minCutPassMs: 200,
    cutPasses: 3,
    dealStaggerMs: 90,
    minDealStaggerMs: 50,
    dealFlightMs: 450,
    minDealFlightMs: 250,
    selectMs: 3600,
    maxHopMs: 600,
    minHopFloorMs: 150,
    maxLaps: 4,
    settleMs: 450,
    revealOthersMs: 450,
    revealWinnerMs: 600,
  },
  topcard: {
    cutPassMs: 350,
    minCutPassMs: 200,
    cutPasses: 3,
    slideMs: 500,
    minSlideMs: 300,
    auraMs: 600,
    minAuraMs: 400,
    flipMs: 600,
  },
} as const;

/**
 * Exact cubic-bezier forms of the planners' curves, so page motion matches the math the clamps were checked
 * against: ease-in quad y = x², ease-out cubic y = 1 − (1 − x)³.
 */
export const LUCKY_EASING = {
  inQuad: "cubic-bezier(0.333, 0, 0.667, 0.333)",
  outCubic: "cubic-bezier(0.333, 1, 0.667, 1)",
  /** The owner's Card-Game deal spring. Position only; never on opacity. */
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  fade: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

export const LUCKY_PACE = { min: 0.45, max: 1 } as const;

export type LuckyPhaseName =
  | "enter"
  | "windup"
  | "spin"
  | "scroll"
  | "cut"
  | "deal"
  | "select"
  | "slide"
  | "aura"
  | "flip"
  | "open"
  | "sweep"
  | "shuffle"
  | "pick"
  | "settle"
  | "reveal"
  | "hold"
  | "exit";

export type LuckyPhase = { name: LuckyPhaseName; startMs: number; durationMs: number };

/** A scheduled sound cue. `progress` (0..1) through the motion tunes the tick pitch (lo → hi Hz). */
export type LuckyCue = { cue: LuckySoundCue; atMs: number; progress: number };

export type LuckyPlanBase = {
  kind: LuckyKind;
  design: LuckyWheelDesign | LuckyCardDesign;
  pace: number;
  seed: number;
  winnerId: string;
  /** Total length: enter → motion → settle → reveal → hold → exit. */
  durationMs: number;
  /** The result is decided on stream (wheel/reel stop, Spotlight settles, Top Card flips). */
  landMs: number;
  /** When main fires the event (relative to the POST anchor); 0 for `fireOn: "start"`. */
  fireMs: number;
  /** The plate / nameplate / winner FLIP is complete. */
  revealEndMs: number;
  exitStartMs: number;
  phases: LuckyPhase[];
  cues: LuckyCue[];
};

/** Normalized planner input (see `planTimeline` for the public shape). */
export type LuckyPlannerInput = {
  items: readonly { id: string; weight: number }[];
  winnerId: string;
  seed: number;
  pace: number;
  holdMs: number;
  fireOn: LuckyFireOn;
  reducedEffects: boolean;
};

export function clampPace(pace: number | undefined): number {
  if (typeof pace !== "number" || !Number.isFinite(pace)) return LUCKY_PACE.max;
  return Math.max(LUCKY_PACE.min, Math.min(LUCKY_PACE.max, pace));
}

/** A motion phase scaled by pace, never shorter than `minMs`. */
export function paced(baseMs: number, pace: number, minMs: number): number {
  return Math.max(minMs, Math.round(baseMs * pace));
}

/** Keeps times at least `minGapMs` apart (sorted input; the first is always kept). */
export function thinTimes(times: readonly number[], minGapMs: number): number[] {
  const kept: number[] = [];
  for (const time of times) {
    const last = kept[kept.length - 1];
    if (last === undefined || time - last >= minGapMs - 1e-6) kept.push(time);
  }
  return kept;
}

/** Inverse of ease-out cubic: the time fraction at which y = 1 − (1 − s)³ reaches `y`. */
export function easeOutCubicInverse(y: number): number {
  const clamped = Math.max(0, Math.min(1, y));
  return 1 - Math.cbrt(1 - clamped);
}

/**
 * Closes a plan after its reveal: hold (≥ MIN_HOLD_MS), exit, fire time, and the trailing phases.
 * `fireAfterMs` counts from `fireFromMs` (landMs for wheel/reel/Top Card, revealEndMs for Spotlight).
 */
export function finishPlan(input: {
  revealEndMs: number;
  fireFromMs: number;
  holdMs: number;
  fireOn: LuckyFireOn;
}): { fireMs: number; exitStartMs: number; durationMs: number; tail: LuckyPhase[] } {
  const hold = Math.max(MIN_HOLD_MS, Math.round(input.holdMs));
  const exitStartMs = input.revealEndMs + hold;
  return {
    fireMs: input.fireOn === "start" ? 0 : input.fireFromMs + LUCKY_TIMING.fireAfterMs,
    exitStartMs,
    durationMs: exitStartMs + LUCKY_TIMING.exitMs,
    tail: [
      { name: "hold", startMs: input.revealEndMs, durationMs: hold },
      { name: "exit", startMs: exitStartMs, durationMs: LUCKY_TIMING.exitMs },
    ],
  };
}

export function sortCues(cues: LuckyCue[]): LuckyCue[] {
  return cues.sort((a, b) => a.atMs - b.atMs);
}
