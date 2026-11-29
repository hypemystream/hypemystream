/**
 * Photosafety limits (docs/game-design-philosophy.md rule 6; mirrors games/web/planet-blaster/src/photosafe.js).
 * Viewers watch with no settings of their own, so these hold by default. The bar is the Harding / WCAG 2.3.1
 * flash threshold: no more than three flashes in any one second, saturated red judged more strictly. Lucky
 * animates `transform` and `opacity` only, with fades and eases: no glow toggles, no `steps()`, no flicker.
 * The planners in ./timeline apply these clamps AFTER pace, and the theme tests enforce the colour limits.
 */

export { contrastRatio, relativeLuminance } from "./color";

export const MAX_FLASHES_PER_SECOND = 3;
/** Anything that pulses brightness stays at or under this. */
export const SAFE_PULSE_HZ = 2;
/** The optional nameplate "breathe" (scale only, off by default). */
export const MAX_BREATHE_HZ = 0.5;
/** A card under the Spotlight selector is revisited no sooner than this. */
export const MIN_REVISIT_MS = 600;
/** Tick sounds and pointer flicks. */
export const MAX_TICKS_PER_SECOND = 15;
/** Wheel peak angular speed; lower when the speed-blur layer is off (reduced effects) so slices never strobe. */
export const MAX_WHEEL_DEG_PER_SECOND = 900;
export const MAX_WHEEL_DEG_PER_SECOND_REDUCED = 540;
/** Reel peak speed at the marker. */
export const MAX_REEL_TILES_PER_SECOND = 15;
/** Adjacent wheel slices / palette steps differ by less than this relative luminance (no radial stripe pattern). */
export const MAX_ADJACENT_LUMINANCE_DELTA = 0.1;
/** Segment and card text against every palette colour. */
export const MIN_TEXT_CONTRAST = 4.5;
/** Glows are constant-brightness and soft. */
export const MAX_GLOW_ALPHA = 0.6;
export const MAX_GLOW_BLUR_PX = 24;
/** A result stays readable for at least this long, whatever the pace. */
export const MIN_HOLD_MS = 1200;
