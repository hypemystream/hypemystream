import { describe, expect, it, vi } from "vitest";
import { formatLuckyOdds, luckyOddsFraction, luckyOddsLabels, luckyOddsPercent } from "./odds";
import { luckyTotalWeight, pickWeighted } from "./pick";
import { mulberry32, randomIntFrom } from "./prng";

const ENTRIES = [
  { id: "a", weight: 1 },
  { id: "b", weight: 2 },
  { id: "zero", weight: 0 },
  { id: "c", weight: 3 },
  { id: "d", weight: 4 },
  { id: "e", weight: 10 },
];

describe("pickWeighted", () => {
  it("fits w / Σw over 100k seeded draws (chi-square, df 4, p = 0.001)", () => {
    const draws = 100_000;
    const randomInt = randomIntFrom(mulberry32(1234));
    const counts = new Map<string, number>();
    for (let i = 0; i < draws; i++) {
      const winner = pickWeighted(ENTRIES, randomInt);
      counts.set(winner?.id ?? "none", (counts.get(winner?.id ?? "none") ?? 0) + 1);
    }
    const total = luckyTotalWeight(ENTRIES);
    let chiSquare = 0;
    for (const entry of ENTRIES.filter((e) => e.weight > 0)) {
      const expected = (draws * entry.weight) / total;
      const observed = counts.get(entry.id) ?? 0;
      chiSquare += (observed - expected) ** 2 / expected;
    }
    expect(chiSquare).toBeLessThan(18.47);
    expect(counts.get("zero")).toBeUndefined();
    expect(counts.get("none")).toBeUndefined();
  });

  it("never picks weight 0, negative or non-finite weights", () => {
    const list = [
      { id: "zero", weight: 0 },
      { id: "negative", weight: -5 },
      { id: "nan", weight: Number.NaN },
      { id: "fraction", weight: 0.9 },
      { id: "real", weight: 1 },
    ];
    for (let r = 0; r < 50; r++) {
      expect(pickWeighted(list, () => r)?.id).toBe("real");
    }
  });

  it("returns null for an empty or all-zero list without calling randomInt", () => {
    const randomInt = vi.fn(() => 0);
    expect(pickWeighted([], randomInt)).toBeNull();
    expect(pickWeighted([{ id: "a", weight: 0 }], randomInt)).toBeNull();
    expect(randomInt).not.toHaveBeenCalled();
  });

  it("always picks a single eligible entry", () => {
    const randomInt = randomIntFrom(mulberry32(7));
    for (let i = 0; i < 100; i++) expect(pickWeighted([{ id: "only", weight: 3 }], randomInt)?.id).toBe("only");
  });

  it("honours the injected RNG and asks it for exactly Σw", () => {
    const randomInt = vi.fn((max: number) => max - 1);
    expect(pickWeighted(ENTRIES, randomInt)?.id).toBe("e");
    expect(randomInt).toHaveBeenCalledWith(20);
    expect(pickWeighted(ENTRIES, () => 0)?.id).toBe("a");
    expect(pickWeighted(ENTRIES, () => 1)?.id).toBe("b");
    expect(pickWeighted(ENTRIES, () => 3)?.id).toBe("c");
  });

  it("clamps an out-of-range RNG instead of failing", () => {
    expect(pickWeighted(ENTRIES, () => 999)?.id).toBe("e");
    expect(pickWeighted(ENTRIES, () => -4)?.id).toBe("a");
    expect(pickWeighted(ENTRIES, () => Number.NaN)?.id).toBe("a");
  });
});

describe("odds", () => {
  it("formats true profile odds as whole percents", () => {
    expect(formatLuckyOdds(0.12)).toBe("12%");
    expect(formatLuckyOdds(1 / 3)).toBe("33%");
    expect(formatLuckyOdds(0.004)).toBe("<1%");
    expect(formatLuckyOdds(0.996)).toBe(">99%");
    expect(formatLuckyOdds(1)).toBe("100%");
    expect(formatLuckyOdds(0)).toBe("0%");
    expect(formatLuckyOdds(Number.NaN)).toBe("0%");
  });

  it("computes fractions, editor percents and labels over the given entries", () => {
    expect(luckyOddsFraction(5, 20)).toBe(0.25);
    expect(luckyOddsFraction(5, 0)).toBe(0);
    expect(luckyOddsPercent(1, 3)).toBe(33.3);
    const labels = luckyOddsLabels(ENTRIES);
    expect(labels.get("e")).toBe("50%");
    expect(labels.get("a")).toBe("5%");
    expect(labels.get("zero")).toBe("0%");
  });
});
