import { LUCKY_MIN_TEXT_PX, LUCKY_PLATE_LABEL_MIN_PX } from "../constants";
import { luckyPickWeight } from "../pick";
import { mod } from "../util";
import {
  LUCKY_CHAR_WIDTH_EM,
  LUCKY_LABEL_SIDE_PAD_EM,
  LUCKY_LINE_HEIGHT,
  type LuckyLabelFit,
  fitLuckyLabel,
  luckyTextUnits,
  truncateLuckyText,
} from "./text";

/**
 * Wheel geometry on the 1080 stage (Decision (f)). Slices are proportional to weight (360 × w / Σw), the model
 * viewers know from Streamlabs and Wheel of Names: equal slices with hidden weights would misstate the odds.
 * Angles are degrees clockwise from 12 o'clock, in the wheel's own frame; the pointer sits at the top.
 */

export const LUCKY_WHEEL_GEOMETRY = {
  centerX: 540,
  centerY: 440,
  radius: 400,
  hubRadius: 72,
  /** Labels start no closer to the centre than this and stop this far inside the rim. */
  labelMinRadius: 96,
  labelRimInset: 28,
  /** Radial labels auto-fit 40 → 32 px, then ellipsize; slices under 12° hide their label (colour stays). */
  labelMaxPx: 40,
  labelMinPx: LUCKY_MIN_TEXT_PX,
  minLabelSweepDeg: 12,
  pointerAngleDeg: 0,
} as const;

/**
 * The result plate every design shows (stage px). LUCKY_STAGE_CSS writes these into .lucky-plate and its
 * label, so the label fit and the stage's height budget measure the box the stage renders. Its label is at
 * least 56 px, over at most 2 lines.
 */
export const LUCKY_PLATE_BOX = {
  minWidth: 520,
  maxWidth: 920,
  padX: 48,
  padTop: 14,
  padBottom: 18,
  border: 4,
  titlePx: 32,
  titleLineHeight: 1.2,
  labelLineHeight: 1.1,
  labelMaxLines: 2,
  labelMaxPx: 72,
  labelMinPx: LUCKY_PLATE_LABEL_MIN_PX,
} as const;

export type LuckyWheelSlice = {
  id: string;
  index: number;
  startDeg: number;
  endDeg: number;
  sweepDeg: number;
  midDeg: number;
  /** Share of the wheel, 0..1. */
  fraction: number;
};

/** Slices in item order. The last slice ends at exactly 360. Zero total weight falls back to equal slices. */
export function wheelSlices(items: readonly { id: string; weight: number }[]): LuckyWheelSlice[] {
  if (items.length === 0) return [];
  const weights = items.map((item) => luckyPickWeight(item.weight));
  let total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) {
    weights.fill(1);
    total = weights.length;
  }
  const slices: LuckyWheelSlice[] = [];
  let cursor = 0;
  items.forEach((item, index) => {
    const fraction = (weights[index] ?? 0) / total;
    const startDeg = cursor;
    const endDeg = index === items.length - 1 ? 360 : cursor + fraction * 360;
    cursor = endDeg;
    slices.push({
      id: item.id,
      index,
      startDeg,
      endDeg,
      sweepDeg: endDeg - startDeg,
      midDeg: (startDeg + endDeg) / 2,
      fraction,
    });
  });
  return slices;
}

/** The point at `angleDeg` (clockwise from 12 o'clock) on a circle. */
export function wheelPoint(angleDeg: number, radius: number, cx: number, cy: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + radius * Math.sin(rad), y: cy - radius * Math.cos(rad) };
}

/** SVG path for a slice (a pie wedge; a lone 360° slice is a full circle). */
export function wheelSlicePath(
  slice: Pick<LuckyWheelSlice, "startDeg" | "endDeg" | "sweepDeg">,
  radius: number = LUCKY_WHEEL_GEOMETRY.radius,
  cx: number = LUCKY_WHEEL_GEOMETRY.centerX,
  cy: number = LUCKY_WHEEL_GEOMETRY.centerY,
): string {
  const r = round(radius);
  if (slice.sweepDeg >= 359.999) {
    return `M ${round(cx - radius)} ${round(cy)} A ${r} ${r} 0 1 1 ${round(cx + radius)} ${round(cy)} A ${r} ${r} 0 1 1 ${round(cx - radius)} ${round(cy)} Z`;
  }
  const from = wheelPoint(slice.startDeg, radius, cx, cy);
  const to = wheelPoint(slice.endDeg, radius, cx, cy);
  const large = slice.sweepDeg > 180 ? 1 : 0;
  return `M ${round(cx)} ${round(cy)} L ${round(from.x)} ${round(from.y)} A ${r} ${r} 0 ${large} 1 ${round(to.x)} ${round(to.y)} Z`;
}

