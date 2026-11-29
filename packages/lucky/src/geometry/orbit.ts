import { LUCKY_STAGE_SIZE } from "../constants";
import { LUCKY_LABEL_SIDE_PAD_EM, type LuckyLabelFit, fitLuckyLabel } from "./text";

/**
 * The wheel `orbit` design: every event sits on a round chip in a ring around a hub; a single highlighter ring
 * orbits the hub on one rotate animation, slows and settles on the winner's chip, and the hub then shows the
 * result. Chips are discs (not squares) so neighbours never overlap on the diagonals; their size steps down
 * with the count so 12 chips still clear each other on a 326 px ring (and the bottom chip's odds chip clears the attribution pill).
 *
 * Angles are degrees clockwise from 12 o'clock: chip i sits at i · (360 / n).
 */

export const LUCKY_ORBIT_GEOMETRY = {
  centerX: LUCKY_STAGE_SIZE / 2,
  centerY: 470,
  radius: 326,
  /** The gap between the hub and the inner edge of the chips (the highlighter's notch rides in it). */
  hubGap: 30,
  /** Chip label: 40 → 32 px over at most 3 lines, inside the disc's central band. */
  labelMaxPx: 40,
  labelMinPx: 32,
  labelMaxLines: 3,
  /** Share of the chip's diameter the label may use (the disc's chord at the label band). */
  labelWidthShare: 0.88,
  labelHeightShare: 0.66,
  /** Hub result label: 64 → 40 px over at most 3 lines. */
  hubLabelMaxPx: 64,
  hubLabelMinPx: 40,
  hubLabelMaxLines: 3,
  hubLabelWidthShare: 0.78,
  /** The highlighter ring's margin around a chip, and its stroke. */
  ringPad: 14,
  ringStroke: 6,
} as const;

/** The chip diameter for `count` chips: the largest that keeps neighbours ≥ 10 px apart on the ring. */
export function orbitChipSize(count: number): number {
  if (count <= 6) return 230;
  if (count <= 8) return 216;
  if (count <= 10) return 184;
  return 156;
}

/** The degrees between neighbouring chips. */
export function orbitStepDeg(count: number): number {
  return 360 / Math.max(1, count);
}

export type LuckyOrbitChip = { index: number; angleDeg: number; x: number; y: number };

/** Chip centres in entry order. */
export function orbitChips(count: number): LuckyOrbitChip[] {
  const g = LUCKY_ORBIT_GEOMETRY;
  const n = Math.max(0, Math.floor(count));
  return Array.from({ length: n }, (_, index) => {
    const angleDeg = index * orbitStepDeg(n);
    const rad = (angleDeg * Math.PI) / 180;
    return {
      index,
      angleDeg,
      x: g.centerX + g.radius * Math.sin(rad),
      y: g.centerY - g.radius * Math.cos(rad),
    };
  });
}

/** The hub's diameter for `count` chips. */
export function orbitHubSize(count: number): number {
  const g = LUCKY_ORBIT_GEOMETRY;
  return Math.round(2 * (g.radius - orbitChipSize(count) / 2 - g.hubGap));
}

/** A chip's label fit (the same box for every chip of a play). */
export function fitOrbitLabel(label: string, count: number): LuckyLabelFit {
  const g = LUCKY_ORBIT_GEOMETRY;
  const size = orbitChipSize(count);
  return fitLuckyLabel(label, {
    widthPx: size * g.labelWidthShare,
    insetEm: 2 * LUCKY_LABEL_SIDE_PAD_EM,
    maxLines: g.labelMaxLines,
    maxPx: g.labelMaxPx,
    minPx: g.labelMinPx,
    heightPx: size * g.labelHeightShare,
  });
}

/** The hub's result label fit. */
export function fitOrbitHubLabel(label: string, count: number): LuckyLabelFit {
  const g = LUCKY_ORBIT_GEOMETRY;
  const size = orbitHubSize(count);
  return fitLuckyLabel(label, {
    widthPx: size * g.hubLabelWidthShare,
    insetEm: 2 * LUCKY_LABEL_SIDE_PAD_EM,
    maxLines: g.hubLabelMaxLines,
    maxPx: g.hubLabelMaxPx,
    minPx: g.hubLabelMinPx,
    heightPx: size * 0.6,
  });
}
