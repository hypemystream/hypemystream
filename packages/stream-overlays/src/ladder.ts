import { LIKE_GOAL_FIRES_PER_SAMPLE_CAP } from "./constants";
import type { LikeGoalDefaultConfig, LikeGoalGameConfig, LikeGoalLiveState, LikeGoalRule } from "./types";

/**
 * Goal ladders on TikTok's room total likes (pure; desktop main runs it, the editor draws its ladders with it).
 *
 * Goals are cumulative milestones on the room total, so "1,240 / 2,000" always agrees with the number viewers see on
 * TikTok, and a reconnect or an app restart loses nothing (TikTok holds the total):
 *   add N:  g, g+N, g+2N, …  (N defaults to g)
 *   double: g, 2g, 4g, …
 *   stop:   g, then the bar stays full.
 * Seeding (connect mid-LIVE, a game switch, an edit) never fires: goals already passed never run.
 */

/** Likes from goal `index` to the next one. `stop` has no next goal (Infinity). Always ≥ 1. */
export function likeGoalStepSize(rule: LikeGoalRule, index: number): number {
  const goal = Math.max(1, Math.floor(rule.goal));
  if (index <= 0) return goal;
  if (rule.onComplete === "stop") return Number.POSITIVE_INFINITY;
  if (rule.onComplete === "double") return goal * 2 ** (index - 1);
  return Math.max(1, Math.floor(rule.addAmount ?? goal));
}

/** The first `count` goals of the ladder (`stop` has one). */
export function likeGoalLadder(rule: LikeGoalRule, count = 3): number[] {
  const out: number[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const step = likeGoalStepSize(rule, i);
    if (!Number.isFinite(step)) break;
    total += step;
    out.push(total);
  }
  return out;
}

/** Where one overlay's bar is on its ladder. */
export type LikeGoalTrack = {
  /** The room total this track has consumed. */
  total: number;
  /** Goals completed so far. */
  index: number;
  /** The cumulative goal the current fill starts at (0 before the first goal). */
  start: number;
};

/** The track for a room total, without firing (connect mid-LIVE, a game switch, an edit). */
export function seedLikeGoalTrack(rule: LikeGoalRule, total: number): LikeGoalTrack {
  const t = Math.max(0, Math.floor(total));
  let index = 0;
  let start = 0;
  // Bounded: every step is ≥ 1 and the room total is finite; stop's Infinity ends it after one goal.
  while (t - start >= likeGoalStepSize(rule, index)) {
    start += likeGoalStepSize(rule, index);
    index += 1;
  }
  return { total: t, index, start };
}

/**
 * Advance a track to a newer room total. `hits` = goals reached (each runs the event once), at most `cap` per call:
 * a huge burst finishes the extra goals silently instead of firing an unbounded number of events.
 */
export function advanceLikeGoalTrack(
  track: LikeGoalTrack,
  rule: LikeGoalRule,
  total: number,
  cap: number = LIKE_GOAL_FIRES_PER_SAMPLE_CAP,
): { track: LikeGoalTrack; hits: number } {
  const t = Math.max(track.total, Math.floor(total));
  let { index, start } = track;
  let hits = 0;
  while (t - start >= likeGoalStepSize(rule, index)) {
    start += likeGoalStepSize(rule, index);
    index += 1;
    hits += 1;
  }
  return { track: { total: t, index, start }, hits: Math.min(hits, Math.max(0, cap)) };
}

/** `stop` and the goal was reached: the bar stays full. */
export function isLikeGoalTrackDone(rule: LikeGoalRule, track: LikeGoalTrack): boolean {
  return rule.onComplete === "stop" && track.index > 0;
}

/** What the bar shows for a track. */
export function likeGoalStateOf(
  rule: LikeGoalRule,
  track: LikeGoalTrack,
  label: string,
  visible: boolean,
): LikeGoalLiveState {
  if (isLikeGoalTrackDone(rule, track)) {
    return { current: track.total, goal: Math.max(1, Math.floor(rule.goal)), from: 0, label, reached: true, visible };
  }
  const goal = track.start + likeGoalStepSize(rule, track.index);
  return { current: track.total, goal, from: track.start, label, reached: false, visible };
}

/** The fill inside the current goal, 0..1 (the bar empties and refills each goal). */
export function likeGoalFill(state: Pick<LikeGoalLiveState, "current" | "goal" | "from" | "reached">): number {
  if (state.reached) return 1;
  const span = state.goal - state.from;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (state.current - state.from) / span));
}

/** Likes left to the current goal. */
export function likeGoalLeft(state: Pick<LikeGoalLiveState, "current" | "goal" | "reached">): number {
  return state.reached ? 0 : Math.max(0, state.goal - state.current);
}

/** Which config an overlay runs for a game: that game's own, else the "Other games" fallback (never an event). */
export type ResolvedLikeGoal = {
  source: "game" | "default";
  gameId: string | null;
  rule: LikeGoalRule;
  label: string;
  event: LikeGoalGameConfig["event"];
};

export function resolveLikeGoal(
  overlay: {
    defaultConfig: LikeGoalDefaultConfig;
    games: ReadonlyArray<{ gameId: string; config: LikeGoalGameConfig }>;
  },
  gameId: string | null,
): ResolvedLikeGoal {
  const own = gameId ? overlay.games.find((g) => g.gameId === gameId) : undefined;
  if (own) {
    const { goal, onComplete, addAmount, label, event } = own.config;
    return { source: "game", gameId, rule: { goal, onComplete, addAmount }, label, event };
  }
  const { goal, onComplete, addAmount, label } = overlay.defaultConfig;
  return { source: "default", gameId: null, rule: { goal, onComplete, addAmount }, label, event: null };
}

/** A stable key for a resolved config: when it changes, the bar re-seeds (never fires). */
export function resolvedLikeGoalKey(resolved: ResolvedLikeGoal): string {
  const { goal, onComplete, addAmount } = resolved.rule;
  return `${resolved.source}:${resolved.gameId ?? ""}:${goal}:${onComplete}:${addAmount ?? ""}`;
}
