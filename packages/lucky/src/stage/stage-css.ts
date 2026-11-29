import { LUCKY_CARD_GEOMETRY } from "../geometry/grid";
import { LUCKY_REEL_GEOMETRY } from "../geometry/reel";
import { LUCKY_LABEL_SIDE_PAD_EM } from "../geometry/text";
import { LUCKY_PLATE_BOX } from "../geometry/wheel";
import { LUCKY_STAGE_STYLES_CSS } from "./stage-css-styles";

/**
 * The wheel's static overlays and their alphas, shared by the stage and its contrast test:
 * - `winTint` / `gloss`: the win-colour tint on the winning slice and the gloss highlight's peak white alpha
 *   per scheme. Both sit ABOVE the labels (the winner always lands at the top, under the gloss).
 * - `sheen`: the rotationally symmetric shading drawn on the slices UNDER the labels: a lit band (`highlight`,
 *   white) and the darker centre / edge (`shade`, black).
 * - `reducedDivider`: with reduced effects (no speed-blur layer) the dividers stay within a 0.10 luminance
 *   step of every slice, so nothing bright strobes past the pointer.
 * All stay low enough that every label keeps ≥ 4.5:1 against its slice (stage.test.ts).
 */
export const LUCKY_WHEEL_OVERLAY = {
  winTint: 0.06,
  gloss: { dark: 0.06, light: 0.16 },
  sheen: { dark: { highlight: 0.07, shade: 0.26 }, light: { highlight: 0.12, shade: 0.14 } },
  /** Reduced effects: the slice dividers' alpha (the finish base on dark schemes, white on light). */
  reducedDivider: { dark: 0.28, light: 0.2 },
} as const;

/**
 * The stage's stylesheet as a string, injected with an inline `<style>` (LuckyStageStyles): the desktop
 * renderer's CSP allows inline styles and Next needs no global-CSS import for a workspace package. Kept free
 * of `>` combinators and `</` so it survives any text escaping.
 *
 * Photosafe and CEF-friendly by construction (plan §S6, §S8): no keyframes, transitions or animation
 * properties here (all motion is WAAPI on transform / opacity), no backdrop-filter, no filter. Shadows are
 * static and painted once with their layer; glows are constant-brightness and blur ≤ 24 px. On-stream text is
 * never under 32 px. Colours come from the theme's `--lucky-*` variables (luckyThemeCssVars). Clipped text
 * boxes carry 0.12em of side padding so a slanted display face (Bangers) never loses its last glyph.
 *
 * Finished frames (cards, plates, the art window, medallions) use the theme's `finish` stops as a static
 * gradient border (`padding-box` fill over a `border-box` gradient): gold leaf, neon tubes or chrome.
 */
/**
 * The attribution pill's box (stage px): its avatar sets the height, plus the pill's vertical padding and
 * border. LUCKY_STAGE_CSS writes these into .lucky-by, and luckyBottomStack stacks with LUCKY_BY_HEIGHT.
 */
export const LUCKY_BY_BOX = { avatar: 52, padY: 6, border: 3 } as const;
/** The pill's rendered height. */
export const LUCKY_BY_HEIGHT = LUCKY_BY_BOX.avatar + 2 * (LUCKY_BY_BOX.padY + LUCKY_BY_BOX.border);

const FACE_SPOTLIGHT = LUCKY_CARD_GEOMETRY.spotlight;
const FACE_TOPCARD = LUCKY_CARD_GEOMETRY.topcard;
const FACE_REEL = LUCKY_REEL_GEOMETRY;
const PLATE = LUCKY_PLATE_BOX;

