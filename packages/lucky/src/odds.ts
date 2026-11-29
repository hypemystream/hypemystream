import { luckyPickWeight, luckyTotalWeight } from "./pick";

/**
 * True profile odds (Decision (j)): `w / Σw` over the ELIGIBLE entries at pick time, never deck-relative and
 * never 1/N. Main formats the on-stream chip (`oddsLabel`); the editor shows the same number as a % chip.
 */

export function luckyOddsFraction(weight: number, totalWeight: number): number {
  const w = luckyPickWeight(weight);
  const total = luckyPickWeight(totalWeight);
  return total > 0 ? w / total : 0;
}

/** Percent with one decimal for the editor's "% chance" chip (12.5). */
export function luckyOddsPercent(weight: number, totalWeight: number): number {
  return Math.round(luckyOddsFraction(weight, totalWeight) * 1000) / 10;
}

/**
 * The on-stream chip: whole percent ("12%"). A non-zero chance never rounds to "0%" ("<1%") and a chance
 * short of certain never rounds to "100%" (">99%").
 */
export function formatLuckyOdds(fraction: number): string {
  if (!Number.isFinite(fraction) || fraction <= 0) return "0%";
  if (fraction >= 1) return "100%";
  const percent = Math.round(fraction * 100);
  if (percent < 1) return "<1%";
  if (percent > 99) return ">99%";
  return `${percent}%`;
}

/** `oddsLabel` per item id over the given (eligible) items. */
export function luckyOddsLabels(items: readonly { id: string; weight: number }[]): Map<string, string> {
  const total = luckyTotalWeight(items);
  const labels = new Map<string, string>();
  for (const item of items) labels.set(item.id, formatLuckyOdds(luckyOddsFraction(item.weight, total)));
  return labels;
}
