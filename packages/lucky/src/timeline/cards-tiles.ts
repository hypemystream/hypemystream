import { LUCKY_DECK_MAX_CARDS } from "../constants";
import { type LuckyTileGrid, tileGridFor, tileShufflePasses } from "../geometry/tiles";
import { MAX_TICKS_PER_SECOND } from "../photosafe";
import {
  LUCKY_TIMING,
  type LuckyCue,
  type LuckyPlanBase,
  type LuckyPlannerInput,
  finishPlan,
  paced,
  sortCues,
  thinTimes,
} from "./shared";

/**
 * Cards `tiles` ("Mystery tiles"): a grid of identical face-down tiles changes places in 3 eased passes (the
 * last brings every tile home), the winner's tile rises with a soft aura that builds once, flips face-up with
 * one rotateY, then glides to the centre at 1.5× while the other tiles turn face-up dimmed, as proof of what
 * else was in play. Nothing changes brightness before the reveal: only positions move.
 *
 * Pace 1: enter 300 · shuffle 3 × 600 · pick 600 · flip 600 → landMs 3300 · reveal 600 → fireMs 3700 ·
 * hold 1600 · exit 400 ≈ 5.9 s.
 */

export type LuckyCardsTilesPlan = LuckyPlanBase & {
  kind: "cards";
  design: "tiles";
  tiles: {
    grid: LuckyTileGrid;
    winnerSlot: number;
    /** passes[p][i]: the slot tile i is at when pass p ends (the last pass is home). */
    passes: number[][];
    shuffleStartMs: number;
    shufflePassMs: number;
    shuffleEasing: string;
    pickStartMs: number;
    pickMs: number;
    flipStartMs: number;
    flipMs: number;
    revealStartMs: number;
    revealMs: number;
  };
};

export function planCardsTiles(input: LuckyPlannerInput): LuckyCardsTilesPlan | null {
  const deck = input.items.slice(0, LUCKY_DECK_MAX_CARDS.tiles);
  const winnerSlot = deck.findIndex((item) => item.id === input.winnerId);
  if (winnerSlot < 0) return null;
  const timing = LUCKY_TIMING.tiles;
  const grid = tileGridFor(deck.length);
  const n = grid.count;
  // A single tile has nothing to change places with.
  const passCount = n > 1 ? timing.shufflePasses : 0;
  const passes = tileShufflePasses(n, passCount, input.seed);

  const shuffleStartMs = LUCKY_TIMING.enterMs;
  const shufflePassMs = paced(timing.shufflePassMs, input.pace, timing.minShufflePassMs);
  const pickStartMs = shuffleStartMs + passCount * shufflePassMs;
  const pickMs = paced(timing.pickMs, input.pace, timing.minPickMs);
  const flipStartMs = pickStartMs + pickMs;
  const landMs = flipStartMs + timing.flipMs;
  const revealStartMs = landMs;
  const revealEndMs = revealStartMs + timing.revealMs;
  const finish = finishPlan({ revealEndMs, fireFromMs: landMs, holdMs: input.holdMs, fireOn: input.fireOn });

  const minCueGap = 1000 / MAX_TICKS_PER_SECOND;
  const cues: LuckyCue[] = [
    ...thinTimes(
      Array.from({ length: passCount }, (_, p) => shuffleStartMs + p * shufflePassMs),
      minCueGap,
    ).map((atMs) => ({ cue: "riffle" as const, atMs, progress: 0 })),
    { cue: "deal", atMs: pickStartMs, progress: 0.5 },
    { cue: "flip", atMs: flipStartMs, progress: 1 },
    { cue: "land", atMs: landMs, progress: 1 },
  ];

  return {
    kind: "cards",
    design: "tiles",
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
      { name: "shuffle", startMs: shuffleStartMs, durationMs: passCount * shufflePassMs },
      { name: "pick", startMs: pickStartMs, durationMs: pickMs },
      { name: "flip", startMs: flipStartMs, durationMs: timing.flipMs },
      { name: "reveal", startMs: revealStartMs, durationMs: timing.revealMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    tiles: {
      grid,
      winnerSlot,
      passes,
      shuffleStartMs,
      shufflePassMs,
      shuffleEasing: "cubic-bezier(0.45, 0, 0.55, 1)",
      pickStartMs,
      pickMs,
      flipStartMs,
      flipMs: timing.flipMs,
      revealStartMs,
      revealMs: timing.revealMs,
    },
  };
}
