import { LUCKY_REEL_GEOMETRY, type LuckyReelStrip, reelStrip } from "../geometry/reel";
import { MAX_REEL_TILES_PER_SECOND, MAX_TICKS_PER_SECOND } from "../photosafe";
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
import type { LuckyOpacityKeyframe } from "./wheel-classic";

/**
 * Wheel `reel` ("event reel"): one ease-out-cubic `translateX` WAAPI animation on a strip of single-colour
 * tiles under a static marker, plus a blur crossfade layer above 6 tiles/s. Peak speed ≤ 15 tiles/s (the
 * strip geometry places the winner accordingly); one tick per tile pass.
 *
 * Pace 1: enter 300 · scroll 5200 · settle 400 (plate from +200) · hold · exit 400.
 * landMs 5500, fireMs 5900, ≈ 8.6 s with the default 2200 ms hold.
 */

export type LuckyWheelReelPlan = LuckyPlanBase & {
  kind: "wheel";
  design: "reel";
  reel: LuckyReelStrip & {
    scrollStartMs: number;
    scrollMs: number;
    /** The strip's easing (exact ease-out cubic). */
    easing: string;
    /** Blur crossfade layer opacity over the scroll (offsets 0..1 of scrollMs); empty with reduced effects. */
    blur: LuckyOpacityKeyframe[];
    /** Tick times (absolute ms), one per tile boundary passing the marker, ≤ 15 per second. */
    ticksMs: number[];
  };
};

export function planWheelReel(input: LuckyPlannerInput): LuckyWheelReelPlan | null {
  const timing = LUCKY_TIMING.reel;
  const scrollMs = paced(timing.scrollMs, input.pace, timing.minScrollMs);
  const strip = reelStrip({ items: input.items, winnerId: input.winnerId, seed: input.seed, motionMs: scrollMs });
  if (!strip) return null;
  const g = LUCKY_REEL_GEOMETRY;
  const scrollStartMs = LUCKY_TIMING.enterMs;
  const landMs = scrollStartMs + scrollMs;
  const revealEndMs = landMs + Math.max(timing.settleMs, LUCKY_TIMING.plateDelayMs + LUCKY_TIMING.plateMs);
  const finish = finishPlan({ revealEndMs, fireFromMs: landMs, holdMs: input.holdMs, fireOn: input.fireOn });

  // Strip position under the marker runs p0 → p0 + D; a tick for each tile boundary (k · pitch) it crosses.
  const p0 = strip.startIndex * g.pitch + g.pitch / 2;
  const passes: number[] = [];
  for (let k = strip.startIndex + 1; k * g.pitch <= p0 + strip.distancePx; k++) {
    passes.push(scrollStartMs + easeOutCubicInverse((k * g.pitch - p0) / strip.distancePx) * scrollMs);
  }
  const ticksMs = thinTimes(passes, 1000 / MAX_TICKS_PER_SECOND);

  const blur = input.reducedEffects
    ? []
    : Array.from({ length: 11 }, (_, i) => {
        const s = i / 10;
        const speed = strip.peakTilesPerSecond * (1 - s) ** 2;
        const span = MAX_REEL_TILES_PER_SECOND - g.blurFromTilesPerSecond;
        const opacity = Math.max(0, Math.min(1, (speed - g.blurFromTilesPerSecond) / span));
        return { offset: s, opacity: Math.round(opacity * 1000) / 1000 };
      });

  const cues: LuckyCue[] = [
    { cue: "whoosh", atMs: scrollStartMs, progress: 0 },
    ...ticksMs.map((atMs) => ({ cue: "tick" as const, atMs, progress: (atMs - scrollStartMs) / scrollMs })),
    { cue: "land", atMs: landMs, progress: 1 },
  ];

  return {
    kind: "wheel",
    design: "reel",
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
      { name: "scroll", startMs: scrollStartMs, durationMs: scrollMs },
      { name: "settle", startMs: landMs, durationMs: timing.settleMs },
      { name: "reveal", startMs: landMs + LUCKY_TIMING.plateDelayMs, durationMs: LUCKY_TIMING.plateMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    reel: { ...strip, scrollStartMs, scrollMs, easing: LUCKY_EASING.outCubic, blur, ticksMs },
  };
}

/** The strip's translateX at absolute play time `ms`. */
export function reelTranslateAt(plan: LuckyWheelReelPlan, ms: number): number {
  const r = plan.reel;
  const s = Math.max(0, Math.min(1, (ms - r.scrollStartMs) / r.scrollMs));
  return r.startX - r.distancePx * (1 - (1 - s) ** 3);
}
