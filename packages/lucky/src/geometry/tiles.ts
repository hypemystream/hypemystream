import { LUCKY_DECK_MAX_CARDS } from "../constants";
import { mulberry32, seededShuffle } from "../prng";
import { LUCKY_CARD_GEOMETRY } from "./grid";

/**
 * The cards `tiles` design ("Mystery tiles"): up to 12 square face-down tiles in a grid (2 columns up to 4
 * tiles, 3 up to 9, then 4; at most 3 rows). The tiles shuffle places a few times (identical backs, positions
 * only), one rises and flips, then glides to the centre while the others turn face-up, dimmed, as proof of
 * what else was in play. The tile face is the shared CardFace in its square `tile` variant.
 */

export const LUCKY_TILES_GEOMETRY = {
  size: LUCKY_CARD_GEOMETRY.tile.width,
  gap: 20,
  centerX: LUCKY_CARD_GEOMETRY.stageCenterX,
  centerY: 460,
  /** The winner settles at this scale; the others dim to `dimOpacity` once face-up. */
  winnerScale: 1.5,
  dimOpacity: 0.1,
} as const;

export type LuckyTileSlot = { slot: number; row: number; col: number; x: number; y: number };

export type LuckyTileGrid = { count: number; cols: number; rows: number; slots: LuckyTileSlot[] };

export function tileGridFor(count: number): LuckyTileGrid {
  const g = LUCKY_TILES_GEOMETRY;
  const n = Math.max(0, Math.min(LUCKY_DECK_MAX_CARDS.tiles, Math.floor(count)));
  if (n === 0) return { count: 0, cols: 0, rows: 0, slots: [] };
  const cols = n <= 4 ? Math.min(n, 2) : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const pitch = g.size + g.gap;
  const width = cols * pitch - g.gap;
  const height = rows * pitch - g.gap;
  const left = g.centerX - width / 2;
  const top = g.centerY - height / 2;
  const slots: LuckyTileSlot[] = [];
  for (let slot = 0; slot < n; slot++) {
    const row = Math.floor(slot / cols);
    const col = slot % cols;
    const inRow = Math.min(cols, n - row * cols);
    const rowOffset = ((cols - inRow) * pitch) / 2;
    slots.push({
      slot,
      row,
      col,
      x: left + rowOffset + col * pitch + g.size / 2,
      y: top + row * pitch + g.size / 2,
    });
  }
  return { count: n, cols, rows, slots };
}

/**
 * The shuffle: for each pass, the slot every tile visits (tile i ends each pass at `passes[p][i]`); the last
 * pass returns every tile home. Seeded, so every OBS scene shuffles alike. A derangement is not required
 * (a tile that stays put while others move still reads as a shuffle).
 */
export function tileShufflePasses(count: number, passes: number, seed: number): number[][] {
  const rng = mulberry32((seed ^ 0x165667b1) >>> 0);
  const home = Array.from({ length: Math.max(0, count) }, (_, i) => i);
  const result: number[][] = [];
  for (let p = 0; p < passes - 1; p++) result.push(seededShuffle(home, rng));
  if (passes > 0) result.push(home);
  return result;
}
