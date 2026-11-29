import { LUCKY_DECK_MAX_CARDS } from "../constants";
import { type LuckyGrid, gridFor, loopPath } from "../geometry/grid";
import { MAX_TICKS_PER_SECOND, MIN_REVISIT_MS } from "../photosafe";
import { mulberry32 } from "../prng";
import { mod } from "../util";
import {
  LUCKY_EASING,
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
 * Cards `spotlight` (the owner's flow, made photosafe): face-down pile → 3 eased cut passes → deal into a
 * 2- or 3-column grid, flipping face-up mid-flight → ONE constant-brightness selector glides card to card
 * along a closed loop and slows → settles on the winner → the others fade and drop while the winner moves to
 * the centre at 1.3× with a gold aura.
 *
 * Selection: H = L·N + dist(start, winner) hops, L laps (1..4), hop durations easing from
 * hopMin = max(150, 600 / N) ms up towards 600 ms, normalized to a fixed select time (3600 ms × pace, never
 * shorter than one lap at hopMin). Every hop ≥ hopMin, so a card is revisited no sooner than 600 ms.
 * N ≤ 2: no hops; the selector fades onto the winner during the settle.
 *
 * Pace 1, N = 6: enter 300 · cut 3 × 350 · deal 5 × 90 + 450 · select 3600 · settle 450 → landMs 6300 ·
 * reveal 600 → fireMs 7300 · hold 1600 · exit 400 ≈ 8.9 s.
 */

export type LuckySpotlightHop = {
  /** Slot the selector arrives at. */
  slot: number;
  /** Arrival time (absolute ms). */
  atMs: number;
  durationMs: number;
};

export type LuckyCardsSpotlightPlan = LuckyPlanBase & {
  kind: "cards";
  design: "spotlight";
  spotlight: {
    grid: LuckyGrid;
    /** Slots in selector visit order (closed loop). */
    loop: number[];
    winnerSlot: number;
    startSlot: number;
    laps: number;
    hopMinMs: number;
    cutStartMs: number;
    cutPassMs: number;
    cutPasses: number;
    dealStartMs: number;
    /** Card `slot` leaves the pile at dealStartMs + slot × dealStaggerMs. */
    dealStaggerMs: number;
    dealFlightMs: number;
    dealEasing: string;
    selectStartMs: number;
    selectMs: number;
    hops: LuckySpotlightHop[];
    /** One selector animation over the select phase: offset 0 = startSlot, then each hop's arrival. */
    selectorKeyframes: Array<{ offset: number; slot: number }>;
    settleStartMs: number;
    settleMs: number;
    revealStartMs: number;
    revealOthersMs: number;
    revealWinnerMs: number;
  };
};

export function planCardsSpotlight(input: LuckyPlannerInput): LuckyCardsSpotlightPlan | null {
  const deck = input.items.slice(0, LUCKY_DECK_MAX_CARDS.spotlight);
  const winnerSlot = deck.findIndex((item) => item.id === input.winnerId);
  if (winnerSlot < 0) return null;
  const timing = LUCKY_TIMING.spotlight;
  const rng = mulberry32(input.seed);
  const grid = gridFor(deck.length);
  const loop = loopPath(grid);
  const n = grid.count;
  const hopMinMs = Math.max(timing.minHopFloorMs, Math.ceil(MIN_REVISIT_MS / n));

  const cutStartMs = LUCKY_TIMING.enterMs;
  const cutPassMs = paced(timing.cutPassMs, input.pace, timing.minCutPassMs);
  const dealStartMs = cutStartMs + cutPassMs * timing.cutPasses;
  const dealStaggerMs = paced(timing.dealStaggerMs, input.pace, timing.minDealStaggerMs);
  const dealFlightMs = paced(timing.dealFlightMs, input.pace, timing.minDealFlightMs);
  const selectStartMs = dealStartMs + (n - 1) * dealStaggerMs + dealFlightMs;

  // N ≤ 2 never hops: the selector simply fades onto the winner.
  let startPos = loop.indexOf(winnerSlot);
  let laps = 0;
  let selectMs = 0;
  let durations: number[] = [];
  if (n > 2) {
    startPos = Math.floor(rng() * n);
    const dist = mod(loop.indexOf(winnerSlot) - startPos, n);
    selectMs = Math.max(paced(timing.selectMs, input.pace, 0), (n + dist) * hopMinMs);
    const best = chooseLaps({ n, dist, hopMinMs, selectMs, maxLaps: timing.maxLaps, targetMaxHopMs: timing.maxHopMs });
    laps = best.laps;
    durations = hopDurations(best.hops, hopMinMs, best.maxHopMs);
  }

  const startSlot = loop[startPos] as number;
  const hops: LuckySpotlightHop[] = [];
  const selectorKeyframes: Array<{ offset: number; slot: number }> = [{ offset: 0, slot: startSlot }];
  let elapsed = 0;
  durations.forEach((durationMs, k) => {
    elapsed += durationMs;
    const slot = loop[mod(startPos + k + 1, n)] as number;
    hops.push({ slot, atMs: selectStartMs + elapsed, durationMs });
    selectorKeyframes.push({ offset: selectMs > 0 ? Math.min(1, elapsed / selectMs) : 1, slot });
  });

  const settleStartMs = selectStartMs + selectMs;
  const landMs = settleStartMs + timing.settleMs;
  const revealStartMs = landMs;
  const revealEndMs = revealStartMs + Math.max(timing.revealOthersMs, timing.revealWinnerMs);
  const finish = finishPlan({ revealEndMs, fireFromMs: revealEndMs, holdMs: input.holdMs, fireOn: input.fireOn });

  const minCueGap = 1000 / MAX_TICKS_PER_SECOND;
  const dealTimes = Array.from({ length: n }, (_, slot) => dealStartMs + slot * dealStaggerMs);
  const cues: LuckyCue[] = [
    ...Array.from({ length: timing.cutPasses }, (_, i) => ({
      cue: "riffle" as const,
      atMs: cutStartMs + i * cutPassMs,
      progress: 0,
    })),
    ...thinTimes(dealTimes, minCueGap).map((atMs) => ({ cue: "deal" as const, atMs, progress: 0 })),
    ...thinTimes(
      dealTimes.map((t) => t + dealFlightMs / 2),
      minCueGap,
    ).map((atMs) => ({ cue: "flip" as const, atMs, progress: 0 })),
    ...thinTimes(
      hops.map((hop) => hop.atMs),
      minCueGap,
    ).map((atMs) => ({ cue: "tick" as const, atMs, progress: selectMs > 0 ? (atMs - selectStartMs) / selectMs : 1 })),
    { cue: "land", atMs: settleStartMs, progress: 1 },
  ];

  return {
    kind: "cards",
    design: "spotlight",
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
      { name: "cut", startMs: cutStartMs, durationMs: cutPassMs * timing.cutPasses },
      { name: "deal", startMs: dealStartMs, durationMs: selectStartMs - dealStartMs },
      { name: "select", startMs: selectStartMs, durationMs: selectMs },
      { name: "settle", startMs: settleStartMs, durationMs: timing.settleMs },
      { name: "reveal", startMs: revealStartMs, durationMs: revealEndMs - revealStartMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    spotlight: {
      grid,
      loop,
      winnerSlot,
      startSlot,
      laps,
      hopMinMs,
      cutStartMs,
      cutPassMs,
      cutPasses: timing.cutPasses,
      dealStartMs,
      dealStaggerMs,
      dealFlightMs,
      dealEasing: LUCKY_EASING.spring,
      selectStartMs,
      selectMs,
      hops,
      selectorKeyframes,
      settleStartMs,
      settleMs: timing.settleMs,
      revealStartMs,
      revealOthersMs: timing.revealOthersMs,
      revealWinnerMs: timing.revealWinnerMs,
    },
  };
}

/** Ease-in on hop duration (hops lengthen as the selector slows). */
function hopEase(u: number): number {
  return u * u;
}

/**
 * Picks the lap count whose slowest hop lands closest to the target (600 ms), among lap counts whose hops all
 * fit in `selectMs` at ≥ hopMin. Ties go to more laps. `(n + dist) · hopMin ≤ selectMs` guarantees L = 1 fits.
 */
function chooseLaps(input: {
  n: number;
  dist: number;
  hopMinMs: number;
  selectMs: number;
  maxLaps: number;
  targetMaxHopMs: number;
}): { laps: number; hops: number; maxHopMs: number } {
  let best: { laps: number; hops: number; maxHopMs: number; score: number } | null = null;
  for (let laps = 1; laps <= input.maxLaps; laps++) {
    const hops = laps * input.n + input.dist;
    if (hops * input.hopMinMs > input.selectMs + 1e-6) continue;
    let easeSum = 0;
    for (let i = 0; i < hops; i++) easeSum += hopEase(hops > 1 ? i / (hops - 1) : 1);
    const maxHopMs = input.hopMinMs + (input.selectMs - hops * input.hopMinMs) / easeSum;
    const score = Math.abs(maxHopMs - input.targetMaxHopMs);
    if (!best || score < best.score - 1e-9 || (Math.abs(score - best.score) <= 1e-9 && laps > best.laps)) {
      best = { laps, hops, maxHopMs, score };
    }
  }
  if (best) return best;
  // Unreachable with the select-time floor; keep one plain lap at hopMin rather than throw.
  const hops = input.n + input.dist;
  return { laps: 1, hops, maxHopMs: input.hopMinMs };
}

function hopDurations(hops: number, hopMinMs: number, maxHopMs: number): number[] {
  return Array.from(
    { length: hops },
    (_, i) => hopMinMs + (maxHopMs - hopMinMs) * hopEase(hops > 1 ? i / (hops - 1) : 1),
  );
}
