import { describe, expect, it } from "vitest";
import {
  LUCKY_CARD_DESIGNS,
  LUCKY_DECK_MAX_CARDS,
  LUCKY_DESIGNS,
  LUCKY_STAGE_SIZE,
  LUCKY_WHEEL_DESIGNS,
  isLuckyCardDesign,
  luckySourceSize,
} from "./constants";
import { buildLuckyFixturePlay, composeLuckyFixturePlay } from "./fixtures";
import { LUCKY_CAROUSEL_GEOMETRY, carouselTranslateFor, fitCarouselLabel } from "./geometry/carousel";
import { fanSlots, fanSwingLimitDeg } from "./geometry/fan";
import { fitOrbitLabel, orbitChipSize, orbitChips } from "./geometry/orbit";
import { tileGridFor } from "./geometry/tiles";
import { MAX_TICKS_PER_SECOND, MAX_WHEEL_DEG_PER_SECOND, MIN_HOLD_MS } from "./photosafe";
import { DEFAULT_LUCKY_STYLE, sanitizeLuckyStyle } from "./sanitize";
import {
  type LuckyCardsFanPlan,
  type LuckyCardsTilesPlan,
  type LuckyTimelinePlan,
  type LuckyWheelCarouselPlan,
  type LuckyWheelOrbitPlan,
  carouselTranslateAt,
  orbitRotationAt,
  planTimeline,
} from "./timeline";

/**
 * The second wave of designs (wheel `carousel` + `orbit`, cards `fan` + `tiles`) and the hidden-by-default
 * percent chips. Each design is checked like the MVP four: lands on the winner by id, keeps its photosafe
 * caps after pace, never moves a phase for reduced effects, and closes with the shared hold / exit.
 */

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, weight: (i % 4) + 1 }));
const PACES = [0.45, 0.6, 1] as const;

function plan<T extends LuckyTimelinePlan>(input: Parameters<typeof planTimeline>[0]): T {
  const result = planTimeline(input);
  if (!result) throw new Error("no plan");
  return result as T;
}

function expectCuesCapped(cues: LuckyTimelinePlan["cues"]) {
  for (const cue of ["tick", "deal", "flip", "riffle"] as const) {
    const times = cues.filter((c) => c.cue === cue).map((c) => c.atMs);
    for (let i = 1; i < times.length; i++) {
      expect((times[i] as number) - (times[i - 1] as number)).toBeGreaterThanOrEqual(
        1000 / MAX_TICKS_PER_SECOND - 1e-6,
      );
    }
  }
}

describe("design ids", () => {
  it("ships four designs per kind, each with a fixture size list and a deck size for cards", () => {
    expect(LUCKY_WHEEL_DESIGNS).toEqual(["classic", "reel", "carousel", "orbit"]);
    expect(LUCKY_CARD_DESIGNS).toEqual(["spotlight", "topcard", "fan", "tiles"]);
    expect(LUCKY_DECK_MAX_CARDS).toMatchObject({ fan: 7, tiles: 12 });
    for (const design of LUCKY_DESIGNS.cards) expect(isLuckyCardDesign(design)).toBe(true);
    for (const design of LUCKY_DESIGNS.wheel) expect(isLuckyCardDesign(design)).toBe(false);
  });

  it("keeps a chosen design through sanitize and rejects it on the other kind", () => {
    expect(sanitizeLuckyStyle("wheel", { design: "carousel" }).design).toBe("carousel");
    expect(sanitizeLuckyStyle("wheel", { design: "orbit" }).design).toBe("orbit");
    expect(sanitizeLuckyStyle("cards", { design: "fan" }).design).toBe("fan");
    expect(sanitizeLuckyStyle("cards", { design: "tiles" }).design).toBe("tiles");
    expect(sanitizeLuckyStyle("cards", { design: "carousel" }).design).toBe("spotlight");
    expect(sanitizeLuckyStyle("wheel", { design: "tiles" }).design).toBe("classic");
  });

  it("recommends the real stage size for every design", () => {
    for (const design of [...LUCKY_DESIGNS.wheel, ...LUCKY_DESIGNS.cards]) {
      expect(luckySourceSize(design)).toEqual({ width: 800, height: 600 });
    }
  });
});

