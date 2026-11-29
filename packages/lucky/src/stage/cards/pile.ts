import { mulberry32 } from "../../prng";
import type { LuckyFrame } from "../clock";

/**
 * The face-down pile both card designs start from, and its cut passes (§S3 "Cut 3 × 350 ms", §S6 FLASH-3):
 * the top packet slides out and back while the bottom packet shifts the other way, alternating sides each
 * pass, all eased. The backs are identical and no face is ever swapped, so a cut never changes luminance.
 * Pure: the jitter is seeded from the play, never Math.random, so every OBS scene renders the same pile.
 */

export type LuckyPilePose = { x: number; y: number; rotate: number; scale: number };

/** The one transform shape every card frame uses, so WAAPI interpolates function by function. */
export function luckyPose(pose: Partial<LuckyPilePose> = {}): string {
  const { x = 0, y = 0, rotate = 0, scale = 1 } = pose;
  return `translate(${round(x)}px, ${round(y)}px) rotate(${round(rotate)}deg) scale(${round(scale)})`;
}

/** Each card sits this far above the one under it. */
const STACK_STEP_PX = 2.4;
const JITTER_PX = 3;
const JITTER_DEG = 2.5;

/** Stack poses, index 0 = top of the pile: seeded ±3 px / ±2.5° jitter around `base`. */
export function luckyPilePoses(count: number, seed: number, base: Partial<LuckyPilePose> = {}): LuckyPilePose[] {
  const rng = mulberry32((seed ^ 0x2545f491) >>> 0);
  return Array.from({ length: Math.max(0, count) }, (_, index) => {
    const level = count - 1 - index;
    return {
      x: (base.x ?? 0) + (rng() * 2 - 1) * JITTER_PX,
      y: (base.y ?? 0) - level * STACK_STEP_PX,
      rotate: (rng() * 2 - 1) * JITTER_DEG,
      scale: base.scale ?? 1,
    };
  });
}

export const LUCKY_CUT_MOTION = {
  /** The top packet's swing out (px, px up, deg). */
  packetX: 150,
  packetLift: 18,
  packetRotate: 9,
  /** The bottom packet's counter-shift. */
  restX: 70,
  restDrop: 8,
  restRotate: 4,
  /** Fraction of a pass spent going out; the rest comes back. */
  outFraction: 0.45,
  easing: "cubic-bezier(0.45, 0, 0.55, 1)",
} as const;

/** One card's frames for the cut passes: out and back each pass, alternating sides. */
export function luckyCutFrames(input: {
  rest: LuckyPilePose;
  packet: "top" | "bottom";
  startMs: number;
  passMs: number;
  passes: number;
  opacity?: number;
}): LuckyFrame[] {
  const m = LUCKY_CUT_MOTION;
  const { rest } = input;
  const opacity = input.opacity ?? 1;
  const frames: LuckyFrame[] = [];
  for (let pass = 0; pass < input.passes; pass++) {
    const side = pass % 2 === 0 ? 1 : -1;
    const start = input.startMs + pass * input.passMs;
    const out: LuckyPilePose =
      input.packet === "top"
        ? {
            ...rest,
            x: rest.x + side * m.packetX,
            y: rest.y - m.packetLift,
            rotate: rest.rotate + side * m.packetRotate,
          }
        : { ...rest, x: rest.x - side * m.restX, y: rest.y + m.restDrop, rotate: rest.rotate - side * m.restRotate };
    frames.push({ at: start, transform: luckyPose(rest), opacity, easing: m.easing });
    frames.push({ at: start + input.passMs * m.outFraction, transform: luckyPose(out), opacity, easing: m.easing });
    frames.push({ at: start + input.passMs, transform: luckyPose(rest), opacity });
  }
  return frames;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
