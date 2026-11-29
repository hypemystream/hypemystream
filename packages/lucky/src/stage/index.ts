"use client";

/**
 * @hms/lucky/stage — the React stage shared by the OBS page and the desktop preview. React 19 is a peer
 * dependency; nothing here imports @hms/i18n (on-stream strings arrive pre-rendered in the play). See
 * LuckyStage.tsx for the contract.
 */

export {
  LUCKY_FALLBACK_FADE,
  type LuckyFadeKeyframe,
  type LuckyFrame,
  type LuckyKeyframe,
  type LuckyPlayClock,
  luckyElapsedMs,
  luckyFallbackKeyframes,
  luckyHoldStartMs,
  luckyKeyframes,
  luckyNow,
  luckyPlayClock,
} from "./clock";
export { FallbackReveal, type FallbackRevealProps } from "./FallbackReveal";
export { LUCKY_GLYPH_PATHS } from "./emblems";
export {
  type LuckyDesignProps,
  LuckyFontLinks,
  LuckyStage,
  type LuckyStageProps,
  LuckyStageStyles,
  luckyStageScale,
  luckyThemeFontHrefs,
} from "./LuckyStage";
export { unlockLuckyAudio } from "./sound";
export { LUCKY_STAGE_CSS } from "./stage-css";