describe("percent chips keep today's rules (the new designs change nothing for stored widgets)", () => {
  it("keeps the defaults: wheel off, cards on", () => {
    expect(DEFAULT_LUCKY_STYLE.wheel.showOdds).toBe(false);
    expect(DEFAULT_LUCKY_STYLE.cards.showOdds).toBe(true);
    expect(sanitizeLuckyStyle("cards", {}).showOdds).toBe(true);
    expect(sanitizeLuckyStyle("wheel", {}).showOdds).toBe(false);
  });

  it("keeps every stored choice exactly as saved", () => {
    expect(sanitizeLuckyStyle("cards", { showOdds: true }).showOdds).toBe(true);
    expect(sanitizeLuckyStyle("cards", { showOdds: false }).showOdds).toBe(false);
    expect(sanitizeLuckyStyle("wheel", { showOdds: true }).showOdds).toBe(true);
    expect(sanitizeLuckyStyle("wheel", { showOdds: false }).showOdds).toBe(false);
    // Nothing new is stored on a style: a saved widget round-trips with the same keys.
    expect(Object.keys(sanitizeLuckyStyle("cards", { design: "topcard" })).sort()).toEqual(
      Object.keys(DEFAULT_LUCKY_STYLE.cards).sort(),
    );
  });

  it("keeps every existing design valid, and accepts the new ones only as additions", () => {
    for (const design of ["classic", "reel"]) expect(sanitizeLuckyStyle("wheel", { design }).design).toBe(design);
    for (const design of ["spotlight", "topcard"]) expect(sanitizeLuckyStyle("cards", { design }).design).toBe(design);
    for (const design of ["carousel", "orbit"]) expect(sanitizeLuckyStyle("wheel", { design }).design).toBe(design);
    for (const design of ["fan", "tiles"]) expect(sanitizeLuckyStyle("cards", { design }).design).toBe(design);
  });
});