export const LUCKY_STAGE_CSS = `
.lucky-stage {
  --lucky-finish: linear-gradient(135deg, var(--lucky-finish-shadow), var(--lucky-finish-highlight) 26%, var(--lucky-finish-base) 48%, var(--lucky-finish-shadow) 72%, var(--lucky-finish-highlight) 88%, var(--lucky-finish-base));
  --lucky-finish-ring: conic-gradient(from 210deg, var(--lucky-finish-shadow), var(--lucky-finish-highlight), var(--lucky-finish-base), var(--lucky-finish-shadow), var(--lucky-finish-highlight), var(--lucky-finish-base), var(--lucky-finish-shadow));
  --lucky-finish-bar: linear-gradient(180deg, var(--lucky-finish-highlight), var(--lucky-finish-base) 45%, var(--lucky-finish-shadow));
  position: relative;
  width: 1080px;
  height: 1080px;
  overflow: hidden;
  pointer-events: none;
  background: transparent;
  color: var(--lucky-text, #f8fafc);
  font-family: var(--lucky-font-body, system-ui, sans-serif);
  contain: layout paint;
  -webkit-font-smoothing: antialiased;
  user-select: none;
}
.lucky-stage *,
.lucky-stage *::before,
.lucky-stage *::after {
  box-sizing: border-box;
}
.lucky-design {
  position: absolute;
  inset: 0;
  transform-origin: 540px 540px;
}
.lucky-anchor {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 50;
  display: flex;
  justify-content: center;
}

.lucky-wheel {
  position: absolute;
  width: 840px;
  height: 840px;
}
.lucky-wheel__shadow,
.lucky-wheel__rotor,
.lucky-wheel__result,
.lucky-wheel__rim {
  position: absolute;
  left: 0;
  top: 0;
  width: 840px;
  height: 840px;
}
.lucky-wheel__shadow {
  left: 4px;
  top: 4px;
  width: 832px;
  height: 832px;
  border-radius: 50%;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5), 0 6px 16px rgba(0, 0, 0, 0.35);
}
.lucky-wheel__rotor {
  transform-origin: 420px 420px;
  will-change: transform;
}
.lucky-wheel__svg,
.lucky-wheel__result,
.lucky-wheel__rim {
  display: block;
  overflow: visible;
}
.lucky-wheel__blur {
  position: absolute;
  left: 20px;
  top: 20px;
  width: 800px;
  height: 800px;
  border-radius: 50%;
  transform-origin: 400px 400px;
  opacity: 0;
  will-change: transform, opacity;
}
.lucky-wheel__result {
  transform-origin: 420px 420px;
  opacity: 0;
}
.lucky-wheel__dim {
  fill: rgba(2, 6, 23, 0.28);
}
.lucky-wheel__win {
  fill-opacity: ${LUCKY_WHEEL_OVERLAY.winTint};
  stroke-width: 20px;
}
.lucky-wheel__label {
  font-family: var(--lucky-font-display);
  font-weight: 400;
  letter-spacing: 0.01em;
  text-anchor: end;
  dominant-baseline: central;
  paint-order: stroke;
  stroke: var(--lucky-segment-outline);
  stroke-opacity: 0.92;
  stroke-width: 7px;
  stroke-linejoin: round;
}
.lucky-wheel__chip {
  fill: var(--lucky-segment-outline);
  fill-opacity: 0.55;
}
.lucky-wheel__chip-text {
  font-family: var(--lucky-font-body);
  text-anchor: middle;
  dominant-baseline: central;
}
.lucky-wheel__gloss {
  position: absolute;
  left: 33px;
  top: 33px;
  width: 774px;
  height: 774px;
  border-radius: 50%;
  background:
    radial-gradient(circle at 34% 20%, rgba(255, 255, 255, ${LUCKY_WHEEL_OVERLAY.gloss.dark}), rgba(255, 255, 255, 0) 40%),
    radial-gradient(circle, rgba(0, 0, 0, 0) 64%, rgba(0, 0, 0, 0.16) 100%);
}
.lucky-pointer {
  position: absolute;
  top: 0;
  z-index: 5;
  overflow: visible;
  transform-origin: 64px 18px;
  will-change: transform;
}
.lucky-stage[data-scheme="light"] .lucky-wheel__dim {
  fill: rgba(15, 23, 42, 0.18);
}
.lucky-stage[data-scheme="light"] .lucky-wheel__label {
  stroke-opacity: 0.85;
  stroke-width: 5px;
}
.lucky-stage[data-scheme="light"] .lucky-wheel__chip {
  fill-opacity: 0.8;
}
.lucky-stage[data-scheme="light"] .lucky-wheel__gloss {
  background:
    radial-gradient(circle at 34% 20%, rgba(255, 255, 255, ${LUCKY_WHEEL_OVERLAY.gloss.light}), rgba(255, 255, 255, 0) 40%),
    radial-gradient(circle, rgba(0, 0, 0, 0) 66%, rgba(15, 23, 42, 0.08) 100%);
}

.lucky-reel {
  position: absolute;
  left: 0;
  width: 1080px;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 14%, #000 86%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0, #000 14%, #000 86%, transparent 100%);
}
.lucky-reel__track {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 150px 190px at 50% 50%, var(--lucky-accent-glow), rgba(0, 0, 0, 0) 100%),
    linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.18) 50%, rgba(0, 0, 0, 0.55)),
    linear-gradient(90deg, var(--lucky-surface-2), var(--lucky-surface-1) 50%, var(--lucky-surface-2));
}
.lucky-reel__rail {
  position: absolute;
  left: 0;
  right: 0;
  height: 9px;
  z-index: 2;
  background: var(--lucky-finish-bar);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45);
}
.lucky-reel__rail--top {
  top: 0;
}
.lucky-reel__rail--bottom {
  bottom: 0;
}
.lucky-reel__strip {
  position: absolute;
  left: 0;
  top: 20px;
  height: 260px;
  will-change: transform;
}
.lucky-reel__tile,
.lucky-reel__win {
  position: absolute;
  top: 0;
  width: 200px;
  height: 260px;
}
.lucky-reel__win {
  top: 20px;
  opacity: 0;
}
.lucky-reel__win-glow {
  position: absolute;
  inset: -12px;
  border-radius: calc(var(--lucky-radius) + 10px);
  border: 5px solid var(--lucky-win);
  box-shadow: 0 0 22px var(--lucky-win-glow);
}
.lucky-reel__blur {
  position: absolute;
  left: 0;
  right: 0;
  top: 14px;
  height: 272px;
  opacity: 0;
  border-radius: 6px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0.09) 44%, rgba(255, 255, 255, 0.09) 58%, rgba(255, 255, 255, 0) 72%),
    repeating-linear-gradient(180deg, rgba(255, 255, 255, 0) 0 18px, rgba(255, 255, 255, 0.05) 18px 21px),
    linear-gradient(180deg, var(--lucky-surface-1), var(--lucky-surface-2));
}
.lucky-reel__marker {
  position: absolute;
  z-index: 5;
}
.lucky-reel__notch {
  position: absolute;
  left: 0;
  display: block;
  overflow: visible;
}
.lucky-reel__notch--top {
  top: 0;
}
.lucky-reel__notch--bottom {
  bottom: 0;
  transform: scaleY(-1);
}
.lucky-stage[data-scheme="light"] .lucky-reel__track {
  background:
    radial-gradient(ellipse 150px 190px at 50% 50%, var(--lucky-accent-glow), rgba(0, 0, 0, 0) 100%),
    linear-gradient(180deg, rgba(15, 23, 42, 0.16), rgba(15, 23, 42, 0.03) 50%, rgba(15, 23, 42, 0.16)),
    linear-gradient(90deg, var(--lucky-surface-2), var(--lucky-surface-1) 50%, var(--lucky-surface-2));
}
.lucky-stage[data-scheme="light"] .lucky-reel__rail {
  box-shadow: 0 3px 8px rgba(15, 23, 42, 0.22);
}
.lucky-stage[data-scheme="light"] .lucky-reel__blur {
  background:
    linear-gradient(180deg, rgba(15, 23, 42, 0) 30%, rgba(15, 23, 42, 0.07) 44%, rgba(15, 23, 42, 0.07) 58%, rgba(15, 23, 42, 0) 72%),
    repeating-linear-gradient(180deg, rgba(15, 23, 42, 0) 0 18px, rgba(15, 23, 42, 0.04) 18px 21px),
    linear-gradient(180deg, var(--lucky-surface-1), var(--lucky-surface-2));
}

.lucky-card {
  position: absolute;
}
.lucky-flip {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
}
.lucky-flip__side {
  position: absolute;
  inset: 0;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
}
.lucky-flip__side--back {
  transform: rotateY(180deg);
}
.lucky-face {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: ${FACE_SPOTLIGHT.padY}px ${FACE_SPOTLIGHT.padX}px;
  overflow: hidden;
  border-radius: var(--lucky-radius);
  border: ${FACE_SPOTLIGHT.border}px solid transparent;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0) 36%) padding-box,
    radial-gradient(130% 75% at 50% 28%, var(--lucky-surface-2), var(--lucky-surface-1) 72%) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  color: var(--lucky-text);
  text-align: center;
}
.lucky-face__sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, rgba(255, 255, 255, 0) 32%, rgba(255, 255, 255, 0.09) 44%, rgba(255, 255, 255, 0.03) 52%, rgba(255, 255, 255, 0) 60%);
}
.lucky-face__frame {
  position: absolute;
  inset: 7px;
  border-radius: calc(var(--lucky-radius) - 6px);
  border: 2px solid var(--lucky-finish-base);
  opacity: 0.4;
}
.lucky-face__pip {
  position: absolute;
  display: block;
  color: var(--lucky-emblem-pip);
}
.lucky-face__pip--tl {
  left: 14px;
  top: 14px;
}
.lucky-face__pip--tr {
  right: 14px;
  top: 14px;
}
.lucky-face__pip--bl {
  left: 14px;
  bottom: 14px;
}
.lucky-face__pip--br {
  right: 14px;
  bottom: 14px;
}
.lucky-face__body {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.lucky-face__caption {
  position: relative;
  flex: none;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lucky-face__label {
  max-width: 100%;
  padding: 0 ${LUCKY_LABEL_SIDE_PAD_EM}em;
  font-family: var(--lucky-font-display);
  font-weight: 400;
  line-height: 1.12;
  overflow-wrap: anywhere;
  text-wrap: balance;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.45);
}
.lucky-face__window {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  overflow: hidden;
  border-radius: 18px;
  border: 4px solid transparent;
  background:
    radial-gradient(circle at 50% 36%, var(--lucky-emblem-disc-1), var(--lucky-emblem-disc-2) 78%) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
}
.lucky-face__art {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 10px;
}
.lucky-face__odds {
  position: relative;
  flex: none;
  margin: 6px 0 4px;
  padding: 0 16px;
  border-radius: 999px;
  border: 2px solid var(--lucky-finish-base);
  background: rgba(0, 0, 0, 0.42);
  color: var(--lucky-text);
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.15;
}
.lucky-face[data-variant="topcard"] {
  padding: ${FACE_TOPCARD.padY}px ${FACE_TOPCARD.padX}px;
  border-width: ${FACE_TOPCARD.border}px;
}
.lucky-face[data-variant="topcard"] .lucky-face__frame {
  inset: 9px;
}
.lucky-face[data-variant="topcard"] .lucky-face__pip--tl,
.lucky-face[data-variant="topcard"] .lucky-face__pip--tr {
  top: 18px;
}
.lucky-face[data-variant="topcard"] .lucky-face__pip--bl,
.lucky-face[data-variant="topcard"] .lucky-face__pip--br {
  bottom: 18px;
}
.lucky-face[data-variant="topcard"] .lucky-face__pip--tl,
.lucky-face[data-variant="topcard"] .lucky-face__pip--bl {
  left: 18px;
}
.lucky-face[data-variant="topcard"] .lucky-face__pip--tr,
.lucky-face[data-variant="topcard"] .lucky-face__pip--br {
  right: 18px;
}
.lucky-face[data-variant="reel"] {
  padding: ${FACE_REEL.padY}px ${FACE_REEL.padX}px;
  border-width: ${FACE_REEL.border}px;
}
.lucky-face[data-variant="reel"] .lucky-face__frame {
  inset: 6px;
}
.lucky-face[data-variant="reel"] .lucky-face__pip--tl,
.lucky-face[data-variant="reel"] .lucky-face__pip--tr {
  top: 12px;
}
.lucky-face[data-variant="reel"] .lucky-face__pip--bl,
.lucky-face[data-variant="reel"] .lucky-face__pip--br {
  bottom: 12px;
}
.lucky-face[data-variant="reel"] .lucky-face__pip--tl,
.lucky-face[data-variant="reel"] .lucky-face__pip--bl {
  left: 12px;
}
.lucky-face[data-variant="reel"] .lucky-face__pip--tr,
.lucky-face[data-variant="reel"] .lucky-face__pip--br {
  right: 12px;
}
.lucky-reel__win .lucky-face {
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0) 36%) padding-box,
    radial-gradient(130% 75% at 50% 28%, var(--lucky-surface-2), var(--lucky-surface-1) 72%) padding-box,
    linear-gradient(var(--lucky-win), var(--lucky-win)) border-box;
}
.lucky-medal {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--lucky-finish-ring);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.45);
}
.lucky-medal__disc {
  position: absolute;
  inset: 7%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 36%, var(--lucky-emblem-disc-1), var(--lucky-emblem-disc-2) 76%);
  box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.45);
}
.lucky-medal__beads {
  position: absolute;
  inset: 15%;
  border-radius: 50%;
  border: 2px dotted var(--lucky-emblem-pip);
  opacity: 0.5;
}
.lucky-medal__mono {
  position: relative;
  padding: 0 0.06em;
  font-family: var(--lucky-font-display);
  font-weight: 400;
  line-height: 1;
  color: var(--lucky-emblem-ink);
  text-shadow: 0 3px 0 rgba(0, 0, 0, 0.5);
}
.lucky-medal__glyph {
  position: relative;
  display: block;
  color: var(--lucky-emblem-ink);
}
.lucky-stage[data-scheme="light"] .lucky-face {
  box-shadow: 0 14px 30px rgba(15, 23, 42, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.lucky-stage[data-scheme="light"] .lucky-face__sheen {
  background: linear-gradient(115deg, rgba(255, 255, 255, 0) 32%, rgba(255, 255, 255, 0.7) 44%, rgba(255, 255, 255, 0.2) 52%, rgba(255, 255, 255, 0) 60%);
}
.lucky-stage[data-scheme="light"] .lucky-face__frame {
  border-color: var(--lucky-accent);
  opacity: 0.3;
}
.lucky-stage[data-scheme="light"] .lucky-face__label {
  text-shadow: none;
}
.lucky-stage[data-scheme="light"] .lucky-face__odds {
  border-color: var(--lucky-border);
  background: rgba(255, 255, 255, 0.85);
}
.lucky-stage[data-scheme="light"] .lucky-face__window,
.lucky-stage[data-scheme="light"] .lucky-medal {
  box-shadow: 0 6px 14px rgba(15, 23, 42, 0.22);
}
.lucky-stage[data-scheme="light"] .lucky-medal__disc {
  box-shadow: inset 0 2px 6px rgba(15, 23, 42, 0.18);
}
.lucky-stage[data-scheme="light"] .lucky-medal__mono {
  text-shadow: 0 2px 0 rgba(255, 255, 255, 0.9);
}
.lucky-back {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: var(--lucky-radius);
  border: 4px solid transparent;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0) 40%) padding-box,
    linear-gradient(135deg, var(--lucky-card-back-1), var(--lucky-card-back-2)) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}
.lucky-back__art {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.lucky-stage[data-scheme="light"] .lucky-back {
  box-shadow: 0 14px 30px rgba(15, 23, 42, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.lucky-selector {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 60;
  opacity: 0;
  transform-origin: 50% 50%;
  will-change: transform;
}
.lucky-selector__frame,
.lucky-selector__glow {
  position: absolute;
  inset: 0;
  border-radius: calc(var(--lucky-radius) + 10px);
}
.lucky-selector__frame {
  border: 6px solid var(--lucky-accent);
}
.lucky-selector__frame--win {
  border-color: var(--lucky-win);
  opacity: 0;
}
.lucky-selector__glow {
  box-shadow: 0 0 24px 4px var(--lucky-accent-glow), inset 0 0 18px var(--lucky-accent-glow);
  opacity: 0.6;
}
.lucky-aura {
  position: absolute;
  border-radius: 50%;
  opacity: 0;
  background: radial-gradient(closest-side, var(--lucky-win-glow), rgba(0, 0, 0, 0) 100%);
}
.lucky-aura::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: repeating-conic-gradient(from 0deg, var(--lucky-win-glow) 0deg 5deg, rgba(0, 0, 0, 0) 5deg 20deg);
  -webkit-mask-image: radial-gradient(closest-side, #000 18%, transparent 100%);
  mask-image: radial-gradient(closest-side, #000 18%, transparent 100%);
  opacity: 0.4;
}
.lucky-title {
  max-width: 980px;
  padding: 0 16px;
  font-family: var(--lucky-font-display);
  font-size: 60px;
  line-height: 1.15;
  letter-spacing: 0.01em;
  color: var(--lucky-win);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow:
    2px 0 0 var(--lucky-finish-ink),
    -2px 0 0 var(--lucky-finish-ink),
    0 2px 0 var(--lucky-finish-ink),
    0 -2px 0 var(--lucky-finish-ink),
    0 5px 0 rgba(0, 0, 0, 0.45),
    0 0 18px var(--lucky-win-glow);
  transform-origin: 50% 100%;
}
.lucky-stage[data-scheme="light"] .lucky-title {
  text-shadow:
    2px 0 0 #ffffff,
    -2px 0 0 #ffffff,
    0 2px 0 #ffffff,
    0 -2px 0 #ffffff,
    0 5px 0 rgba(15, 23, 42, 0.2),
    0 0 18px var(--lucky-win-glow);
}

.lucky-plate {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: ${PLATE.minWidth}px;
  max-width: ${PLATE.maxWidth}px;
  padding: ${PLATE.padTop}px ${PLATE.padX}px ${PLATE.padBottom}px;
  border-radius: calc(var(--lucky-radius) + 10px);
  border: ${PLATE.border}px solid transparent;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0) 45%) padding-box,
    linear-gradient(135deg, var(--lucky-surface-1), var(--lucky-surface-2)) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 0 22px var(--lucky-win-glow), 0 18px 40px rgba(0, 0, 0, 0.45);
  color: var(--lucky-text);
  text-align: center;
}
.lucky-plate::before {
  content: "";
  position: absolute;
  inset: 5px;
  border-radius: calc(var(--lucky-radius) + 5px);
  border: 2px solid var(--lucky-win);
  opacity: 0.35;
}
.lucky-plate__ornament {
  position: absolute;
  top: 50%;
  margin-top: -11px;
  display: block;
  color: var(--lucky-win);
  opacity: 0.85;
}
.lucky-plate__ornament--start {
  left: 15px;
}
.lucky-plate__ornament--end {
  right: 15px;
}
.lucky-plate[data-grow="up"] {
  transform-origin: 50% 100%;
}
.lucky-plate[data-grow="down"] {
  transform-origin: 50% 0;
}
.lucky-plate__title {
  position: relative;
  max-width: 100%;
  font-family: var(--lucky-font-body);
  font-size: ${PLATE.titlePx}px;
  line-height: ${PLATE.titleLineHeight};
  letter-spacing: 0.04em;
  color: var(--lucky-win);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lucky-plate__label {
  position: relative;
  max-width: 100%;
  padding: 0 ${LUCKY_LABEL_SIDE_PAD_EM}em;
  font-family: var(--lucky-font-display);
  font-weight: 400;
  line-height: ${PLATE.labelLineHeight};
  overflow-wrap: anywhere;
  text-wrap: balance;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${PLATE.labelMaxLines};
  overflow: hidden;
  text-shadow: 0 3px 0 rgba(0, 0, 0, 0.4);
}
.lucky-plate__odds {
  position: absolute;
  top: -26px;
  right: 30px;
  padding: 0 16px;
  border-radius: 999px;
  background: var(--lucky-win);
  color: #111827;
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.3;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.35);
}
.lucky-by {
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: 920px;
  padding: ${LUCKY_BY_BOX.padY}px 26px ${LUCKY_BY_BOX.padY}px ${LUCKY_BY_BOX.padY}px;
  border-radius: 999px;
  border: ${LUCKY_BY_BOX.border}px solid transparent;
  background:
    linear-gradient(135deg, var(--lucky-surface-1), var(--lucky-surface-2)) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.4);
  color: var(--lucky-text);
}
.lucky-by__avatar {
  flex: none;
  width: ${LUCKY_BY_BOX.avatar}px;
  height: ${LUCKY_BY_BOX.avatar}px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid var(--lucky-win);
}
.lucky-by__avatar--initial {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--lucky-win);
  color: #111827;
  font-family: var(--lucky-font-display);
  font-size: 32px;
  line-height: 1;
}
.lucky-by__text {
  min-width: 0;
  padding-right: 0.12em;
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lucky-by__gift {
  flex: none;
  width: 44px;
  height: 44px;
  object-fit: contain;
}
.lucky-next {
  max-width: 960px;
  padding: 4px 22px;
  border-radius: 999px;
  border: 2px solid var(--lucky-border);
  background: linear-gradient(135deg, var(--lucky-surface-1), var(--lucky-surface-2));
  color: var(--lucky-text-muted);
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lucky-stage[data-scheme="light"] .lucky-plate,
.lucky-stage[data-scheme="light"] .lucky-by {
  box-shadow: 0 0 22px var(--lucky-win-glow), 0 16px 36px rgba(15, 23, 42, 0.3);
}
.lucky-stage[data-scheme="light"] .lucky-plate__label {
  text-shadow: none;
}
.lucky-stage[data-theme="neon-arcade"] .lucky-face,
.lucky-stage[data-theme="neon-arcade"] .lucky-back,
.lucky-stage[data-theme="neon-arcade"] .lucky-medal,
.lucky-stage[data-theme="neon-arcade"] .lucky-face__window {
  box-shadow: 0 0 14px var(--lucky-accent-glow), 0 14px 30px rgba(0, 0, 0, 0.42);
}
.lucky-stage[data-theme="neon-arcade"] .lucky-reel__rail {
  box-shadow: 0 0 14px var(--lucky-accent-glow);
}
.lucky-stage[data-theme="neon-arcade"] .lucky-medal__mono {
  text-shadow: 0 0 12px var(--lucky-accent-glow), 0 3px 0 rgba(0, 0, 0, 0.6);
}
.lucky-stage[data-theme="neon-arcade"] .lucky-wheel__shadow {
  box-shadow: 0 0 24px 6px var(--lucky-accent-glow), 0 24px 48px rgba(0, 0, 0, 0.5);
}
.lucky-stage[data-reduced="true"] .lucky-glow {
  display: none;
}

.lucky-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 90px;
}
.lucky-fallback__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-width: 480px;
  max-width: 900px;
  padding: 32px 48px;
  border-radius: 28px;
  border: 3px solid rgba(255, 255, 255, 0.22);
  background: rgba(15, 23, 42, 0.88);
  color: #f8fafc;
  font-family: system-ui, "Segoe UI", Arial, sans-serif;
  text-align: center;
  opacity: 0;
}
.lucky-fallback__title,
.lucky-fallback__by,
.lucky-fallback__next,
.lucky-fallback__odds {
  font-size: 32px;
  line-height: 1.2;
  font-weight: 700;
}
.lucky-fallback__title {
  color: #fde68a;
  letter-spacing: 0.02em;
}
.lucky-fallback__label {
  font-weight: 800;
  line-height: 1.1;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.lucky-fallback__odds {
  padding: 4px 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}
.lucky-fallback__by,
.lucky-fallback__next {
  color: #cbd5e1;
}
${LUCKY_STAGE_STYLES_CSS}`;
