import type { LuckyKind } from "../constants";
import { toLuckySeed } from "../prng";
import { DEFAULT_LUCKY_STYLE, isLuckyDesignFor, luckyDesignOrDefault } from "../sanitize";
import type { LuckyFireOn, LuckyPlayMessage, LuckyPlayTimeline } from "../types";
import { clampInt } from "../util";
import { type LuckyCardsFanPlan, planCardsFan } from "./cards-fan";
import { type LuckyCardsSpotlightPlan, planCardsSpotlight } from "./cards-spotlight";
import { type LuckyCardsTilesPlan, planCardsTiles } from "./cards-tiles";
import { type LuckyCardsTopCardPlan, planCardsTopCard } from "./cards-topcard";
import { LUCKY_PACE, type LuckyPlanBase, type LuckyPlannerInput, clampPace } from "./shared";
import { type LuckyWheelCarouselPlan, planWheelCarousel } from "./wheel-carousel";
import { type LuckyWheelClassicPlan, planWheelClassic } from "./wheel-classic";
import { type LuckyWheelOrbitPlan, planWheelOrbit } from "./wheel-orbit";
import { type LuckyWheelReelPlan, planWheelReel } from "./wheel-reel";

/**
 * The shared planner (plan §S3). Desktop main plans every play and sends `{ durationMs, landMs, fireMs }` in
 * the message; the page and the desktop preview re-plan from the same message fields (items, winnerId, seed,
 * pace, holdMs) to get identical motion, and treat the message's timeline as authoritative when they differ
 * (`mapPlanTime`), so the fire moment stays aligned with landing across version skew.
 */

export type LuckyTimelinePlan =
  | LuckyWheelClassicPlan
  | LuckyWheelReelPlan
  | LuckyWheelCarouselPlan
  | LuckyWheelOrbitPlan
  | LuckyCardsSpotlightPlan
  | LuckyCardsTopCardPlan
  | LuckyCardsFanPlan
  | LuckyCardsTilesPlan;

export type LuckyTimelineInput = {
  kind: LuckyKind;
  /** A design the kind does not ship plans as the kind's default (main always sends a sanitized one). */
  design: string;
  /** Wheel/reel: segments in entry order. Cards: the deck in slot order (buildDeck). */
  items: readonly { id: string; weight: number }[];
  winnerId: string;
  seed: number;
  /** 0.45..1 (luckyPace); default 1. */
  pace?: number;
  /** style.holdMs; default per kind. Never below MIN_HOLD_MS. */
  holdMs?: number;
  /** "start" → fireMs 0. Default "land". */
  fireOn?: LuckyFireOn;
  /** No speed-blur layers: the wheel's peak speed cap drops to 540°/s. */
  reducedEffects?: boolean;
};

/** Plans a play. Null only when `winnerId` is not among `items`. */
export function planTimeline(input: LuckyTimelineInput): LuckyTimelinePlan | null {
  const planner: LuckyPlannerInput = {
    items: input.items,
    winnerId: input.winnerId,
    seed: toLuckySeed(input.seed),
    pace: clampPace(input.pace),
    holdMs: clampInt(input.holdMs, DEFAULT_LUCKY_STYLE[input.kind].holdMs, 1000, 6000),
    fireOn: input.fireOn === "start" ? "start" : "land",
    reducedEffects: input.reducedEffects === true,
  };
  switch (luckyDesignOrDefault(input.kind, input.design)) {
    case "classic":
      return planWheelClassic(planner);
    case "reel":
      return planWheelReel(planner);
    case "spotlight":
      return planCardsSpotlight(planner);
    case "topcard":
      return planCardsTopCard(planner);
    case "carousel":
      return planWheelCarousel(planner);
    case "orbit":
      return planWheelOrbit(planner);
    case "fan":
      return planCardsFan(planner);
    case "tiles":
      return planCardsTiles(planner);
  }
}

/**
 * Re-plans a received play for rendering. Null when the message's design is not one this build ships for its
 * kind: the stage then renders FallbackReveal.
 */
export function planTimelineForPlay(
  play: LuckyPlayMessage,
  options: { reducedEffects?: boolean } = {},
): LuckyTimelinePlan | null {
  if (!isLuckyDesignFor(play.kind, play.design)) return null;
  return planTimeline({
    kind: play.kind,
    design: play.design,
    items: play.items,
    winnerId: play.winnerId,
    seed: play.seed,
    pace: play.pace,
    holdMs: play.style.holdMs,
    fireOn: play.timeline.fireMs === 0 ? "start" : "land",
    reducedEffects: options.reducedEffects,
  });
}

/** Fast mode: deep queues play faster (motion phases only). `fastMode` off → always 1. */
export function luckyPace(queueDepth: number, fastMode: boolean): number {
  if (!fastMode) return LUCKY_PACE.max;
  if (queueDepth >= 6) return LUCKY_PACE.min;
  if (queueDepth >= 3) return 0.6;
  return LUCKY_PACE.max;
}

/** The message's `timeline` for a plan. */
export function luckyPlayTimeline(plan: Pick<LuckyPlanBase, "durationMs" | "landMs" | "fireMs">): LuckyPlayTimeline {
  return { durationMs: plan.durationMs, landMs: plan.landMs, fireMs: plan.fireMs };
}

/**
 * Maps a time on the local plan onto the message's authoritative timeline: piecewise linear, so local
 * `landMs` lands on the message's `landMs` and local `durationMs` on its `durationMs`. Identity when aligned.
 */
export function mapPlanTime(
  plan: Pick<LuckyPlanBase, "landMs" | "durationMs">,
  target: Pick<LuckyPlayTimeline, "landMs" | "durationMs">,
  ms: number,
): number {
  if (ms <= 0) return 0;
  if (ms <= plan.landMs) return plan.landMs > 0 ? (ms / plan.landMs) * target.landMs : 0;
  const local = plan.durationMs - plan.landMs;
  const remote = target.durationMs - target.landMs;
  const t = local > 0 ? Math.min(1, (ms - plan.landMs) / local) : 1;
  return target.landMs + t * remote;
}

export { type LuckyCardsFanPlan, planCardsFan } from "./cards-fan";
export { type LuckyCardsSpotlightPlan, type LuckySpotlightHop, planCardsSpotlight } from "./cards-spotlight";
export { type LuckyCardsTilesPlan, planCardsTiles } from "./cards-tiles";
export { type LuckyCardsTopCardPlan, planCardsTopCard } from "./cards-topcard";
export {
  LUCKY_EASING,
  LUCKY_PACE,
  LUCKY_TIMING,
  type LuckyCue,
  type LuckyPhase,
  type LuckyPhaseName,
  type LuckyPlanBase,
} from "./shared";
export {
  type LuckyOpacityKeyframe,
  type LuckyWheelClassicPlan,
  type LuckyWheelKeyframe,
  planWheelClassic,
  wheelRotationAt,
} from "./wheel-classic";
export { type LuckyWheelReelPlan, planWheelReel, reelTranslateAt } from "./wheel-reel";
export { type LuckyWheelCarouselPlan, carouselTranslateAt, planWheelCarousel } from "./wheel-carousel";
export { type LuckyWheelOrbitPlan, orbitRotationAt, planWheelOrbit } from "./wheel-orbit";
