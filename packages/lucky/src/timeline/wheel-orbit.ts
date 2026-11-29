import { orbitStepDeg } from "../geometry/orbit";
import { MAX_TICKS_PER_SECOND, MAX_WHEEL_DEG_PER_SECOND, MAX_WHEEL_DEG_PER_SECOND_REDUCED } from "../photosafe";
import { mulberry32 } from "../prng";
import { mod } from "../util";
import {
  LUCKY_EASING,
  LUCKY_TIMING,
  type LuckyCue,
  type LuckyPlanBase,
  type LuckyPlannerInput,
  easeOutCubicInverse,
  finishPlan,
  paced,
  sortCues,
  thinTimes,
} from "./shared";

/**
 * Wheel `orbit`: the chips never move. One highlighter ring orbits the hub on ONE ease-out-cubic `rotate`
 * animation from a seeded starting chip, laps the ring and stops square on the winner's chip; the hub then
 * shows the result. Peak speed ≤ min(900°/s, 15 chips/s) (540°/s with reduced effects), so the ring never
 * passes chips faster than the tick cap; one tick per chip it reaches.
 *
 * Pace 1: enter 300 · spin 5000 · settle 500 (hub result from +200) · hold · exit 400.
 * landMs 5300, fireMs 5700, ≈ 8.4 s with the default 2200 ms hold.
 */

export type LuckyWheelOrbitPlan = LuckyPlanBase & {
  kind: "wheel";
  design: "orbit";
  orbit: {
    count: number;
    winnerIndex: number;
    startIndex: number;
    laps: number;
    /** Highlighter rotation (deg clockwise from 12 o'clock) at the start and at landing. */
    startDeg: number;
    endDeg: number;
    spinStartMs: number;
    spinMs: number;
    easing: string;
    settleMs: number;
    peakDegPerSecond: number;
    /** Tick times (absolute ms), one per chip the ring reaches, ≤ 15 per second. */
    ticksMs: number[];
  };
};

export function planWheelOrbit(input: LuckyPlannerInput): LuckyWheelOrbitPlan | null {
  const n = input.items.length;
  const winnerIndex = input.items.findIndex((item) => item.id === input.winnerId);
  if (winnerIndex < 0) return null;
  const timing = LUCKY_TIMING.orbit;
  const rng = mulberry32((input.seed ^ 0x1b873593) >>> 0);
  const step = orbitStepDeg(n);
  const spinMs = paced(timing.spinMs, input.pace, timing.minSpinMs);
  const seconds = spinMs / 1000;
  const cap = Math.min(
    input.reducedEffects ? MAX_WHEEL_DEG_PER_SECOND_REDUCED : MAX_WHEEL_DEG_PER_SECOND,
    MAX_TICKS_PER_SECOND * step,
  );
  // Ease-out cubic peaks at 3·D/T, so the spin may travel at most maxDeg.
  const maxDeg = (cap * seconds) / 3;
  let startIndex = n > 1 ? Math.floor(rng() * n) : 0;
  let dist = mod(winnerIndex - startIndex, n) * step;
  if (dist > maxDeg) {
    // A very short, fast spin: start fewer chips before the winner (at least one when the ring has two).
    const back = Math.max(n > 1 ? 1 : 0, Math.floor(maxDeg / step));
    startIndex = mod(winnerIndex - back, n);
    dist = back * step;
  }
  // As many whole laps as the cap allows, up to three (more reads as a blur, not an orbit).
  const laps = Math.max(0, Math.min(3, Math.floor((maxDeg - dist) / 360)));
  const startDeg = startIndex * step;
  const distance = laps * 360 + dist;
  const endDeg = startDeg + distance;

  const spinStartMs = LUCKY_TIMING.enterMs;
  const landMs = spinStartMs + spinMs;
  const revealEndMs = landMs + Math.max(timing.settleMs, LUCKY_TIMING.plateDelayMs + LUCKY_TIMING.plateMs);
  const finish = finishPlan({ revealEndMs, fireFromMs: landMs, holdMs: input.holdMs, fireOn: input.fireOn });

  const arrivals: number[] = [];
  if (distance > 0) {
    for (let k = 1; k * step <= distance + 1e-6; k++) {
      arrivals.push(spinStartMs + easeOutCubicInverse((k * step) / distance) * spinMs);
    }
  }
  const ticksMs = thinTimes(arrivals, 1000 / MAX_TICKS_PER_SECOND);

  const cues: LuckyCue[] = [
    { cue: "whoosh", atMs: spinStartMs, progress: 0 },
    ...ticksMs.map((atMs) => ({ cue: "tick" as const, atMs, progress: (atMs - spinStartMs) / spinMs })),
    { cue: "land", atMs: landMs, progress: 1 },
  ];

  return {
    kind: "wheel",
    design: "orbit",
    pace: input.pace,
    seed: input.seed,
    winnerId: input.winnerId,
    durationMs: finish.durationMs,
    landMs,
    fireMs: finish.fireMs,
    revealEndMs,
    exitStartMs: finish.exitStartMs,
    phases: [
      { name: "enter", startMs: 0, durationMs: LUCKY_TIMING.enterMs },
      { name: "spin", startMs: spinStartMs, durationMs: spinMs },
      { name: "settle", startMs: landMs, durationMs: timing.settleMs },
      { name: "reveal", startMs: landMs + LUCKY_TIMING.plateDelayMs, durationMs: LUCKY_TIMING.plateMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    orbit: {
      count: n,
      winnerIndex,
      startIndex,
      laps,
      startDeg,
      endDeg,
      spinStartMs,
      spinMs,
      easing: LUCKY_EASING.outCubic,
      settleMs: timing.settleMs,
      peakDegPerSecond: seconds > 0 ? (3 * distance) / seconds : 0,
      ticksMs,
    },
  };
}

/** The highlighter's rotation (deg) at absolute play time `ms`. */
export function orbitRotationAt(plan: LuckyWheelOrbitPlan, ms: number): number {
  const o = plan.orbit;
  const s = Math.max(0, Math.min(1, (ms - o.spinStartMs) / o.spinMs));
  return o.startDeg + (o.endDeg - o.startDeg) * (1 - (1 - s) ** 3);
}
