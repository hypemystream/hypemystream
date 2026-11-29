import {
  LUCKY_EASING,
  LUCKY_TIMING,
  type LuckyCue,
  type LuckyPlanBase,
  type LuckyPlannerInput,
  finishPlan,
  paced,
  sortCues,
} from "./shared";

/**
 * Cards `topcard` ("Top Card", never "pack"): a face-down pile cuts 3 times (identical backs, no luminance
 * change), the top card slides off, a soft aura builds once and holds, then one `rotateY` flip shows the face
 * and the nameplate fades in. The simplest and fastest design; best for bursts and portrait streams. Only the
 * winner is shown, so the odds chip (on by default for cards) carries the honesty.
 *
 * Pace 1: enter 300 · cut 3 × 350 · slide 500 · aura 600 · flip 600 → landMs 3050 · nameplate 300 ·
 * fireMs 3450 · hold 1600 · exit 400 ≈ 5.4 s.
 */

export type LuckyCardsTopCardPlan = LuckyPlanBase & {
  kind: "cards";
  design: "topcard";
  topcard: {
    cutStartMs: number;
    cutPassMs: number;
    cutPasses: number;
    slideStartMs: number;
    slideMs: number;
    slideEasing: string;
    auraStartMs: number;
    auraMs: number;
    flipStartMs: number;
    flipMs: number;
    nameplateStartMs: number;
    nameplateMs: number;
  };
};

export function planCardsTopCard(input: LuckyPlannerInput): LuckyCardsTopCardPlan | null {
  if (!input.items.some((item) => item.id === input.winnerId)) return null;
  const timing = LUCKY_TIMING.topcard;
  const cutStartMs = LUCKY_TIMING.enterMs;
  const cutPassMs = paced(timing.cutPassMs, input.pace, timing.minCutPassMs);
  const slideStartMs = cutStartMs + cutPassMs * timing.cutPasses;
  const slideMs = paced(timing.slideMs, input.pace, timing.minSlideMs);
  const auraStartMs = slideStartMs + slideMs;
  const auraMs = paced(timing.auraMs, input.pace, timing.minAuraMs);
  const flipStartMs = auraStartMs + auraMs;
  const landMs = flipStartMs + timing.flipMs;
  const revealEndMs = landMs + LUCKY_TIMING.plateMs;
  const finish = finishPlan({ revealEndMs, fireFromMs: landMs, holdMs: input.holdMs, fireOn: input.fireOn });

  const cues: LuckyCue[] = [
    ...Array.from({ length: timing.cutPasses }, (_, i) => ({
      cue: "riffle" as const,
      atMs: cutStartMs + i * cutPassMs,
      progress: 0,
    })),
    { cue: "deal", atMs: slideStartMs, progress: 0 },
    { cue: "flip", atMs: flipStartMs, progress: 1 },
    { cue: "land", atMs: landMs, progress: 1 },
  ];

  return {
    kind: "cards",
    design: "topcard",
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
      { name: "slide", startMs: slideStartMs, durationMs: slideMs },
      { name: "aura", startMs: auraStartMs, durationMs: auraMs },
      { name: "flip", startMs: flipStartMs, durationMs: timing.flipMs },
      { name: "reveal", startMs: landMs, durationMs: LUCKY_TIMING.plateMs },
      ...finish.tail,
    ],
    cues: sortCues(cues),
    topcard: {
      cutStartMs,
      cutPassMs,
      cutPasses: timing.cutPasses,
      slideStartMs,
      slideMs,
      slideEasing: LUCKY_EASING.standard,
      auraStartMs,
      auraMs,
      flipStartMs,
      flipMs: timing.flipMs,
      nameplateStartMs: landMs,
      nameplateMs: LUCKY_TIMING.plateMs,
    },
  };
}
