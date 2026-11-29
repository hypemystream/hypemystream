import { describe, expect, it } from "vitest";
import { buildDeck } from "./deck";
import { buildLuckyFixturePlay } from "./fixtures";
import { LUCKY_REEL_GEOMETRY } from "./geometry/reel";
import { wheelAngleUnderPointer } from "./geometry/wheel";
import {
  MAX_REEL_TILES_PER_SECOND,
  MAX_TICKS_PER_SECOND,
  MAX_WHEEL_DEG_PER_SECOND,
  MAX_WHEEL_DEG_PER_SECOND_REDUCED,
  MIN_HOLD_MS,
  MIN_REVISIT_MS,
} from "./photosafe";
import {
  type LuckyCardsSpotlightPlan,
  type LuckyCardsTopCardPlan,
  type LuckyTimelinePlan,
  type LuckyWheelClassicPlan,
  type LuckyWheelReelPlan,
  luckyPace,
  mapPlanTime,
  planTimeline,
  planTimelineForPlay,
  reelTranslateAt,
  wheelRotationAt,
} from "./timeline";

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, weight: (i % 4) + 1 }));
const PACES = [0.45, 0.6, 1] as const;

function plan<T extends LuckyTimelinePlan>(input: Parameters<typeof planTimeline>[0]): T {
  const result = planTimeline(input);
  if (!result) throw new Error("no plan");
  return result as T;
}

/** Tick, deal and flip cues never exceed MAX_TICKS_PER_SECOND. */
function expectTicksCapped(cues: LuckyTimelinePlan["cues"]) {
  for (const cue of ["tick", "deal", "flip"] as const) {
    const times = cues.filter((c) => c.cue === cue).map((c) => c.atMs);
    for (let i = 1; i < times.length; i++) {
      expect((times[i] as number) - (times[i - 1] as number)).toBeGreaterThanOrEqual(
        1000 / MAX_TICKS_PER_SECOND - 1e-6,
      );
    }
  }
}

const SAMPLE_MS = 2;

/**
 * Samples a forward-moving position every SAMPLE_MS from 0 to `endMs` (from `origin`, else the position at 0)
 * and reports the smallest step (negative = it moved backwards) with where it happened, and the peak speed per
 * second. Plain JS on purpose: the callers assert once per plan, not once per sample (hundreds of thousands of
 * expect() calls per test took the suite past vitest's 5 s timeout on CI).
 */
function sampleForwardMotion(
  endMs: number,
  positionAt: (ms: number) => number,
  origin?: number,
): { worstStep: number; worstStepAtMs: number; peakPerSecond: number } {
  let previous = origin ?? positionAt(0);
  let worstStep = Number.POSITIVE_INFINITY;
  let worstStepAtMs = -1;
  let peakStep = 0;
  for (let ms = origin === undefined ? SAMPLE_MS : 0; ms <= endMs; ms += SAMPLE_MS) {
    const position = positionAt(ms);
    const step = position - previous;
    if (step < worstStep) {
      worstStep = step;
      worstStepAtMs = ms;
    }
    if (step > peakStep) peakStep = step;
    previous = position;
  }
  return { worstStep, worstStepAtMs, peakPerSecond: (peakStep / SAMPLE_MS) * 1000 };
}

describe("sampleForwardMotion", () => {
  it("reports the worst backwards step with its time and the peak speed, so one assertion per plan is enough", () => {
    // 1 unit/ms (1000/s), except it drops back from 8 to 6 at 10 ms and then jumps 6 units in 2 ms.
    const motion = sampleForwardMotion(20, (ms) => (ms === 10 ? ms - 4 : ms));
    expect(motion).toEqual({ worstStep: -2, worstStepAtMs: 10, peakPerSecond: 3000 });
    expect(sampleForwardMotion(20, (ms) => ms * 2, 0)).toEqual({ worstStep: 0, worstStepAtMs: 0, peakPerSecond: 2000 });
  });
});

