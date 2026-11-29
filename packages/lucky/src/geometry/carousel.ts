import { LUCKY_MIN_TEXT_PX, LUCKY_STAGE_SIZE } from "../constants";
import { pickWeighted } from "../pick";
import { mulberry32, randomIntFrom } from "../prng";
import { LUCKY_LABEL_SIDE_PAD_EM, type LuckyLabelFit, fitLuckyLabel } from "./text";

/**
 * The wheel `carousel` design ("Vertical reel"): a column of wide event rows runs from the top of the stage to
 * the bottom, scrolling DOWN through a framed window in the middle, and stops with the winner's row in the
 * window. Rows come from seeded weighted sampling (row frequency matches odds), exactly like the event reel's
 * tiles. The winner sits at the furthest index that keeps the peak speed at the window ≤ 12 rows/s for an
 * ease-out-cubic scroll (peak = 3·D/T), and it lands centred (no jitter: a slot reel settles square).
 *
 * Strip coordinates: row k's top is at `(count − 1 − k) · pitch` inside the strip (row 0 at the bottom), so a
 * growing translateY moves the column down and brings higher rows in from the top.
 */

export const LUCKY_CAROUSEL_GEOMETRY = {
  rowWidth: 720,
  rowHeight: 124,
  pitch: 140,
  centerX: LUCKY_STAGE_SIZE / 2,
  /** The window's centre line. */
  markerY: 520,
  /** Rows under the starting row and over the winner (the column shows about 7.7 rows top to bottom). */
  rowsBeforeStart: 5,
  rowsAfterWinner: 5,
  /** Peak speed at the window (≤ the photosafe reel cap of 15). */
  maxRowsPerSecond: 12,
  /** The blur crossfade layer shows above this speed. */
  blurFromRowsPerSecond: 5,
  minSteps: 5,
  /** The row face's CSS box (.lucky-row, written by LUCKY_STAGE_CSS). */
  padX: 22,
  padY: 12,
  border: 4,
  /** The medallion / art window on the row's left. */
  focalPx: 84,
  focalGapPx: 22,
  /** The odds chip on the row's right (when shown), with its gap. */
  oddsWidthPx: 120,
  labelMaxPx: 52,
  labelMinPx: 34,
  labelMaxLines: 2,
} as const;

export type LuckyCarouselStrip = {
  /** Item ids in strip order (index 0 = the bottom row). */
  rows: string[];
  startIndex: number;
  winnerIndex: number;
  /** Strip translateY at the start and at landing (the strip moves down: endY > startY). */
  startY: number;
  endY: number;
  distancePx: number;
  /** Peak speed at the window for the given motion time. */
  peakRowsPerSecond: number;
};

/** The strip's height for `count` rows. */
export function carouselStripHeight(count: number): number {
  return count * LUCKY_CAROUSEL_GEOMETRY.pitch;
}

/** The top of row `index` inside a strip of `count` rows. */
export function carouselRowTop(index: number, count: number): number {
  return (count - 1 - index) * LUCKY_CAROUSEL_GEOMETRY.pitch;
}

/** The strip translateY that centres row `index` (of `count`) on the window line. */
export function carouselTranslateFor(index: number, count: number): number {
  const g = LUCKY_CAROUSEL_GEOMETRY;
  return g.markerY - carouselRowTop(index, count) - g.pitch / 2;
}

export function carouselStrip(input: {
  items: readonly { id: string; weight: number }[];
  winnerId: string;
  seed: number;
  /** The scroll's duration (ease-out cubic). */
  motionMs: number;
}): LuckyCarouselStrip | null {
  const g = LUCKY_CAROUSEL_GEOMETRY;
  if (!input.items.some((item) => item.id === input.winnerId)) return null;
  const rng = mulberry32((input.seed ^ 0x6c8e9cf5) >>> 0);
  const seconds = Math.max(0.001, input.motionMs / 1000);
  const steps = Math.max(g.minSteps, Math.floor((g.maxRowsPerSecond * seconds) / 3));
  const startIndex = g.rowsBeforeStart;
  const winnerIndex = startIndex + steps;
  const count = winnerIndex + 1 + g.rowsAfterWinner;

  const randomInt = randomIntFrom(rng);
  const rows: string[] = [];
  for (let index = 0; index < count; index++) {
    if (index === winnerIndex) rows.push(input.winnerId);
    else rows.push(pickWeighted(input.items, randomInt)?.id ?? input.winnerId);
  }

  const startY = carouselTranslateFor(startIndex, count);
  const endY = carouselTranslateFor(winnerIndex, count);
  const distancePx = endY - startY;
  return {
    rows,
    startIndex,
    winnerIndex,
    startY,
    endY,
    distancePx,
    peakRowsPerSecond: (3 * distancePx) / g.pitch / seconds,
  };
}

/** The label box of a row: what the medallion, the paddings and (when shown) the odds chip leave. */
export function carouselLabelWidthPx(withOdds: boolean): number {
  const g = LUCKY_CAROUSEL_GEOMETRY;
  return g.rowWidth - 2 * (g.padX + g.border) - g.focalPx - g.focalGapPx - (withOdds ? g.oddsWidthPx : 0);
}

/** Row label fit: 52 → 34 px over at most 2 lines. */
export function fitCarouselLabel(label: string, withOdds: boolean): LuckyLabelFit {
  const g = LUCKY_CAROUSEL_GEOMETRY;
  return fitLuckyLabel(label, {
    widthPx: carouselLabelWidthPx(withOdds),
    insetEm: 2 * LUCKY_LABEL_SIDE_PAD_EM,
    maxLines: g.labelMaxLines,
    maxPx: g.labelMaxPx,
    minPx: Math.max(LUCKY_MIN_TEXT_PX, g.labelMinPx),
    heightPx: g.rowHeight - 2 * (g.padY + g.border),
  });
}
