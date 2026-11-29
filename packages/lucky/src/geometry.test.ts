import { describe, expect, it } from "vitest";
import { LUCKY_MIN_TEXT_PX, LUCKY_PLATE_LABEL_MIN_PX } from "./constants";
import { LUCKY_CARD_GEOMETRY, fitCardLabel, gridFor, loopPath, luckyFaceLabelBox } from "./geometry/grid";
import { LUCKY_REEL_GEOMETRY, fitReelLabel, luckyReelLabelBox, reelStrip } from "./geometry/reel";
import {
  LUCKY_CHAR_WIDTH_EM,
  LUCKY_WIDE_CHAR_UNITS,
  type LuckyLabelBox,
  type LuckyLabelFit,
  fitLuckyLabel,
  luckyLabelCapacity,
  luckyTextUnits,
  truncateLuckyText,
  wrapLuckyLabel,
} from "./geometry/text";
import {
  LUCKY_PLATE_BOX,
  fitPlateLabel,
  fitWheelLabel,
  wheelAngleUnderPointer,
  wheelLandingAngle,
  wheelRotationOffset,
  wheelSliceAt,
  wheelSlicePath,
  wheelSlices,
} from "./geometry/wheel";
import { mulberry32 } from "./prng";

const LABELS = [
  "Tornado",
  "Big Head Mode",
  "Reverse Controls For Thirty Seconds",
  "Supercalifragilisticexpialidocious",
  "A",
  "Spawn 10 zombies right behind the streamer now",
];

describe("wheel slices", () => {
  it("are proportional to weight and sum to exactly 360", () => {
    const slices = wheelSlices([
      { id: "a", weight: 1 },
      { id: "b", weight: 3 },
      { id: "c", weight: 6 },
    ]);
    expect(slices.map((s) => s.sweepDeg)).toEqual([36, 108, 216]);
    expect(slices[slices.length - 1]?.endDeg).toBe(360);
    expect(slices.reduce((sum, s) => sum + s.sweepDeg, 0)).toBeCloseTo(360, 9);
    for (let n = 1; n <= 12; n++) {
      const rng = mulberry32(n);
      const many = wheelSlices(
        Array.from({ length: n }, (_, i) => ({ id: `${i}`, weight: 1 + Math.floor(rng() * 100) })),
      );
      expect(many[many.length - 1]?.endDeg).toBe(360);
      for (let i = 1; i < many.length; i++) expect(many[i]?.startDeg).toBe(many[i - 1]?.endDeg);
    }
  });

  it("falls back to equal slices when every weight is 0, and handles empty", () => {
    expect(wheelSlices([])).toEqual([]);
    const equal = wheelSlices([
      { id: "a", weight: 0 },
      { id: "b", weight: 0 },
    ]);
    expect(equal.map((s) => s.sweepDeg)).toEqual([180, 180]);
  });

  it("finds slices by angle and maps landing angles under the pointer", () => {
    const slices = wheelSlices([
      { id: "a", weight: 1 },
      { id: "b", weight: 1 },
    ]);
    expect(wheelSliceAt(slices, 10)?.id).toBe("a");
    expect(wheelSliceAt(slices, 190)?.id).toBe("b");
    expect(wheelSliceAt(slices, -10)?.id).toBe("b");
    const b = slices[1];
    if (!b) throw new Error("no slice");
    expect(wheelLandingAngle(b, 0)).toBeCloseTo(180 + 180 * 0.15, 9);
    expect(wheelLandingAngle(b, 1)).toBeCloseTo(180 + 180 * 0.85, 9);
    const target = wheelLandingAngle(b, 0.5);
    expect(wheelAngleUnderPointer(wheelRotationOffset(target) + 3 * 360)).toBeCloseTo(target, 9);
  });

  it("draws wedges and a full circle for a lone slice", () => {
    const [half] = wheelSlices([
      { id: "a", weight: 1 },
      { id: "b", weight: 1 },
    ]);
    if (!half) throw new Error("no slice");
    expect(wheelSlicePath(half)).toBe("M 540 440 L 540 40 A 400 400 0 0 1 540 840 Z");
    const [whole] = wheelSlices([{ id: "a", weight: 5 }]);
    if (!whole) throw new Error("no slice");
    expect(wheelSlicePath(whole)).toContain("A 400 400 0 1 1");
  });
});