describe("wheel classic", () => {
  it("matches the §S3 timings at pace 1", () => {
    const p = plan<LuckyWheelClassicPlan>({
      kind: "wheel",
      design: "classic",
      items: items(8),
      winnerId: "s3",
      seed: 9,
    });
    expect(p.landMs).toBe(5500);
    expect(p.fireMs).toBe(5900);
    expect(p.revealEndMs).toBe(6000);
    expect(p.durationMs).toBe(8600);
  });

  it("rotates monotonically, lands in the winner's inner 70% and caps peak speed", () => {
    for (const pace of PACES) {
      for (const reducedEffects of [false, true]) {
        for (let seed = 0; seed < 40; seed++) {
          const n = 2 + (seed % 11);
          const winnerId = `s${seed % n}`;
          const p = plan<LuckyWheelClassicPlan>({
            kind: "wheel",
            design: "classic",
            items: items(n),
            winnerId,
            seed,
            pace,
            reducedEffects,
          });
          const cap = reducedEffects ? MAX_WHEEL_DEG_PER_SECOND_REDUCED : MAX_WHEEL_DEG_PER_SECOND;
          expect(p.wheel.peakDegPerSecond).toBeLessThanOrEqual(cap + 1e-6);
          expect(p.wheel.laps).toBeGreaterThanOrEqual(reducedEffects ? 0 : 1);
          expect(p.wheel.rotationDeg).toBeGreaterThanOrEqual(reducedEffects ? 80 : 360);
          // Sampled every 2 ms in plain JS with one assertion per plan: an expect() per sample (about 470k of
          // them) took this test past vitest's 5 s timeout on a shared 2-vCPU CI runner.
          const motion = sampleForwardMotion(p.landMs + 50, (ms) => wheelRotationAt(p, ms), 0);
          expect(motion.worstStep, `rotation went backwards at ${motion.worstStepAtMs} ms`).toBeGreaterThanOrEqual(
            -1e-9,
          );
          expect(motion.peakPerSecond).toBeLessThanOrEqual(cap * 1.01);
          expect(wheelRotationAt(p, p.durationMs)).toBeCloseTo(p.wheel.rotationDeg, 6);
          const slice = p.wheel.slices[p.wheel.winnerIndex];
          if (!slice) throw new Error("no slice");
          expect(slice.id).toBe(winnerId);
          const landed = wheelAngleUnderPointer(p.wheel.rotationDeg);
          expect(landed).toBeGreaterThanOrEqual(slice.startDeg + slice.sweepDeg * 0.15 - 1e-6);
          expect(landed).toBeLessThanOrEqual(slice.startDeg + slice.sweepDeg * 0.85 + 1e-6);
          expect(p.wheel.blur.length === 0).toBe(reducedEffects);
          expectTicksCapped(p.cues);
        }
      }
    }
  });

  it("never moves a phase for reduced effects, so a reduced stage maps onto main's timeline 1:1", () => {
    for (const pace of PACES) {
      for (let seed = 0; seed < 60; seed++) {
        const n = 2 + (seed % 11);
        const input = {
          kind: "wheel" as const,
          design: "classic",
          items: items(n),
          winnerId: `s${seed % n}`,
          seed,
          pace,
        };
        const full = plan<LuckyWheelClassicPlan>(input);
        const reduced = plan<LuckyWheelClassicPlan>({ ...input, reducedEffects: true });
        expect(reduced.phases).toEqual(full.phases);
        expect([reduced.landMs, reduced.fireMs, reduced.durationMs]).toEqual([
          full.landMs,
          full.fireMs,
          full.durationMs,
        ]);
        expect(reduced.wheel.targetAngleDeg).toBe(full.wheel.targetAngleDeg);
        expect(reduced.wheel.peakDegPerSecond).toBeLessThanOrEqual(MAX_WHEEL_DEG_PER_SECOND_REDUCED + 1e-6);
      }
    }
  });

  it("is deterministic per seed", () => {
    const input = { kind: "wheel" as const, design: "classic", items: items(6), winnerId: "s2", seed: 77 };
    expect(planTimeline(input)).toEqual(planTimeline(input));
    expect(planTimeline({ ...input, seed: 78 })).not.toEqual(planTimeline(input));
  });

  it("fires after landing, or at 0 with fireOn start", () => {
    const base = { kind: "wheel" as const, design: "classic", items: items(5), winnerId: "s1", seed: 3 };
    const land = plan(base);
    expect(land.fireMs).toBeGreaterThan(land.landMs);
    expect(plan({ ...base, fireOn: "start" }).fireMs).toBe(0);
  });
});