export type LuckyWheelLabel = LuckyLabelFit & {
  /** Radial extent of the text (it runs outward along the slice's mid angle, anchored at the rim end). */
  radiusStart: number;
  radiusEnd: number;
};

/**
 * Radial label fit: 40 → 32 px, then an ellipsis (≈ 16 chars at 32 px on a wide slice). The text starts far
 * enough out that the slice is at least one line tall there. Hidden under 12° or when fewer than 4 chars fit.
 */
export function fitWheelLabel(label: string, sweepDeg: number): LuckyWheelLabel {
  const g = LUCKY_WHEEL_GEOMETRY;
  const radiusEnd = g.radius - g.labelRimInset;
  const hidden: LuckyWheelLabel = {
    text: "",
    fontPx: g.labelMinPx,
    lines: 0,
    truncated: label.trim().length > 0,
    hidden: true,
    radiusStart: radiusEnd,
    radiusEnd,
  };
  if (!(sweepDeg >= g.minLabelSweepDeg)) return hidden;
  const text = label.trim().replace(/\s+/g, " ");
  if (!text) return hidden;
  const sweepRad = (Math.min(sweepDeg, 180) * Math.PI) / 180;
  const startFor = (fontPx: number) =>
    Math.max(g.labelMinRadius, g.hubRadius + 16, (fontPx * LUCKY_LINE_HEIGHT) / sweepRad);

  for (let fontPx = g.labelMaxPx; fontPx >= g.labelMinPx; fontPx -= 2) {
    const radiusStart = startFor(fontPx);
    const fit = fitLuckyLabel(text, { widthPx: radiusEnd - radiusStart, maxLines: 1, maxPx: fontPx, minPx: fontPx });
    if (!fit.hidden && !fit.truncated) return { ...fit, radiusStart, radiusEnd };
  }
  const radiusStart = startFor(g.labelMinPx);
  const chars = Math.floor((radiusEnd - radiusStart) / (g.labelMinPx * LUCKY_CHAR_WIDTH_EM));
  if (chars < 4) return hidden;
  return {
    text: truncateLuckyText(text, chars, true),
    fontPx: g.labelMinPx,
    lines: 1,
    truncated: luckyTextUnits(text) > chars,
    hidden: false,
    radiusStart,
    radiusEnd,
  };
}

/**
 * The result plate label: 72 → 56 px, two lines, then an ellipsis. Its width is the widest plate's content box
 * less the label's own 0.12em side padding.
 */
export function fitPlateLabel(label: string): LuckyLabelFit {
  const plate = LUCKY_PLATE_BOX;
  return fitLuckyLabel(label, {
    widthPx: plate.maxWidth - 2 * (plate.padX + plate.border),
    insetEm: 2 * LUCKY_LABEL_SIDE_PAD_EM,
    maxLines: plate.labelMaxLines,
    maxPx: plate.labelMaxPx,
    minPx: plate.labelMinPx,
  });
}

/** The plate's rendered height (stage px) for a fitted label, with or without the kicker title. */
export function luckyPlateHeightPx(label: LuckyLabelFit, withTitle: boolean): number {
  const plate = LUCKY_PLATE_BOX;
  const titlePx = withTitle ? plate.titlePx * plate.titleLineHeight : 0;
  const labelPx = label.hidden ? 0 : label.lines * label.fontPx * plate.labelLineHeight;
  return 2 * plate.border + plate.padTop + plate.padBottom + titlePx + labelPx;
}

/** Where the wheel lands inside a slice: `u` (0..1, seeded) maps into the slice's inner 70%. */
export function wheelLandingAngle(slice: Pick<LuckyWheelSlice, "startDeg" | "sweepDeg">, u: number): number {
  const t = Math.max(0, Math.min(1, u));
  return slice.startDeg + slice.sweepDeg * (0.15 + 0.7 * t);
}

/** The smallest clockwise rotation in [0, 360) that brings `targetAngleDeg` under the pointer. */
export function wheelRotationOffset(
  targetAngleDeg: number,
  pointerAngleDeg: number = LUCKY_WHEEL_GEOMETRY.pointerAngleDeg,
): number {
  return mod(pointerAngleDeg - targetAngleDeg, 360);
}

/** The wheel angle under the pointer after rotating the wheel clockwise by `rotationDeg`. */
export function wheelAngleUnderPointer(
  rotationDeg: number,
  pointerAngleDeg: number = LUCKY_WHEEL_GEOMETRY.pointerAngleDeg,
): number {
  return mod(pointerAngleDeg - rotationDeg, 360);
}

/** The slice containing a wheel angle. */
export function wheelSliceAt<S extends Pick<LuckyWheelSlice, "startDeg" | "endDeg">>(
  slices: readonly S[],
  angleDeg: number,
): S | null {
  const angle = mod(angleDeg, 360);
  return slices.find((slice) => angle >= slice.startDeg && angle < slice.endDeg) ?? slices[slices.length - 1] ?? null;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
