import { type LuckyWheelSlice, wheelLandingAngle, wheelRotationOffset, wheelSlices } from "../geometry/wheel";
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
 * Wheel `classic`: one pre-rendered SVG rotated by one WAAPI animation. A short ease-in-quad wind-up hands
 * over at peak speed to an ease-out-cubic deceleration (speed is continuous, rotation monotonic, no overshoot).
 * `laps` is the largest count that keeps the peak angular speed ≤ 900°/s (540°/s with the speed-blur layer
 * off). The landing angle sits inside the winner slice's inner 70% (seeded jitter).
 *
 * Pace 1: enter 300 · wind-up 250 + decel 4950 · settle 500 (plate from +200) · hold · exit 400.
 * landMs 5500, fireMs 5900, ≈ 8.6 s with the default 2200 ms hold.
 */

export type LuckyWheelKeyframe = { offset: number; rotateDeg: number; easing?: string };
export type LuckyOpacityKeyframe = { offset: number; opacity: number };

export type LuckyWheelClassicPlan = LuckyPlanBase & {
  kind: "wheel";
  design: "classic";
  wheel: {
    slices: LuckyWheelSlice[];
    winnerIndex: number;
    /** Wheel-frame angle that ends under the pointer. */
    targetAngleDeg: number;
    laps: number;
    /** Total clockwise rotation (CSS `rotate`, positive = clockwise). */
    rotationDeg: number;
    windupDeg: number;
    spinStartMs: number;
    windupMs: number;
    decelMs: number;
    /** windupMs + decelMs. */
    spinMs: number;
    peakDegPerSecond: number;
    maxDegPerSecond: number;
    /** Wheel group keyframes over the spin (offsets 0..1 of spinMs), each with its segment easing. */
    keyframes: LuckyWheelKeyframe[];
    /** Speed-blur layer opacity over the spin; empty with reduced effects (no blur layer). */
    blur: LuckyOpacityKeyframe[];
    /** Pointer flick / tick times (absolute ms) at slice-boundary passes, ≤ 15 per second. */
    flicksMs: number[];
  };
};

