import { LUCKY_DECK_MAX_CARDS } from "../constants";
import { LUCKY_CARD_GEOMETRY } from "./grid";

/**
 * The cards `fan` design: face-down cards (the Spotlight card, 228 × 320) held as a hand on an arc around a
 * pivot far below the stage, step = min(16°, 48° / (N − 1)) (the plan's 9° / 60° rule, kept inside the 1080 stage: the outer cards
 * never tilt past 24°). A pendulum pip above the hand
 * swings across it on the same pivot and settles over the winner, which rises and flips.
 *
 * Every pose is written relative to the hand's resting point (`restX`, `restY`, the centre card's centre) as a
 * centre-origin translate + rotate, so the cards share one transform shape with the pile (`luckyPose`).
 */

export const LUCKY_FAN_GEOMETRY = {
  restX: LUCKY_CARD_GEOMETRY.stageCenterX,
  restY: 430,
  /** Pivot distance below the centre card's centre: transform-origin 50% 260% of the 320 px card. */
  pivotRadius: 832,
  maxStepDeg: 16,
  spanDeg: 48,
  /** How far the picked card rises out of the hand (along its own axis). */
  liftPx: 40,
  /** The pip rides this far from the pivot (above the cards' top edges). */
  pipRadius: 1046,
  /** The pendulum may swing this far past the outer cards (deg), never further. */
  swingOverDeg: 5,
} as const;

export type LuckyFanSlot = { slot: number; angleDeg: number; x: number; y: number };

/** The step between neighbouring cards (0 for a single card). */
export function fanStepDeg(count: number): number {
  const n = Math.max(1, Math.min(LUCKY_DECK_MAX_CARDS.fan, Math.floor(count)));
  if (n <= 1) return 0;
  return Math.min(LUCKY_FAN_GEOMETRY.maxStepDeg, LUCKY_FAN_GEOMETRY.spanDeg / (n - 1));
}

/** A point at `angleDeg` and `radius` from the pivot, relative to the rest point. */
export function fanOffset(angleDeg: number, radius: number = LUCKY_FAN_GEOMETRY.pivotRadius): { x: number; y: number } {
  const g = LUCKY_FAN_GEOMETRY;
  const rad = (angleDeg * Math.PI) / 180;
  return { x: radius * Math.sin(rad), y: g.pivotRadius - radius * Math.cos(rad) };
}

/** Card poses in slot order: the angle and the centre offset from the rest point. */
export function fanSlots(count: number): LuckyFanSlot[] {
  const n = Math.max(0, Math.min(LUCKY_DECK_MAX_CARDS.fan, Math.floor(count)));
  const step = fanStepDeg(n);
  return Array.from({ length: n }, (_, slot) => {
    const angleDeg = (slot - (n - 1) / 2) * step;
    return { slot, angleDeg, ...fanOffset(angleDeg) };
  });
}

/** The pendulum's limit (deg either side of the centre). */
export function fanSwingLimitDeg(count: number): number {
  const n = Math.max(1, Math.min(LUCKY_DECK_MAX_CARDS.fan, Math.floor(count)));
  return ((n - 1) / 2) * fanStepDeg(n) + LUCKY_FAN_GEOMETRY.swingOverDeg;
}
