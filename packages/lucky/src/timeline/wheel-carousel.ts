import { LUCKY_CAROUSEL_GEOMETRY, type LuckyCarouselStrip, carouselStrip } from "../geometry/carousel";
import { MAX_TICKS_PER_SECOND } from "../photosafe";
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
 * Wheel `carousel` ("Vertical reel"): one ease-out-cubic `translateY` WAAPI animation on a column of event
 * rows that runs the full height of the stage, scrolling down through a framed window, plus a blur crossfade
 * layer above 5 rows/s. Peak speed ≤ 12 rows/s (the strip places the winner accordingly); one tick per row.
 *
 * Pace 1: enter 300 · scroll 5200 · settle 450 (the winner's row lifts, the rest dim) · hold · exit 400.
 * landMs 5500, fireMs 5900, ≈ 8.6 s with the default 2200 ms hold.
 */

export type LuckyWheelCarouselPlan = LuckyPlanBase & {
  kind: "wheel";
  design: "carousel";
  carousel: LuckyCarouselStrip & {
    scrollStartMs: number;
    scrollMs: number;
    /** The column's easing (exact ease-out cubic). */
    easing: string;
    settleMs: number;
    /** Blur crossfade layer opacity over the scroll (offsets 0..1 of scrollMs); empty with reduced effects. */
    blur: LuckyOpacityKeyframe[];
    /** Tick times (absolute ms), one per row passing the window line, ≤ 15 per second. */
    ticksMs: number[];
  };
};

export function planWheelCarousel(input: LuckyPlannerInput): LuckyWheelCarouselPlan | null {
  const timing = LUCKY_TIMING.carousel;
  const scrollMs = paced(timing.scrollMs, input.pace, timing.minScrollMs);
  const strip = carouselStrip({ items: input.items, winnerId: input.winnerId, seed: input.seed, motionMs: scrollMs });
  if (!strip) return null;
  const g = LUCKY_CAROUSEL_GEOMETRY;
  const scrollStartMs = LUCKY_TIMING.enterMs;
  const landMs = scrollStartMs + scrollMs;
  const revealEndMs = landMs + Math.max(timing.settleMs, LUCKY_TIMING.plateDelayMs + LUCKY_TIMING.plateMs);
  const finish = finishPlan({ revealEndMs, fireFromMs: landMs, holdMs: input.holdMs, fireOn: input.fireOn });

  // One tick per row boundary crossing the window line: the column moves `distancePx` in whole pitches.
  const steps = Math.round(strip.distancePx / g.pitch);
  const passes: number[] = [];
  for (let k = 1; k <= steps; k++) {
    passes.push(scrollStartMs + easeOutCubicInverse((k - 0.5) / steps) * scrollMs);
  }
  const ticksMs = thinTimes(passes, 1000 / MAX_TICKS_PER_SECOND);

  const blur = input.reducedEffects
    ? []
    : Array.from({ length: 11 }, (_, i) => {
        const s = i / 10;
        const speed = strip.peakRowsPerSecond * (1 - s) ** 2;
        const span = g.maxRowsPerSecond - g.blurFromRowsPerSecond;
        const opacity = Math.max(0, Math.min(1, (speed - g.blurFromRowsPerSecond) / span));
        return { offset: s, opacity: Math.round(opacity * 1000) / 1000 };
      });

  const cues: LuckyCue[] = [
    { cue: "whoosh", atMs: scrollStartMs, progress: 0 },
    ...ticksMs.map((atMs) => ({ cue: "tick" as const, atMs, progress: (atMs - scrollStartMs) / scrollMs })),
    { cue: "land", atMs: landMs, progress: 1 },
  ];

  return {
    kind: "wheel",
    design: "carousel",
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
    carousel: {
      ...strip,
      scrollStartMs,
      scrollMs,
      easing: LUCKY_EASING.outCubic,
      settleMs: timing.settleMs,
      blur,
      ticksMs,
    },
  };
}

/** The column's translateY at absolute play time `ms`. */
export function carouselTranslateAt(plan: LuckyWheelCarouselPlan, ms: number): number {
  const c = plan.carousel;
  const s = Math.max(0, Math.min(1, (ms - c.scrollStartMs) / c.scrollMs));
  return c.startY + c.distancePx * (1 - (1 - s) ** 3);
}