export function planWheelClassic(input: LuckyPlannerInput): LuckyWheelClassicPlan | null {
  const slices = wheelSlices(input.items);
  const winner = slices.find((slice) => slice.id === input.winnerId);
  if (!winner) return null;
  const timing = LUCKY_TIMING.wheel;
  const rng = mulberry32(input.seed);
  const targetAngleDeg = wheelLandingAngle(winner, rng());
  const offset = wheelRotationOffset(targetAngleDeg);
  const maxDegPerSecond = input.reducedEffects ? MAX_WHEEL_DEG_PER_SECOND_REDUCED : MAX_WHEEL_DEG_PER_SECOND;

  // Peak speed of wind-up (ease-in quad, W = v·tw/2) + decel (ease-out cubic, v = 3·D/td) is R / (td/3 + tw/2),
  // so the reachable rotation is cap·(td/3 + tw/2). Stretch the decel when pace leaves no room for one lap.
  // Durations always come from the full cap, so reducedEffects never moves landMs: main plans without it and
  // a reduced-effects stage maps its plan onto the message's timeline 1:1 (squeezing a longer local spin
  // into it would break the lower cap). The lower cap is met with fewer laps instead; at a fast pace that
  // can be under one full turn (never less than ~80°), which is what reduced motion asks for anyway.
  const windupMs = paced(timing.windupMs, input.pace, timing.minWindupMs);
  const tw = windupMs / 1000;
  const minDecelSeconds = 3 * ((timing.minLaps * 360 + offset) / MAX_WHEEL_DEG_PER_SECOND - tw / 2);
  const decelMs = Math.max(paced(timing.decelMs, input.pace, 0), Math.ceil(minDecelSeconds * 1000));
  const td = decelMs / 1000;
  const reach = maxDegPerSecond * (td / 3 + tw / 2);
  const minLaps = input.reducedEffects ? 0 : timing.minLaps;
  const laps = Math.max(minLaps, Math.floor((reach - offset) / 360));
  const rotationDeg = laps * 360 + offset;
  const decelDeg = rotationDeg / (1 + (1.5 * tw) / td);
  const windupDeg = rotationDeg - decelDeg;
  const peakDegPerSecond = (3 * decelDeg) / td;

  const spinStartMs = LUCKY_TIMING.enterMs;
  const spinMs = windupMs + decelMs;
  const landMs = spinStartMs + spinMs;
  const revealEndMs = landMs + Math.max(timing.settleMs, LUCKY_TIMING.plateDelayMs + LUCKY_TIMING.plateMs);
  const finish = finishPlan({ revealEndMs, fireFromMs: landMs, holdMs: input.holdMs, fireOn: input.fireOn });

  const timeAt = (rotation: number): number => {
    if (rotation <= windupDeg) return windupDeg > 0 ? tw * Math.sqrt(rotation / windupDeg) : 0;
    return tw + easeOutCubicInverse((rotation - windupDeg) / decelDeg) * td;
  };
  const passes: number[] = [];
  for (const slice of slices) {
    for (let rotation = mod(-slice.startDeg, 360) || 360; rotation < rotationDeg; rotation += 360) {
      passes.push(spinStartMs + timeAt(rotation) * 1000);
    }
  }
  const flicksMs = thinTimes(
    passes.sort((a, b) => a - b),
    1000 / MAX_TICKS_PER_SECOND,
  );

  const windupOffset = windupMs / spinMs;
  const blur = input.reducedEffects
    ? []
    : [
        { offset: 0, opacity: 0 },
        { offset: windupOffset, opacity: blurOpacity(1) },
        ...Array.from({ length: 10 }, (_, i) => {
          const s = (i + 1) / 10;
          return { offset: (windupMs + s * decelMs) / spinMs, opacity: blurOpacity((1 - s) ** 2) };
        }),
      ];

  const cues: LuckyCue[] = [
    { cue: "whoosh", atMs: spinStartMs, progress: 0 },
    ...flicksMs.map((atMs) => ({ cue: "tick" as const, atMs, progress: (atMs - spinStartMs) / spinMs })),
    { cue: "land", atMs: landMs, progress: 1 },
  ];

  return {
    kind: "wheel",
    design: "classic",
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
      { name: "windup", startMs: spinStartMs, durationMs: windupMs },
      { name: "spin", startMs: spinStartMs + windupMs, durationMs: decelMs },
      { name: "settle", startMs: landMs, durationMs: timing.settleMs },
      { name: "reveal", startMs: landMs + LUCKY_TIMING.plateDelayMs, durationMs: LUCKY_TIMING.plateMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    wheel: {
      slices,
      winnerIndex: winner.index,
      targetAngleDeg,
      laps,
      rotationDeg,
      windupDeg,
      spinStartMs,
      windupMs,
      decelMs,
      spinMs,
      peakDegPerSecond,
      maxDegPerSecond,
      keyframes: [
        { offset: 0, rotateDeg: 0, easing: LUCKY_EASING.inQuad },
        { offset: windupOffset, rotateDeg: windupDeg, easing: LUCKY_EASING.outCubic },
        { offset: 1, rotateDeg: rotationDeg },
      ],
      blur,
      flicksMs,
    },
  };
}

/** The wheel's rotation (deg) at absolute play time `ms`: the same curve the keyframes describe. */
export function wheelRotationAt(plan: LuckyWheelClassicPlan, ms: number): number {
  const w = plan.wheel;
  const t = ms - w.spinStartMs;
  if (t <= 0) return 0;
  if (t >= w.spinMs) return w.rotationDeg;
  if (t <= w.windupMs) return w.windupDeg * (t / w.windupMs) ** 2;
  const s = (t - w.windupMs) / w.decelMs;
  return w.windupDeg + (w.rotationDeg - w.windupDeg) * (1 - (1 - s) ** 3);
}

/** Blur-layer opacity for a speed fraction (0..1 of peak): invisible when slow, full near peak. */
function blurOpacity(speedFraction: number): number {
  return Math.round(Math.max(0, Math.min(1, (speedFraction - 0.3) / 0.5)) * 1000) / 1000;
}
