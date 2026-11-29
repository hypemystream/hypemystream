import { LUCKY_DECK_MAX_CARDS } from "../constants";
import { type LuckyFanSlot, fanSlots, fanSwingLimitDeg } from "../geometry/fan";
import { MAX_TICKS_PER_SECOND } from "../photosafe";
import { mulberry32 } from "../prng";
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
 * Cards `fan`: a face-down pile opens into a hand on an arc (each card eases out to its angle, a little after
 * the one before), a pendulum pip swings across the hand above it, each swing shorter, and settles over the
 * winner; that card rises out of the hand, then glides to the centre at 1.3× and flips face-up while the rest
 * of the hand fades and drops. Backs are identical and nothing changes brightness: only positions move.
 *
 * The pendulum is sampled into keyframes of one rotate animation. It swings in "tanh space" around the
 * winner's angle with an amplitude that decays to zero, so it always ends exactly on the winner and never
 * leaves the hand (± the outer cards' angle + 5°), with no clamp kinks.
 *
 * Pace 1, N = 7: enter 300 · open 6 × 45 + 700 · sweep 3600 · settle 450 → landMs 5320 · reveal 700 →
 * fireMs 6420 · hold 1600 · exit 400 ≈ 8.4 s.
 */

export type LuckyCardsFanPlan = LuckyPlanBase & {
  kind: "cards";
  design: "fan";
  fan: {
    slots: LuckyFanSlot[];
    winnerSlot: number;
    openStartMs: number;
    openStaggerMs: number;
    openMs: number;
    openEasing: string;
    sweepStartMs: number;
    sweepMs: number;
    /** The pip's rotation over the sweep (offset 0..1 of sweepMs → deg); a single card has no sweep. */
    pendulum: Array<{ offset: number; deg: number }>;
    settleStartMs: number;
    settleMs: number;
    revealStartMs: number;
    revealMs: number;
  };
};

/** Samples per sweep: dense enough that the linear segments read as one smooth swing. */
const PENDULUM_SAMPLES = 72;
/** The amplitude decay exponent (a heavier tail settles more gently). */
const DECAY = 1.7;

export function planCardsFan(input: LuckyPlannerInput): LuckyCardsFanPlan | null {
  const deck = input.items.slice(0, LUCKY_DECK_MAX_CARDS.fan);
  const winnerSlot = deck.findIndex((item) => item.id === input.winnerId);
  if (winnerSlot < 0) return null;
  const timing = LUCKY_TIMING.fan;
  const slots = fanSlots(deck.length);
  const n = slots.length;
  const rng = mulberry32((input.seed ^ 0x27d4eb2f) >>> 0);

  const openStartMs = LUCKY_TIMING.enterMs;
  const openStaggerMs = n > 1 ? timing.openStaggerMs : 0;
  const openMs = paced(timing.openMs, input.pace, timing.minOpenMs);
  const sweepStartMs = openStartMs + (n - 1) * openStaggerMs + openMs;
  const sweepMs = n > 1 ? paced(timing.sweepMs, input.pace, timing.minSweepMs) : 0;
  const settleStartMs = sweepStartMs + sweepMs;
  const landMs = settleStartMs + timing.settleMs;
  const revealStartMs = landMs;
  const revealEndMs = revealStartMs + timing.revealMs;
  const finish = finishPlan({ revealEndMs, fireFromMs: revealEndMs, holdMs: input.holdMs, fireOn: input.fireOn });

  const winnerDeg = slots[winnerSlot]?.angleDeg ?? 0;
  const pendulum: Array<{ offset: number; deg: number }> = [];
  if (n > 1) {
    const limit = fanSwingLimitDeg(n);
    // Start at the end of the hand away from the winner (a seeded side when the winner is the middle card).
    const side = winnerDeg === 0 ? (rng() < 0.5 ? -1 : 1) : -Math.sign(winnerDeg);
    const startDeg = side * (limit - 1);
    const toU = (deg: number) => Math.atanh(Math.max(-0.999, Math.min(0.999, deg / limit)));
    const uWin = toU(winnerDeg);
    const uStart = toU(startDeg);
    for (let i = 0; i <= PENDULUM_SAMPLES; i++) {
      const s = i / PENDULUM_SAMPLES;
      const u = uWin + (uStart - uWin) * (1 - s) ** DECAY * Math.cos(Math.PI * timing.swings * s);
      const deg = i === PENDULUM_SAMPLES ? winnerDeg : limit * Math.tanh(u);
      pendulum.push({ offset: s, deg: Math.round(deg * 1000) / 1000 });
    }
  }

  // A tick each time the pip crosses a card's centre line.
  const crossings: number[] = [];
  for (let i = 1; i < pendulum.length; i++) {
    const a = pendulum[i - 1] as { offset: number; deg: number };
    const b = pendulum[i] as { offset: number; deg: number };
    for (const slot of slots) {
      const lo = Math.min(a.deg, b.deg);
      const hi = Math.max(a.deg, b.deg);
      if (slot.angleDeg > lo && slot.angleDeg <= hi && hi > lo) {
        const t = (slot.angleDeg - a.deg) / (b.deg - a.deg);
        crossings.push(sweepStartMs + (a.offset + (b.offset - a.offset) * t) * sweepMs);
      }
    }
  }
  crossings.sort((x, y) => x - y);
  const minCueGap = 1000 / MAX_TICKS_PER_SECOND;
  const openTimes = Array.from({ length: n }, (_, slot) => openStartMs + slot * openStaggerMs);
  const cues: LuckyCue[] = [
    ...thinTimes(openTimes, minCueGap).map((atMs) => ({ cue: "deal" as const, atMs, progress: 0 })),
    ...thinTimes(crossings, minCueGap).map((atMs) => ({
      cue: "tick" as const,
      atMs,
      progress: sweepMs > 0 ? (atMs - sweepStartMs) / sweepMs : 1,
    })),
    { cue: "land", atMs: settleStartMs, progress: 1 },
    { cue: "flip", atMs: revealStartMs + timing.revealMs * 0.3, progress: 1 },
  ];

  return {
    kind: "cards",
    design: "fan",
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
      { name: "open", startMs: openStartMs, durationMs: sweepStartMs - openStartMs },
      { name: "sweep", startMs: sweepStartMs, durationMs: sweepMs },
      { name: "settle", startMs: settleStartMs, durationMs: timing.settleMs },
      { name: "reveal", startMs: revealStartMs, durationMs: timing.revealMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    fan: {
      slots,
      winnerSlot,
      openStartMs,
      openStaggerMs,
      openMs,
      openEasing: LUCKY_EASING.standard,
      sweepStartMs,
      sweepMs,
      pendulum,
      settleStartMs,
      settleMs: timing.settleMs,
      revealStartMs,
      revealMs: timing.revealMs,
    },
  };
}
