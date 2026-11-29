import { LUCKY_ANCHOR_MAX_MS, LUCKY_INSTANT_STAGGER_MS, LUCKY_WATCHDOG } from "./constants";

/**
 * Desktop scheduling arithmetic (Decision (c)), kept pure here so the orchestrator and its tests share one
 * definition. The desktop never waits on the overlay: it fires on its own timer anchored on the POST round
 * trip, and the API's response (sent after dispatch) bounds when the page received the play.
 */

/**
 * The fire anchor: `sentAt + min(rtt / 2, 1500)`. Pass `rttMs: null` for a timeout, network error or 5xx
 * (the anchor then assumes the worst case and the event still fires).
 */
export function luckyAnchorMs(sentAtMs: number, rttMs: number | null): number {
  const half = rttMs === null || !Number.isFinite(rttMs) || rttMs < 0 ? LUCKY_ANCHOR_MAX_MS : rttMs / 2;
  return sentAtMs + Math.min(half, LUCKY_ANCHOR_MAX_MS);
}

/** The stage watchdog, armed before the pick: `max(durationMs + gapMs, 15000) + 2000`. */
export function luckyWatchdogMs(durationMs: number, gapMs: number): number {
  return Math.max(durationMs + gapMs, LUCKY_WATCHDOG.minMs) + LUCKY_WATCHDOG.slackMs;
}

/** Spacing between queue-full instant fires: 2500 ms on Roblox (60 dispatches/min shared with mappings), else 1000. */
export function luckyInstantStaggerMs(engine: string | null | undefined): number {
  return engine === "roblox" ? LUCKY_INSTANT_STAGGER_MS.roblox : LUCKY_INSTANT_STAGGER_MS.default;
}
