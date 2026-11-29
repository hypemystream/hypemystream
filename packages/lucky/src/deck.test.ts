import { describe, expect, it } from "vitest";
import { LUCKY_DECK_MAX_CARDS } from "./constants";
import { buildDeck, luckyDeckSize } from "./deck";
import { luckyTotalWeight, pickWeighted } from "./pick";
import { mulberry32, randomIntFrom } from "./prng";

const PROFILE = Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, weight: i === 3 ? 0 : (i % 5) * 5 + 1 }));

describe("buildDeck", () => {
  it("keeps the winner, caps the size, never duplicates and never shows weight 0", () => {
    for (let seed = 0; seed < 300; seed++) {
      const winner = pickWeighted(PROFILE, randomIntFrom(mulberry32(seed + 99)));
      if (!winner) throw new Error("no winner");
      for (const design of ["spotlight", "topcard"] as const) {
        const deck = buildDeck({ eligible: PROFILE, winnerId: winner.id, maxCards: luckyDeckSize(design), seed });
        if (!deck) throw new Error("no deck");
        expect(deck.items.length).toBeLessThanOrEqual(LUCKY_DECK_MAX_CARDS[design]);
        expect(deck.items[deck.winnerSlot]?.id).toBe(winner.id);
        expect(new Set(deck.items.map((item) => item.id)).size).toBe(deck.items.length);
        expect(deck.items.every((item) => item.weight > 0)).toBe(true);
      }
    }
  });

  it("uses every eligible entry when they fit", () => {
    const small = PROFILE.slice(0, 6);
    const deck = buildDeck({ eligible: small, winnerId: "e1", maxCards: 9, seed: 5 });
    expect(deck?.items.map((item) => item.id).sort()).toEqual(
      small
        .filter((e) => e.weight > 0)
        .map((e) => e.id)
        .sort(),
    );
  });

  it("Top Card shows only the winner", () => {
    const deck = buildDeck({ eligible: PROFILE, winnerId: "e7", maxCards: luckyDeckSize("topcard"), seed: 11 });
    expect(deck).toEqual({ items: [PROFILE[7]], winnerSlot: 0 });
  });

  it("keeps P(winner) = w / Σw over the full profile when the deck samples", () => {
    const draws = 40_000;
    const counts = new Map<string, number>();
    const randomInt = randomIntFrom(mulberry32(2024));
    for (let i = 0; i < draws; i++) {
      const winner = pickWeighted(PROFILE, randomInt);
      if (!winner) throw new Error("no winner");
      const deck = buildDeck({ eligible: PROFILE, winnerId: winner.id, maxCards: 9, seed: i });
      const shown = deck?.items[deck.winnerSlot]?.id ?? "missing";
      counts.set(shown, (counts.get(shown) ?? 0) + 1);
    }
    const total = luckyTotalWeight(PROFILE);
    for (const entry of PROFILE) {
      const observed = (counts.get(entry.id) ?? 0) / draws;
      expect(Math.abs(observed - entry.weight / total)).toBeLessThan(0.01);
    }
    expect(counts.get("missing")).toBeUndefined();
  });

  it("samples fillers by weight (heavier entries appear more often)", () => {
    const profile = [
      { id: "winner", weight: 1 },
      ...Array.from({ length: 10 }, (_, i) => ({ id: `light${i}`, weight: 1 })),
      ...Array.from({ length: 10 }, (_, i) => ({ id: `heavy${i}`, weight: 20 })),
    ];
    let heavy = 0;
    let light = 0;
    for (let seed = 0; seed < 500; seed++) {
      const deck = buildDeck({ eligible: profile, winnerId: "winner", maxCards: 9, seed });
      for (const item of deck?.items ?? []) {
        if (item.id.startsWith("heavy")) heavy++;
        if (item.id.startsWith("light")) light++;
      }
    }
    expect(heavy).toBeGreaterThan(light * 4);
  });

  it("is deterministic per seed and varies the slots across seeds", () => {
    const a = buildDeck({ eligible: PROFILE, winnerId: "e4", maxCards: 9, seed: 42 });
    const b = buildDeck({ eligible: PROFILE, winnerId: "e4", maxCards: 9, seed: 42 });
    expect(a).toEqual(b);
    const slots = new Set<number>();
    for (let seed = 0; seed < 50; seed++) {
      slots.add(buildDeck({ eligible: PROFILE, winnerId: "e4", maxCards: 9, seed })?.winnerSlot ?? -1);
    }
    expect(slots.size).toBeGreaterThan(5);
  });

  it("returns null when the winner is not an eligible entry", () => {
    expect(buildDeck({ eligible: PROFILE, winnerId: "e3", maxCards: 9, seed: 1 })).toBeNull();
    expect(buildDeck({ eligible: PROFILE, winnerId: "nope", maxCards: 9, seed: 1 })).toBeNull();
  });
});
