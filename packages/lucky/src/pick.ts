import type { LuckyRandomInt } from "./prng";

/**
 * The weighted pick (Decision (b); the Card-Game's `selectWeightedWinner`, fixed). Desktop main calls it at
 * dequeue with `crypto.randomInt`; tests and the preview inject a seeded RNG.
 *
 * Weights are integers (fractions floor, so 0.9 counts as 0). Weight 0 and anything non-finite or negative
 * is excluded. The winner is the ITEM, bound by identity, never a position that a later shuffle could move.
 */

/** Integer weight used by the pick: floor of a finite positive number, else 0. */
export function luckyPickWeight(weight: number): number {
  return Number.isFinite(weight) && weight > 0 ? Math.floor(weight) : 0;
}

export function luckyTotalWeight(list: readonly { weight: number }[]): number {
  let total = 0;
  for (const item of list) total += luckyPickWeight(item.weight);
  return total;
}

/**
 * Picks one item with probability `w / Σw`. Returns null for an empty list or when every weight is 0, and in
 * that case never calls `randomInt` (Node's `randomInt(0)` throws).
 */
export function pickWeighted<T extends { weight: number }>(list: readonly T[], randomInt: LuckyRandomInt): T | null {
  const total = luckyTotalWeight(list);
  if (total <= 0) return null;
  const drawn = Math.floor(randomInt(total));
  let remaining = Number.isFinite(drawn) ? Math.max(0, Math.min(total - 1, drawn)) : 0;
  for (const item of list) {
    const weight = luckyPickWeight(item.weight);
    if (weight === 0) continue;
    if (remaining < weight) return item;
    remaining -= weight;
  }
  return null;
}
