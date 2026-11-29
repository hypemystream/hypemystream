import { LUCKY_DECK_MAX_CARDS, type LuckyCardDesign } from "./constants";
import { luckyPickWeight } from "./pick";
import { mulberry32, seededShuffle } from "./prng";

/**
 * The cards deck (Decision (j); the Card-Game's `generateCards`, fixed). The winner is picked first from the
 * FULL weighted profile by main, so P(e) = wₑ / Σw holds however many cards are shown. This only decides
 * which other cards appear and in which slots:
 * - eligible ≤ maxCards → every eligible entry is in the deck;
 * - otherwise the winner plus maxCards − 1 fillers drawn by weighted sampling without replacement
 *   (Efraimidis–Spirakis keys u^(1/w) from the seeded PRNG);
 * - a seeded Fisher–Yates sets the slots and the winner's slot is found by entry id afterwards. The deck is
 *   never reordered after that (the Card-Game bug: its winner was a position, shuffled away).
 * One card per entry; weight-0 entries never appear.
 */

export type LuckyDeck<T> = {
  /** Cards in slot order (slot 0 first). */
  items: T[];
  winnerSlot: number;
};

export function luckyDeckSize(design: LuckyCardDesign): number {
  return LUCKY_DECK_MAX_CARDS[design];
}

export function buildDeck<T extends { id: string; weight: number }>(input: {
  eligible: readonly T[];
  winnerId: string;
  maxCards: number;
  seed: number;
}): LuckyDeck<T> | null {
  const seen = new Set<string>();
  const pool: T[] = [];
  for (const item of input.eligible) {
    if (luckyPickWeight(item.weight) === 0 || seen.has(item.id)) continue;
    seen.add(item.id);
    pool.push(item);
  }
  const winner = pool.find((item) => item.id === input.winnerId);
  if (!winner) return null;

  const maxCards = Math.max(1, Math.floor(input.maxCards));
  const rng = mulberry32(input.seed);
  let chosen: T[];
  if (pool.length <= maxCards) {
    chosen = pool;
  } else {
    const keyed = pool
      .filter((item) => item !== winner)
      .map((item) => ({ item, key: rng() ** (1 / luckyPickWeight(item.weight)) }))
      .sort((a, b) => b.key - a.key);
    chosen = [winner, ...keyed.slice(0, maxCards - 1).map((entry) => entry.item)];
  }

  const items = seededShuffle(chosen, rng);
  return { items, winnerSlot: items.findIndex((item) => item.id === input.winnerId) };
}
