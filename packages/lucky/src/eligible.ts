import { luckyPickWeight } from "./pick";
import type { LuckyCommandEntry, LuckyEntry } from "./types";

/**
 * Which profile entries can be picked right now. Main runs this at dequeue (and the editor for its % chips):
 * enabled, weight > 0, not cooling down; a command entry also needs a command that resolves by id, then by
 * code, and is enabled. Callers add their own rules (engine, `streamerSensitive` for instant overflow) through
 * `allowCommand`.
 */

/** The minimum a command needs to be resolvable. Desktop `GameCommand` and API command rows both fit. */
export type LuckyCommandLike = { id: string; code: string; enabled?: boolean };

/** Resolves by `commandId` first (env-specific), then `commandCode` (durable). Disabled commands resolve to null. */
export function resolveLuckyCommand<C extends LuckyCommandLike>(
  entry: Pick<LuckyCommandEntry, "commandId" | "commandCode">,
  byId: ReadonlyMap<string, C>,
  byCode: ReadonlyMap<string, C>,
): C | null {
  const command = (entry.commandId ? byId.get(entry.commandId) : undefined) ?? byCode.get(entry.commandCode);
  if (!command || command.enabled === false) return null;
  return command;
}

export type LuckyEligible<C> = {
  /** Entry id (so the list feeds pickWeighted, buildDeck and luckyOddsLabels directly). */
  id: string;
  weight: number;
  entry: LuckyEntry;
  /** The resolved command; null for challenge entries. */
  command: C | null;
};

export type LuckyEligibilityOptions<C> = {
  resolveCommand: (entry: LuckyCommandEntry) => C | null;
  /** Per-entry cooldowns (e.g. the 10-minute cooldown on run-wiping entries). */
  isCoolingDown?: (entry: LuckyEntry) => boolean;
  /** Extra command rules: engine support, no sensitive entries in instant overflow, … */
  allowCommand?: (command: C, entry: LuckyCommandEntry) => boolean;
  /** Instant overflow fires nothing visible, so challenges (which only show on stream) are left out there. */
  includeChallenges?: boolean;
};

export function eligibleEntries<C>(
  entries: readonly LuckyEntry[],
  options: LuckyEligibilityOptions<C>,
): LuckyEligible<C>[] {
  const eligible: LuckyEligible<C>[] = [];
  for (const entry of entries) {
    if (!entry.enabled) continue;
    const weight = luckyPickWeight(entry.weight);
    if (weight === 0) continue;
    if (options.isCoolingDown?.(entry)) continue;
    if (entry.type === "challenge") {
      if (options.includeChallenges !== false) eligible.push({ id: entry.id, weight, entry, command: null });
      continue;
    }
    const command = options.resolveCommand(entry);
    if (command === null) continue;
    if (options.allowCommand && !options.allowCommand(command, entry)) continue;
    eligible.push({ id: entry.id, weight, entry, command });
  }
  return eligible;
}
