import { LUCKY_MIN_TEXT_PX } from "../constants";
import { MAX_REEL_TILES_PER_SECOND } from "../photosafe";
import { pickWeighted } from "../pick";
import { mulberry32, randomIntFrom } from "../prng";
import { luckyFaceLabelBox } from "./grid";
import { type LuckyLabelBox, type LuckyLabelFit, fitLuckyLabel } from "./text";

/**
 * The wheel `reel` design: a horizontal strip of event tiles slides under a static centre marker and stops
 * on the result. Tiles come from seeded weighted sampling (tile frequency matches odds; the landing tile's
 * neighbours are never hand-picked). The winner sits at the furthest index that keeps the peak speed at the
 * marker ≤ 15 tiles/s for an ease-out-cubic scroll (peak = 3·D/T), and the landing point is jittered inside
 * the winner tile's inner 60%.
 */

export const LUCKY_REEL_GEOMETRY = {
  pitch: 216,
  tileWidth: 200,
  tileHeight: 260,
  markerX: 540,
  centerY: 440,
  /** Tiles left of the starting tile (2.5 tiles are visible left of the marker). */
  tilesBeforeStart: 3,
  /** Tiles right of the winner (2.5 visible right of the marker). */
  tilesAfterWinner: 4,
  /** The landing point stays inside this centred share of the winner tile. */
  landingInner: 0.6,
  /** The blur crossfade layer shows above this speed. */
  blurFromTilesPerSecond: 6,
  minSteps: 4,
  /** The tile face's CSS box (.lucky-face[data-variant="reel"], written by LUCKY_STAGE_CSS). */
  padX: 12,
  padY: 16,
  border: 3,
  labelMaxPx: 40,
  labelMinPx: LUCKY_MIN_TEXT_PX,
  labelMaxLines: 3,
} as const;

export type LuckyReelStrip = {
  /** Item ids in strip order. */
  tiles: string[];
  /** Tile under the marker when the scroll starts. */
  startIndex: number;
  winnerIndex: number;
  /** Landing offset from the winner tile's centre, px (|jitter| ≤ 30% of the tile width). */
  jitterPx: number;
  /** Strip translateX at the start and at landing (the strip moves left: endX < startX). */
  startX: number;
  endX: number;
  distancePx: number;
  /** Peak speed at the marker for the given motion time. */
  peakTilesPerSecond: number;
};

/** The strip translateX that puts strip position `positionPx` (from the strip's left edge) under the marker. */
export function reelTranslateFor(positionPx: number): number {
  return LUCKY_REEL_GEOMETRY.markerX - positionPx;
}

export function reelStrip(input: {
  items: readonly { id: string; weight: number }[];
  winnerId: string;
  seed: number;
  /** The scroll's duration (ease-out cubic). */
  motionMs: number;
}): LuckyReelStrip | null {
  const g = LUCKY_REEL_GEOMETRY;
  if (!input.items.some((item) => item.id === input.winnerId)) return null;
  const rng = mulberry32(input.seed);
  const seconds = Math.max(0.001, input.motionMs / 1000);
  const jitter = (rng() * 2 - 1) * (g.landingInner / 2) * g.tileWidth;
  const maxDistance = (MAX_REEL_TILES_PER_SECOND * g.pitch * seconds) / 3;
  const steps = Math.max(g.minSteps, Math.floor((maxDistance - jitter) / g.pitch));
  const startIndex = g.tilesBeforeStart;
  const winnerIndex = startIndex + steps;
  const count = winnerIndex + g.tilesAfterWinner;

  const randomInt = randomIntFrom(rng);
  const tiles: string[] = [];
  for (let index = 0; index < count; index++) {
    if (index === winnerIndex) tiles.push(input.winnerId);
    else tiles.push(pickWeighted(input.items, randomInt)?.id ?? input.winnerId);
  }

  const startX = reelTranslateFor(startIndex * g.pitch + g.pitch / 2);
  const endX = reelTranslateFor(winnerIndex * g.pitch + g.pitch / 2 + jitter);
  const distancePx = startX - endX;
  return {
    tiles,
    startIndex,
    winnerIndex,
    jitterPx: jitter,
    startX,
    endX,
    distancePx,
    peakTilesPerSecond: (3 * distancePx) / g.pitch / seconds,
  };
}

/** A reel tile's label box (luckyFaceLabelBox over the tile). */
export function luckyReelLabelBox(heightPx?: number): LuckyLabelBox {
  const g = LUCKY_REEL_GEOMETRY;
  return luckyFaceLabelBox({ ...g, width: g.tileWidth, height: g.tileHeight }, heightPx);
}

/** Reel tile label fit: 40 → 32 px over 3 lines. */
export function fitReelLabel(label: string): LuckyLabelFit {
  return fitLuckyLabel(label, luckyReelLabelBox());
}