describe("label fit", () => {
  it("hides wheel labels under 12° and never goes below 32 px", () => {
    expect(fitWheelLabel("Tornado", 11.9).hidden).toBe(true);
    for (const label of LABELS) {
      for (let sweep = 12; sweep <= 360; sweep += 7) {
        const fit = fitWheelLabel(label, sweep);
        if (fit.hidden) continue;
        expect(fit.fontPx).toBeGreaterThanOrEqual(LUCKY_MIN_TEXT_PX);
        expect(fit.fontPx).toBeLessThanOrEqual(40);
        expect(fit.radiusStart).toBeLessThan(fit.radiusEnd);
        if (fit.truncated) expect(fit.text.endsWith("…")).toBe(true);
      }
    }
    const wide = fitWheelLabel("Tornado", 90);
    expect(wide).toMatchObject({ text: "Tornado", fontPx: 40, truncated: false, hidden: false });
    const long = fitWheelLabel("Reverse Controls For Thirty Seconds", 60);
    expect(long.fontPx).toBe(32);
    expect(long.truncated).toBe(true);
    expect(Array.from(long.text).length).toBeGreaterThanOrEqual(10);
  });

  it("keeps card, reel and plate labels at or above their minimums", () => {
    for (const label of LABELS) {
      const spotlight = fitCardLabel(label, "spotlight");
      expect(spotlight.fontPx).toBeGreaterThanOrEqual(LUCKY_CARD_GEOMETRY.spotlight.labelMinPx);
      expect(spotlight.lines).toBeLessThanOrEqual(3);
      expect(fitCardLabel(label, "topcard").fontPx).toBeGreaterThanOrEqual(40);
      expect(fitReelLabel(label).fontPx).toBeGreaterThanOrEqual(LUCKY_MIN_TEXT_PX);
      const plate = fitPlateLabel(label);
      expect(plate.fontPx).toBeGreaterThanOrEqual(LUCKY_PLATE_LABEL_MIN_PX);
      expect(plate.lines).toBeLessThanOrEqual(2);
    }
    expect(fitCardLabel("Tornado", "spotlight")).toMatchObject({ fontPx: 40, lines: 1, truncated: false });
  });

  it("never fits below 32 px even when asked to", () => {
    const fit = fitLuckyLabel("A very long label that cannot possibly fit", {
      widthPx: 120,
      maxLines: 1,
      maxPx: 20,
      minPx: 10,
    });
    expect(fit.fontPx).toBeGreaterThanOrEqual(LUCKY_MIN_TEXT_PX);
    expect(fit.text.endsWith("…")).toBe(true);
    expect(fitLuckyLabel("Hello", { widthPx: 40, maxLines: 1, maxPx: 40 }).hidden).toBe(true);
  });

  it("wraps words greedily and breaks long words", () => {
    expect(wrapLuckyLabel("Big Head Mode", 8)).toEqual(["Big Head", "Mode"]);
    expect(wrapLuckyLabel("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  it("ellipsizes the label's own text: a long word broken across lines never gains a space", () => {
    const fit = fitCardLabel("Supercalifragilisticexpialidociousness everywhere at once", "spotlight");
    expect(fit.truncated).toBe(true);
    // 3 lines of 9 units at 32 px (180.32 / 18.56), the last one giving a unit to the ellipsis.
    expect(fit).toMatchObject({ text: "Supercalifragilisticexpial…", fontPx: 32, lines: 3 });
    for (const label of LABELS) {
      for (const design of ["spotlight", "topcard"] as const) {
        const card = fitCardLabel(`${label} ${label} ${label}`, design);
        if (!card.truncated || card.hidden) continue;
        // Everything before the ellipsis is a prefix of the (whitespace-collapsed) label.
        expect(`${label} ${label} ${label}`.startsWith(card.text.slice(0, -1))).toBe(true);
      }
    }
  });

  it("counts full-width glyphs at about 1 em, so localized Japanese labels fit their box", () => {
    expect(luckyTextUnits("Tornado")).toBe(7);
    expect(luckyTextUnits("竜巻")).toBeCloseTo(2 * LUCKY_WIDE_CHAR_UNITS);
    expect(luckyTextUnits("ｶﾀｶﾅ")).toBe(4); // half-width katakana stays narrow
    // 6 narrow units hold 3 wide glyphs (3 × 1.72 = 5.2), never 6.
    expect(wrapLuckyLabel("ゾンビを召喚する", 6)).toEqual(["ゾンビ", "を召喚", "する"]);
    expect(truncateLuckyText("ゾンビを召喚する", 6, true)).toBe("ゾン…"); // 5 units left beside the "…"
    expect(truncateLuckyText("Tornado", 7, true)).toBe("Tornado");

    const fitsBox = (text: string, fontPx: number, box: LuckyLabelBox) => {
      const widthPx = box.widthPx - (box.insetEm ?? 0) * fontPx;
      const wrapped = wrapLuckyLabel(text, Math.floor(widthPx / (fontPx * LUCKY_CHAR_WIDTH_EM)));
      expect(wrapped.length).toBeLessThanOrEqual(box.maxLines);
      for (const line of wrapped)
        expect(luckyTextUnits(line) * fontPx * LUCKY_CHAR_WIDTH_EM).toBeLessThanOrEqual(widthPx);
    };
    for (const label of [
      "ゾンビを召喚する",
      "重力を反転させて三十秒間そのまま",
      "巨大化モード",
      "夜が来る 竜巻 スピードアップ",
    ]) {
      for (const design of ["spotlight", "topcard"] as const) {
        const fit = fitCardLabel(label, design);
        const card = LUCKY_CARD_GEOMETRY[design];
        expect(fit.fontPx).toBeGreaterThanOrEqual(card.labelMinPx);
        if (!fit.hidden) fitsBox(fit.text, fit.fontPx, luckyFaceLabelBox(card));
      }
      const plate = fitPlateLabel(label);
      expect(plate.fontPx).toBeGreaterThanOrEqual(LUCKY_PLATE_LABEL_MIN_PX);
      const wheel = fitWheelLabel(label, 60);
      if (!wheel.hidden) {
        expect(wheel.fontPx).toBeGreaterThanOrEqual(LUCKY_MIN_TEXT_PX);
        expect(luckyTextUnits(wheel.text) * wheel.fontPx * LUCKY_CHAR_WIDTH_EM).toBeLessThanOrEqual(
          wheel.radiusEnd - wheel.radiusStart + 0.001,
        );
      }
    }
  });

  it("keeps words whole: steps down to a size that holds a word instead of splitting it mid-word", () => {
    // 9 units fit a line at 36 px (196 / 20.88) but only 8 at 40 px: "Explosio / n" at 40 px is not a fit.
    expect(fitLuckyLabel("Explosion", { widthPx: 196, maxLines: 3, maxPx: 40, minPx: 32 })).toMatchObject({
      text: "Explosion",
      fontPx: 36,
      lines: 1,
      truncated: false,
    });
    // Common command names on every face keep each word on one line below the largest size.
    expect(fitCardLabel("Explosion", "spotlight")).toMatchObject({ fontPx: 34, lines: 1, truncated: false });
    expect(fitCardLabel("Explosion", "topcard")).toMatchObject({ fontPx: 44, lines: 1, truncated: false });
    expect(fitCardLabel("Earthquake", "topcard")).toMatchObject({ fontPx: 40, lines: 1, truncated: false });
    expect(fitReelLabel("Teleport Player")).toMatchObject({ fontPx: 34, lines: 2, truncated: false });

    const faces: [string, LuckyLabelBox, (label: string) => LuckyLabelFit][] = [
      ["spotlight", luckyFaceLabelBox(LUCKY_CARD_GEOMETRY.spotlight), (label) => fitCardLabel(label, "spotlight")],
      ["topcard", luckyFaceLabelBox(LUCKY_CARD_GEOMETRY.topcard), (label) => fitCardLabel(label, "topcard")],
      ["reel", luckyReelLabelBox(), fitReelLabel],
      ["plate", { widthPx: 816, insetEm: 0.24, maxLines: 2, maxPx: 72, minPx: 56 }, fitPlateLabel],
    ];
    const labels = [
      ...LABELS,
      "Explosion",
      "Earthquake",
      "Invisibility",
      "Thunderstorm",
      "Fireworks",
      "Teleport Player",
      "Lightning Strike",
      "Unsichtbarkeit",
      "Spawn Exploding Chickens",
    ];
    for (const [name, box, fit] of faces) {
      for (const label of labels) {
        const result = fit(label);
        // Only at the smallest size may a word that fits no line break (and then it may be ellipsized).
        if (result.hidden || result.fontPx <= (box.minPx ?? 0)) continue;
        const { charsPerLine } = luckyLabelCapacity(box, result.fontPx);
        const words = new Set(label.split(" "));
        for (const line of wrapLuckyLabel(result.text, charsPerLine)) {
          for (const word of line.split(" ")) expect(words.has(word), `${name} "${label}": "${line}"`).toBe(true);
        }
      }
    }
  });

  it("lets a word break only when no size holds it, and a spaceless full-width run at any size", () => {
    // 14 units never fit a 9-unit Spotlight line at 32 px: the word breaks at the minimum, never ellipsized.
    expect(fitCardLabel("Unsichtbarkeit", "spotlight")).toMatchObject({
      text: "Unsichtbarkeit",
      fontPx: 32,
      lines: 2,
      truncated: false,
    });
    // Japanese has no spaces between words, so a wrapped run keeps the largest size.
    expect(fitCardLabel("ゾンビを召喚する", "topcard")).toMatchObject({ fontPx: 56, lines: 2, truncated: false });
  });

  it("measures the boxes the stage renders: face and plate widths inside their border, padding and 0.12em", () => {
    expect(luckyFaceLabelBox(LUCKY_CARD_GEOMETRY.spotlight)).toMatchObject({ widthPx: 188, insetEm: 0.24 });
    expect(luckyFaceLabelBox(LUCKY_CARD_GEOMETRY.topcard)).toMatchObject({ widthPx: 246, insetEm: 0.24 });
    expect(luckyReelLabelBox()).toMatchObject({ widthPx: 170, insetEm: 0.24, heightPx: 260 * 0.55 });
    expect(LUCKY_PLATE_BOX.maxWidth - 2 * (LUCKY_PLATE_BOX.padX + LUCKY_PLATE_BOX.border)).toBe(816);
    // 8 units fit the Spotlight face at 40 px (178.4 / 23.2 = 7.7 → 7 does not; 34 px holds 9).
    expect(luckyLabelCapacity(luckyFaceLabelBox(LUCKY_CARD_GEOMETRY.spotlight), 40).charsPerLine).toBe(7);
    expect(luckyLabelCapacity(luckyFaceLabelBox(LUCKY_CARD_GEOMETRY.spotlight), 34).charsPerLine).toBe(9);
  });

  it("tries minPx itself when the size range is not a multiple of the step", () => {
    // 13 chars fit on one line at 32 px (245 / 18.56) but not at 33 px; 41 → 33 never visits 32.
    const fit = fitLuckyLabel("Tornado Storm", { widthPx: 245, maxLines: 1, maxPx: 41, minPx: 32 });
    expect(fit).toMatchObject({ text: "Tornado Storm", fontPx: 32, truncated: false });
  });
});

describe("gridFor and loopPath", () => {
  it("uses 2 columns up to 4 cards, else 3, at most 3 rows and 9 cards", () => {
    expect(gridFor(1)).toMatchObject({ cols: 1, rows: 1 });
    expect(gridFor(2)).toMatchObject({ cols: 2, rows: 1 });
    expect(gridFor(4)).toMatchObject({ cols: 2, rows: 2 });
    expect(gridFor(5)).toMatchObject({ cols: 3, rows: 2 });
    expect(gridFor(9)).toMatchObject({ cols: 3, rows: 3, count: 9 });
    expect(gridFor(24)).toMatchObject({ cols: 3, rows: 3, count: 9 });
    expect(gridFor(0).slots).toEqual([]);
    for (let n = 1; n <= 9; n++) {
      const grid = gridFor(n);
      expect(grid.cols).toBeLessThanOrEqual(3);
      expect(grid.rows).toBeLessThanOrEqual(3);
      expect(grid.width).toBeLessThanOrEqual(732);
      expect(grid.height).toBeLessThanOrEqual(1000);
      for (const slot of grid.slots) {
        expect(slot.x - LUCKY_CARD_GEOMETRY.spotlight.width / 2).toBeGreaterThanOrEqual(0);
        expect(slot.x + LUCKY_CARD_GEOMETRY.spotlight.width / 2).toBeLessThanOrEqual(1080);
        expect(slot.y - LUCKY_CARD_GEOMETRY.spotlight.height / 2).toBeGreaterThanOrEqual(0);
        expect(slot.y + LUCKY_CARD_GEOMETRY.spotlight.height / 2).toBeLessThanOrEqual(1080);
      }
    }
  });

  it("is a closed loop covering every slot exactly once, gliding to a near card each step (closing glide too)", () => {
    const g = LUCKY_CARD_GEOMETRY.spotlight;
    // At most one row and one column away (a centred short last row can start a column over).
    const maxStep = Math.hypot(g.width + g.gapX, g.height + g.gapY);
    for (let n = 1; n <= 9; n++) {
      const grid = gridFor(n);
      const loop = loopPath(grid);
      expect([...loop].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      // i = loop.length is the return glide from the last slot back to the first.
      for (let i = 1; i <= loop.length && loop.length > 1; i++) {
        const a = grid.slots[loop[i - 1] as number];
        const b = grid.slots[loop[i % loop.length] as number];
        if (!a || !b) throw new Error("missing slot");
        expect(Math.abs(a.row - b.row), `n=${n} ${a.slot}→${b.slot}`).toBeLessThanOrEqual(1);
        expect(Math.hypot(a.x - b.x, a.y - b.y), `n=${n} ${a.slot}→${b.slot}`).toBeLessThanOrEqual(maxStep + 1e-6);
      }
    }
    expect(loopPath(gridFor(4))).toEqual([0, 1, 3, 2]);
    expect(loopPath(gridFor(6))).toEqual([0, 1, 2, 5, 4, 3]);
    expect(loopPath(gridFor(7))).toEqual([0, 1, 2, 5, 6, 3, 4]);
    expect(loopPath(gridFor(8))).toEqual([0, 1, 2, 5, 7, 6, 3, 4]);
    expect(loopPath(gridFor(9))).toEqual([0, 1, 2, 5, 8, 7, 6, 3, 4]);
  });
});

describe("reelStrip", () => {
  it("places the winner at the speed-capped index with weighted fillers", () => {
    const items = [
      { id: "heavy", weight: 90 },
      { id: "light", weight: 10 },
    ];
    const strip = reelStrip({ items, winnerId: "light", seed: 3, motionMs: 5200 });
    if (!strip) throw new Error("no strip");
    expect(strip.tiles[strip.winnerIndex]).toBe("light");
    expect(strip.peakTilesPerSecond).toBeLessThanOrEqual(15);
    expect(Math.abs(strip.jitterPx)).toBeLessThanOrEqual(LUCKY_REEL_GEOMETRY.tileWidth * 0.3);
    expect(strip.tiles.length).toBe(strip.winnerIndex + LUCKY_REEL_GEOMETRY.tilesAfterWinner);
    const fillers = strip.tiles.filter((_, i) => i !== strip.winnerIndex);
    expect(fillers.filter((id) => id === "heavy").length).toBeGreaterThan(fillers.length / 2);
    expect(reelStrip({ items, winnerId: "nope", seed: 3, motionMs: 5200 })).toBeNull();
  });
});