describe("wheel reel", () => {
  it("matches the §S3 timings at pace 1 with about 32 tiles", () => {
    const p = plan<LuckyWheelReelPlan>({ kind: "wheel", design: "reel", items: items(8), winnerId: "s3", seed: 9 });
    expect(p.landMs).toBe(5500);
    expect(p.fireMs).toBe(5900);
    expect(p.durationMs).toBe(8600);
    expect(p.reel.tiles.length).toBeGreaterThanOrEqual(28);
    expect(p.reel.tiles.length).toBeLessThanOrEqual(34);
  });

  it("caps the peak at 15 tiles/s and lands in the winner tile's inner 60%", () => {
    const g = LUCKY_REEL_GEOMETRY;
    for (const pace of PACES) {
      for (let seed = 0; seed < 40; seed++) {
        const n = 2 + (seed % 11);
        const winnerId = `s${seed % n}`;
        const p = plan<LuckyWheelReelPlan>({ kind: "wheel", design: "reel", items: items(n), winnerId, seed, pace });
        expect(p.reel.tiles[p.reel.winnerIndex]).toBe(winnerId);
        expect(p.reel.peakTilesPerSecond).toBeLessThanOrEqual(MAX_REEL_TILES_PER_SECOND + 1e-6);
        // The strip moves left (translateX falls), so its forward motion is −translateX.
        const motion = sampleForwardMotion(p.landMs, (ms) => -reelTranslateAt(p, ms));
        expect(motion.worstStep, `strip moved backwards at ${motion.worstStepAtMs} ms`).toBeGreaterThanOrEqual(-1e-9);
        expect(motion.peakPerSecond / g.pitch).toBeLessThanOrEqual(MAX_REEL_TILES_PER_SECOND * 1.01);
        const underMarker = g.markerX - reelTranslateAt(p, p.landMs);
        const winnerCentre = p.reel.winnerIndex * g.pitch + g.pitch / 2;
        expect(Math.abs(underMarker - winnerCentre)).toBeLessThanOrEqual((g.tileWidth * g.landingInner) / 2 + 1e-6);
        expect(p.reel.winnerIndex - p.reel.startIndex).toBeGreaterThanOrEqual(g.minSteps);
        expectTicksCapped(p.cues);
      }
    }
  });
});

describe("cards spotlight", () => {
  it("matches the §S3 timings at pace 1 with 6 cards", () => {
    const p = plan<LuckyCardsSpotlightPlan>({
      kind: "cards",
      design: "spotlight",
      items: items(6),
      winnerId: "s4",
      seed: 5,
    });
    expect(p.landMs).toBe(6300);
    expect(p.revealEndMs).toBe(6900);
    expect(p.fireMs).toBe(7300);
    expect(p.durationMs).toBe(8900);
    expect(p.spotlight.selectMs).toBe(3600);
  });

  it("hops ≥ max(150, 600/N), fixed select time, closed loop, no revisit within 600 ms, ends on the winner", () => {
    for (const pace of PACES) {
      for (let n = 3; n <= 9; n++) {
        for (let seed = 0; seed < 25; seed++) {
          const winnerId = `s${(seed * 7) % n}`;
          const p = plan<LuckyCardsSpotlightPlan>({
            kind: "cards",
            design: "spotlight",
            items: items(n),
            winnerId,
            seed,
            pace,
          });
          const s = p.spotlight;
          const hopMin = Math.max(150, 600 / n);
          expect(s.hops.length).toBeGreaterThan(0);
          for (const hop of s.hops) expect(hop.durationMs).toBeGreaterThanOrEqual(hopMin - 1e-6);
          const sum = s.hops.reduce((total, hop) => total + hop.durationMs, 0);
          expect(sum).toBeCloseTo(s.selectMs, 6);
          if (pace === 1) expect(s.selectMs).toBe(3600);
          expect(s.selectMs).toBeGreaterThanOrEqual(Math.round(3600 * pace));
          // Each hop moves to the next slot along the loop.
          let position = s.loop.indexOf(s.startSlot);
          for (const hop of s.hops) {
            position = (position + 1) % n;
            expect(hop.slot).toBe(s.loop[position]);
          }
          expect(s.hops[s.hops.length - 1]?.slot).toBe(s.winnerSlot);
          expect(s.winnerSlot).toBe(Number(winnerId.slice(1)));
          // No slot is lit again within MIN_REVISIT_MS (the start slot counts as lit at selectStart).
          const lastSeen = new Map<number, number>([[s.startSlot, s.selectStartMs]]);
          for (const hop of s.hops) {
            const seen = lastSeen.get(hop.slot);
            if (seen !== undefined) expect(hop.atMs - seen).toBeGreaterThanOrEqual(MIN_REVISIT_MS - 1e-6);
            lastSeen.set(hop.slot, hop.atMs);
          }
          expect(s.selectorKeyframes[0]?.offset).toBe(0);
          expect(s.selectorKeyframes[s.selectorKeyframes.length - 1]?.offset).toBeCloseTo(1, 9);
          expect(s.laps).toBeGreaterThanOrEqual(1);
          expect(s.laps).toBeLessThanOrEqual(4);
          expectTicksCapped(p.cues);
        }
      }
    }
  });

  it("does not hop with 2 cards or fewer", () => {
    for (const n of [1, 2]) {
      const p = plan<LuckyCardsSpotlightPlan>({
        kind: "cards",
        design: "spotlight",
        items: items(n),
        winnerId: "s0",
        seed: 1,
      });
      expect(p.spotlight.hops).toEqual([]);
      expect(p.spotlight.selectMs).toBe(0);
      expect(p.spotlight.startSlot).toBe(p.spotlight.winnerSlot);
    }
  });

  it("plans a real deck from buildDeck", () => {
    const profile = items(12);
    const deck = buildDeck({ eligible: profile, winnerId: "s10", maxCards: 9, seed: 8 });
    if (!deck) throw new Error("no deck");
    const p = plan<LuckyCardsSpotlightPlan>({
      kind: "cards",
      design: "spotlight",
      items: deck.items,
      winnerId: "s10",
      seed: 8,
    });
    expect(p.spotlight.grid.count).toBe(9);
    expect(p.spotlight.winnerSlot).toBe(deck.winnerSlot);
  });
});

