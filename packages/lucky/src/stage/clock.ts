import { isLuckyKind, isLuckyThemeId, sanitizeLuckyStyle } from "../sanitize";
import { type LuckyPlanBase, type LuckyTimelinePlan, mapPlanTime, planTimelineForPlay } from "../timeline";
import type { LuckyPlayMessage, LuckyPlayTimeline } from "../types";

/**
 * Stage timing helpers (pure). Every stage time is ms since the play's t = 0, measured on the
 * `performance.now()` clock, so a stage mounted late (an OBS source made visible mid-play, a reconnect)
 * seeks instead of restarting.
 */

/** `performance.now()` where available (browsers, Node ≥ 16), else Date.now(). */
export function luckyNow(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

/** Elapsed play time, never negative. */
export function luckyElapsedMs(startedAtMs: number, nowMs: number = luckyNow()): number {
  return Math.max(0, nowMs - startedAtMs);
}

export type LuckyFadeKeyframe = { offset: number; opacity: number; transform: string; easing?: string };

export const LUCKY_FALLBACK_FADE = { inMs: 300, outMs: 400, minHoldMs: 1200 } as const;

/**
 * FallbackReveal's single WAAPI track: hidden until `landMs`, an opacity + scale 0.9 → 1 fade over 300 ms,
 * hold, then a 400 ms fade out ending at `durationMs`. A malformed timeline is stretched so the card is
 * still readable for at least 1.2 s. Offsets are non-decreasing in [0, 1].
 */
export function luckyFallbackKeyframes(timeline: Pick<LuckyPlayTimeline, "durationMs" | "landMs">): {
  durationMs: number;
  visibleFromMs: number;
  visibleUntilMs: number;
  keyframes: LuckyFadeKeyframe[];
} {
  const fade = LUCKY_FALLBACK_FADE;
  const minimum = fade.inMs + fade.minHoldMs + fade.outMs;
  const land = Number.isFinite(timeline.landMs) ? Math.max(0, timeline.landMs) : 0;
  const durationMs = Math.max(Number.isFinite(timeline.durationMs) ? timeline.durationMs : 0, land + minimum, minimum);
  const inStart = Math.min(land, durationMs - minimum);
  const inEnd = inStart + fade.inMs;
  const outStart = durationMs - fade.outMs;
  const ease = "cubic-bezier(0.4, 0, 0.2, 1)";
  return {
    durationMs,
    visibleFromMs: inStart,
    visibleUntilMs: outStart,
    keyframes: [
      { offset: 0, opacity: 0, transform: "scale(0.9)" },
      { offset: inStart / durationMs, opacity: 0, transform: "scale(0.9)", easing: ease },
      { offset: inEnd / durationMs, opacity: 1, transform: "scale(1)" },
      { offset: outStart / durationMs, opacity: 1, transform: "scale(1)", easing: ease },
      { offset: 1, opacity: 0, transform: "scale(1)" },
    ],
  };
}

// ─── What the stage renders ──────────────────────────────────────────────────

/**
 * The play as the stage renders it: the style snapshot re-sanitized (the frame came off the wire, possibly
 * from a newer desktop), so a missing or out-of-range field falls back to a default instead of crashing the
 * OBS page. An unknown kind sanitizes as a wheel (it renders FallbackReveal anyway).
 */
export function luckyStagePlay(play: LuckyPlayMessage): LuckyPlayMessage {
  return { ...play, style: sanitizeLuckyStyle(isLuckyKind(play.kind) ? play.kind : "wheel", play.style) };
}

/**
 * The plan the stage renders a (luckyStagePlay) play with, or null when it renders FallbackReveal: a design
 * this build does not ship for the play's kind, or an unknown theme (plan "Version skew": a theme-less card,
 * not a guess at the newer theme's colours).
 */
export function luckyStagePlan(
  play: LuckyPlayMessage,
  options: { reducedEffects?: boolean } = {},
): LuckyTimelinePlan | null {
  if (!isLuckyThemeId(play.theme)) return null;
  return planTimelineForPlay(play, options);
}

/**
 * When the play's result is fully on stage and its hold begins, in message ms: the design's reveal end
 * mapped onto `play.timeline`, or FallbackReveal's fade-in end. An OBS page that lets a newer play pre-empt
 * only the current play's hold / exit (plan "Delivery") waits until here, so a landing is never cut short.
 * reducedEffects never moves a phase, so this holds for every stage of the play.
 */
export function luckyHoldStartMs(play: LuckyPlayMessage): number {
  const staged = luckyStagePlay(play);
  const plan = luckyStagePlan(staged);
  if (plan) return luckyPlayClock(plan, staged.timeline).at(plan.revealEndMs);
  return luckyFallbackKeyframes(staged.timeline).visibleFromMs + LUCKY_FALLBACK_FADE.inMs;
}

// ─── Design tracks ───────────────────────────────────────────────────────────

/**
 * Where a design's local plan sits on the play's authoritative timeline. Designs keyframe in LOCAL plan ms
 * (the planner's numbers); the clock maps them onto the message's `timeline` with `mapPlanTime`, so the land
 * moment on the page matches the land moment main fires against, even across a planner version skew.
 */
export type LuckyPlayClock = {
  /** Length of the play-long animations: the message's `durationMs` (the plan's when the message's is unusable). */
  durationMs: number;
  /** The message's `landMs` (likewise). */
  landMs: number;
  /** A local plan time on the message timeline. */
  at(localMs: number): number;
  /** A local plan time as an offset (0..1) into a play-long animation. */
  offset(localMs: number): number;
};

/** A timeline the stage can map onto: finite, positive, land strictly inside the play. */
function usableTimeline(timeline: Pick<LuckyPlayTimeline, "durationMs" | "landMs">): boolean {
  const { durationMs, landMs } = timeline;
  return Number.isFinite(durationMs) && Number.isFinite(landMs) && landMs > 0 && durationMs > landMs;
}

export function luckyPlayClock(
  plan: Pick<LuckyPlanBase, "landMs" | "durationMs">,
  timeline: Pick<LuckyPlayTimeline, "durationMs" | "landMs">,
): LuckyPlayClock {
  const target = usableTimeline(timeline) ? timeline : plan;
  const durationMs = Math.max(1, target.durationMs);
  const at = (localMs: number) => mapPlanTime(plan, target, localMs);
  return {
    durationMs,
    landMs: target.landMs,
    at,
    offset: (localMs: number) => Math.max(0, Math.min(1, at(localMs) / durationMs)),
  };
}

/**
 * One keyframe of a design track, in local plan ms. Only `transform` and `opacity` exist on the type: the
 * stage animates nothing else (plan §S8: compositor-only, no box-shadow / filter animation).
 */
export type LuckyFrame = {
  at: number;
  /** Easing of the segment that STARTS at this frame (WAAPI semantics). Default linear. */
  easing?: string;
  transform?: string;
  opacity?: number;
};

/** A WAAPI keyframe for a play-long animation. */
export type LuckyKeyframe = { offset: number; easing?: string; transform?: string; opacity?: number };

/**
 * Converts a track to WAAPI keyframes over the whole play: sorted by time (stable), offsets mapped through
 * the clock and kept non-decreasing, and padded so the first and last values hold before and after.
 */
export function luckyKeyframes(clock: LuckyPlayClock, frames: readonly LuckyFrame[]): LuckyKeyframe[] {
  const sorted = frames
    .map((frame, index) => ({ frame, index }))
    .filter(({ frame }) => Number.isFinite(frame.at))
    .sort((a, b) => a.frame.at - b.frame.at || a.index - b.index)
    .map(({ frame }) => frame);
  const keyframes: LuckyKeyframe[] = [];
  let previous = 0;
  for (const frame of sorted) {
    const offset = Math.max(previous, clock.offset(frame.at));
    previous = offset;
    keyframes.push(keyframeOf(frame, offset));
  }
  const first = keyframes[0];
  const last = keyframes[keyframes.length - 1];
  if (!first || !last) return [];
  if (first.offset > 0) keyframes.unshift({ ...valuesOf(first), offset: 0 });
  if (last.offset < 1) keyframes.push({ ...valuesOf(last), offset: 1 });
  return keyframes;
}

/** The values a track shows at `offset` without WAAPI (jsdom, a CEF without it): a step, never interpolated. */
export function luckyKeyframeAt(keyframes: readonly LuckyKeyframe[], offset: number): LuckyKeyframe | null {
  let current: LuckyKeyframe | null = keyframes[0] ?? null;
  for (const keyframe of keyframes) {
    if (keyframe.offset <= offset) current = keyframe;
    else break;
  }
  return current;
}

function keyframeOf(frame: LuckyFrame, offset: number): LuckyKeyframe {
  const keyframe: LuckyKeyframe = { ...valuesOf(frame), offset };
  if (frame.easing) keyframe.easing = frame.easing;
  return keyframe;
}

function valuesOf(frame: Pick<LuckyFrame, "transform" | "opacity">): Pick<LuckyKeyframe, "transform" | "opacity"> {
  const values: Pick<LuckyKeyframe, "transform" | "opacity"> = {};
  if (frame.transform !== undefined) values.transform = frame.transform;
  if (frame.opacity !== undefined) values.opacity = frame.opacity;
  return values;
}