describe("wheel carousel (vertical reel)", () => {
  it("scrolls down and lands the winner's row centred in the window, under 12 rows/s", () => {
    for (const pace of PACES) {
      for (const n of [1, 4, 12]) {
        const winnerId = `s${n - 1}`;
        const p = plan<LuckyWheelCarouselPlan>({
          kind: "wheel",
          design: "carousel",
          items: items(n),
          winnerId,
          seed: 7,
          pace,
        });
        const c = p.carousel;
        expect(c.rows[c.winnerIndex]).toBe(winnerId);
        expect(c.endY).toBeGreaterThan(c.startY);
        expect(c.peakRowsPerSecond).toBeLessThanOrEqual(LUCKY_CAROUSEL_GEOMETRY.maxRowsPerSecond + 1e-6);
        expect(carouselTranslateAt(p, p.landMs)).toBeCloseTo(carouselTranslateFor(c.winnerIndex, c.rows.length));
        // Monotonic: the column only ever moves down.
        let previous = carouselTranslateAt(p, 0);
        for (let ms = 0; ms <= p.landMs; ms += 20) {
          const y = carouselTranslateAt(p, ms);
          expect(y).toBeGreaterThanOrEqual(previous - 1e-9);
          previous = y;
        }
        // The column fills the stage top to bottom at the start and at landing.
        const g = LUCKY_CAROUSEL_GEOMETRY;
        expect(c.startIndex * g.pitch).toBeGreaterThanOrEqual(LUCKY_STAGE_SIZE - g.markerY);
        expect((c.rows.length - 1 - c.winnerIndex) * g.pitch).toBeGreaterThanOrEqual(g.markerY - g.pitch / 2);
        expectCuesCapped(p.cues);
      }
    }
  });

  it("fits row labels at 34 px or more, on one or two lines", () => {
    for (const label of ["Tornado", "Reverse Controls For Thirty Seconds", "ゾンビを召喚する"]) {
      for (const withOdds of [false, true]) {
        const fit = fitCarouselLabel(label, withOdds);
        expect(fit.fontPx).toBeGreaterThanOrEqual(34);
        expect(fit.lines).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("wheel orbit", () => {
  it("never overlaps two chips and keeps the ring on the stage", () => {
    for (let n = 1; n <= 12; n++) {
      const chips = orbitChips(n);
      const size = orbitChipSize(n);
      for (let i = 0; i < chips.length; i++) {
        const a = chips[i] as { x: number; y: number };
        expect(a.x - size / 2).toBeGreaterThanOrEqual(0);
        expect(a.x + size / 2).toBeLessThanOrEqual(LUCKY_STAGE_SIZE);
        expect(a.y - size / 2).toBeGreaterThanOrEqual(0);
        for (let j = i + 1; j < chips.length; j++) {
          const b = chips[j] as { x: number; y: number };
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(size + 10);
        }
      }
      expect(fitOrbitLabel("Spawn Zombies", n).fontPx).toBeGreaterThanOrEqual(32);
    }
  });

  it("stops square on the winner's chip within the speed caps", () => {
    for (const pace of PACES) {
      for (const n of [2, 4, 8, 12]) {
        for (let w = 0; w < n; w += 3) {
          for (const reducedEffects of [false, true]) {
            const p = plan<LuckyWheelOrbitPlan>({
              kind: "wheel",
              design: "orbit",
              items: items(n),
              winnerId: `s${w}`,
              seed: 11 + w,
              pace,
              reducedEffects,
            });
            const o = p.orbit;
            expect(((orbitRotationAt(p, p.landMs) % 360) + 360) % 360).toBeCloseTo((w * 360) / n);
            expect(o.peakDegPerSecond).toBeLessThanOrEqual(Math.min(MAX_WHEEL_DEG_PER_SECOND, 15 * (360 / n)) + 1e-6);
            expect(o.endDeg).toBeGreaterThan(o.startDeg);
            expectCuesCapped(p.cues);
          }
        }
      }
    }
  });
});

describe("cards fan", () => {
  it("keeps the hand on the stage and the pendulum inside the hand, ending on the winner", () => {
    for (const n of [1, 2, 3, 5, 7]) {
      for (const angle of fanSlots(n).map((slot) => slot.angleDeg)) expect(Math.abs(angle)).toBeLessThanOrEqual(24);
      for (let w = 0; w < n; w++) {
        for (const pace of PACES) {
          const p = plan<LuckyCardsFanPlan>({
            kind: "cards",
            design: "fan",
            items: items(n),
            winnerId: `s${w}`,
            seed: 5,
            pace,
          });
          const f = p.fan;
          expect(f.winnerSlot).toBe(w);
          if (n === 1) {
            expect(f.pendulum).toHaveLength(0);
            continue;
          }
          const limit = fanSwingLimitDeg(n);
          for (const sample of f.pendulum) expect(Math.abs(sample.deg)).toBeLessThanOrEqual(limit + 1e-6);
          expect(f.pendulum[f.pendulum.length - 1]?.deg).toBeCloseTo(f.slots[w]?.angleDeg ?? Number.NaN);
          expect(f.pendulum[0]?.offset).toBe(0);
          expect(f.pendulum[f.pendulum.length - 1]?.offset).toBe(1);
          expectCuesCapped(p.cues);
        }
      }
    }
  });

  it("deals at most 7 cards and fires after the face is shown", () => {
    const composed = composeLuckyFixturePlay({ design: "fan", count: 12 });
    expect(composed?.message.items).toHaveLength(7);
    const p = composed?.plan as LuckyCardsFanPlan;
    expect(p.fireMs).toBeGreaterThanOrEqual(p.revealEndMs);
  });
});

describe("cards tiles", () => {
  it("lays up to 12 tiles inside the stage and shuffles every tile home", () => {
    for (let n = 1; n <= 12; n++) {
      const grid = tileGridFor(n);
      expect(grid.rows).toBeLessThanOrEqual(3);
      for (const slot of grid.slots) {
        expect(slot.x - 100).toBeGreaterThanOrEqual(0);
        expect(slot.x + 100).toBeLessThanOrEqual(LUCKY_STAGE_SIZE);
        expect(slot.y - 100).toBeGreaterThanOrEqual(0);
      }
      const p = plan<LuckyCardsTilesPlan>({
        kind: "cards",
        design: "tiles",
        items: items(n),
        winnerId: `s${n - 1}`,
        seed: 3,
      });
      const last = p.tiles.passes[p.tiles.passes.length - 1];
      if (n > 1) expect(last).toEqual(Array.from({ length: n }, (_, i) => i));
      else expect(p.tiles.passes).toHaveLength(0);
      for (const pass of p.tiles.passes)
        expect([...pass].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
    }
    expect(composeLuckyFixturePlay({ design: "tiles", count: 12 })?.message.items).toHaveLength(12);
  });
});

describe("planner invariants for the new designs", () => {
  const designs = [
    ["wheel", "carousel"],
    ["wheel", "orbit"],
    ["cards", "fan"],
    ["cards", "tiles"],
  ] as const;

  it("keeps the hold, fires after the result and before the exit, for every pace", () => {
    for (const [kind, design] of designs) {
      for (const pace of [0.1, ...PACES, 3]) {
        const p = plan({ kind, design, items: items(6), winnerId: "s2", seed: 4, pace, holdMs: 1000 });
        expect(p.design).toBe(design);
        expect(p.phases.find((phase) => phase.name === "hold")?.durationMs).toBeGreaterThanOrEqual(MIN_HOLD_MS);
        expect(p.fireMs).toBeGreaterThan(p.landMs);
        expect(p.fireMs).toBeLessThan(p.exitStartMs);
        expect(p.durationMs).toBe(p.exitStartMs + 400);
        for (const phase of p.phases) expect(phase.startMs + phase.durationMs).toBeLessThanOrEqual(p.durationMs);
      }
    }
  });

  it("never moves a phase for reduced effects, so a reduced stage maps onto main's timeline 1:1", () => {
    for (const [kind, design] of designs) {
      const base = { kind, design, items: items(8), winnerId: "s5", seed: 21 };
      const full = plan(base);
      const reduced = plan({ ...base, reducedEffects: true });
      expect(reduced.phases).toEqual(full.phases);
      expect(reduced.landMs).toBe(full.landMs);
      expect(reduced.durationMs).toBe(full.durationMs);
    }
  });

  it("is deterministic per seed and returns null for a winner that is not in the items", () => {
    for (const [kind, design] of designs) {
      const input = { kind, design, items: items(6), winnerId: "s3", seed: 99 };
      expect(planTimeline(input)).toEqual(planTimeline(input));
      expect(planTimeline({ ...input, winnerId: "nope" })).toBeNull();
    }
  });
});