describe("cards top card", () => {
  it("matches the §S3 timings and its phases sum to durationMs", () => {
    for (const pace of PACES) {
      const p = plan<LuckyCardsTopCardPlan>({
        kind: "cards",
        design: "topcard",
        items: items(1),
        winnerId: "s0",
        seed: 1,
        pace,
      });
      const total = p.phases.reduce((sum, phase) => sum + phase.durationMs, 0);
      expect(total).toBe(p.durationMs);
      for (let i = 1; i < p.phases.length; i++) {
        const prev = p.phases[i - 1];
        expect(p.phases[i]?.startMs).toBe((prev?.startMs ?? 0) + (prev?.durationMs ?? 0));
      }
      if (pace === 1) {
        expect(p.landMs).toBe(3050);
        expect(p.fireMs).toBe(3450);
        expect(p.durationMs).toBe(5350);
      }
    }
  });
});

describe("planner invariants", () => {
  it("keeps the hold ≥ 1200 ms and the result before the fire for every design and pace", () => {
    for (const design of ["classic", "reel", "spotlight", "topcard"] as const) {
      const kind = design === "classic" || design === "reel" ? "wheel" : "cards";
      for (const pace of [0.1, ...PACES, 3]) {
        const p = plan({ kind, design, items: items(6), winnerId: "s2", seed: 4, pace, holdMs: 1000 });
        const hold = p.phases.find((phase) => phase.name === "hold");
        expect(hold?.durationMs).toBeGreaterThanOrEqual(MIN_HOLD_MS);
        expect(p.pace).toBeGreaterThanOrEqual(0.45);
        expect(p.pace).toBeLessThanOrEqual(1);
        expect(p.fireMs).toBeGreaterThan(p.landMs);
        expect(p.fireMs).toBeLessThan(p.exitStartMs);
        expect(p.durationMs).toBe(p.exitStartMs + 400);
      }
    }
  });

  it("returns null when the winner is not in the items", () => {
    expect(planTimeline({ kind: "wheel", design: "classic", items: items(3), winnerId: "x", seed: 1 })).toBeNull();
    expect(planTimeline({ kind: "cards", design: "topcard", items: items(3), winnerId: "x", seed: 1 })).toBeNull();
  });

  it("plans an unknown design as the kind default, and planTimelineForPlay refuses it", () => {
    const p = planTimeline({ kind: "cards", design: "shell", items: items(4), winnerId: "s1", seed: 1 });
    expect(p?.design).toBe("spotlight");
    const play = buildLuckyFixturePlay({ design: "classic", count: 4 });
    if (!play) throw new Error("no fixture");
    expect(planTimelineForPlay(play)?.durationMs).toBe(play.timeline.durationMs);
    expect(planTimelineForPlay({ ...play, design: "pointer-ring" })).toBeNull();
    expect(planTimelineForPlay({ ...play, design: "spotlight" })).toBeNull();
    expect(planTimelineForPlay({ ...play, kind: "dice" as never })).toBeNull();
  });
});

describe("luckyPace", () => {
  it("speeds deep queues up only in fast mode", () => {
    expect(luckyPace(0, true)).toBe(1);
    expect(luckyPace(2, true)).toBe(1);
    expect(luckyPace(3, true)).toBe(0.6);
    expect(luckyPace(6, true)).toBe(0.45);
    expect(luckyPace(8, false)).toBe(1);
  });
});

describe("mapPlanTime", () => {
  it("is the identity when aligned and pins land and end otherwise", () => {
    const local = { landMs: 5500, durationMs: 8600 };
    expect(mapPlanTime(local, local, 1234)).toBe(1234);
    const remote = { landMs: 6000, durationMs: 9000 };
    expect(mapPlanTime(local, remote, 5500)).toBe(6000);
    expect(mapPlanTime(local, remote, 8600)).toBe(9000);
    expect(mapPlanTime(local, remote, 2750)).toBe(3000);
    expect(mapPlanTime(local, remote, 99_999)).toBe(9000);
    expect(mapPlanTime(local, remote, -5)).toBe(0);
  });
});
