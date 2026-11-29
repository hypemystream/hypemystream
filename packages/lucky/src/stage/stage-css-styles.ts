import { LUCKY_CAROUSEL_GEOMETRY } from "../geometry/carousel";
import { LUCKY_CARD_GEOMETRY } from "../geometry/grid";
import { LUCKY_ORBIT_GEOMETRY } from "../geometry/orbit";
import { LUCKY_LABEL_SIDE_PAD_EM } from "../geometry/text";

/**
 * Stage rules for the vertical reel (`carousel`), the `orbit`, the `fan` and the mystery `tiles`, appended to
 * LUCKY_STAGE_CSS. The same contract as the rest of the sheet: no `>` combinators or `</`, no CSS-driven
 * motion (WAAPI does all of it, on transform / opacity), no filter, glows constant-brightness with blur
 * ≤ 24 px, on-stream text ≥ 32 px, colours from the theme's `--lucky-*` variables.
 */

const ROW = LUCKY_CAROUSEL_GEOMETRY;
const TILE = LUCKY_CARD_GEOMETRY.tile;
const ORBIT = LUCKY_ORBIT_GEOMETRY;

export const LUCKY_STAGE_STYLES_CSS = `
.lucky-carousel {
  position: absolute;
  top: 0;
  bottom: 0;
  -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 16%, #000 84%, transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, #000 16%, #000 84%, transparent 100%);
}
.lucky-carousel__track {
  position: absolute;
  inset: 0;
  border-radius: 28px;
  background:
    radial-gradient(ellipse 420px 150px at 50% ${ROW.markerY}px, var(--lucky-accent-glow), rgba(0, 0, 0, 0) 100%),
    linear-gradient(90deg, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.14) 50%, rgba(0, 0, 0, 0.5)),
    linear-gradient(180deg, var(--lucky-surface-2), var(--lucky-surface-1) 50%, var(--lucky-surface-2));
}
.lucky-carousel__rail {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 9px;
  z-index: 2;
  background: linear-gradient(90deg, var(--lucky-finish-highlight), var(--lucky-finish-base) 45%, var(--lucky-finish-shadow));
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.45);
}
.lucky-carousel__rail--left {
  left: 0;
}
.lucky-carousel__rail--right {
  right: 0;
}
.lucky-carousel__column {
  position: absolute;
  inset: 0;
}
.lucky-carousel__strip {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  will-change: transform;
}
.lucky-carousel__row {
  position: absolute;
  left: 40px;
  width: ${ROW.rowWidth}px;
  height: ${ROW.rowHeight}px;
}
.lucky-carousel__blur {
  position: absolute;
  left: 30px;
  right: 30px;
  top: 0;
  bottom: 0;
  opacity: 0;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0) 12%, rgba(255, 255, 255, 0.08) 30%, rgba(255, 255, 255, 0.08) 70%, rgba(255, 255, 255, 0) 88%),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0) 0 22px, rgba(255, 255, 255, 0.04) 22px 25px),
    linear-gradient(90deg, var(--lucky-surface-1), var(--lucky-surface-2) 50%, var(--lucky-surface-1));
}
.lucky-carousel__window {
  position: absolute;
  z-index: 4;
  border-radius: calc(var(--lucky-radius) + 14px);
  border: 5px solid var(--lucky-finish-base);
  background: transparent;
  box-shadow: inset 0 0 0 2px var(--lucky-finish-shadow), 0 0 0 2px var(--lucky-finish-shadow);
}
.lucky-carousel__window-glow {
  position: absolute;
  inset: -5px;
  border-radius: calc(var(--lucky-radius) + 14px);
  box-shadow: 0 0 22px var(--lucky-accent-glow);
}
.lucky-carousel__marker {
  position: absolute;
  z-index: 6;
  display: block;
  overflow: visible;
}
.lucky-carousel__marker--right {
  transform: scaleX(-1);
}
.lucky-carousel__win {
  position: absolute;
  z-index: 5;
  opacity: 0;
  transform-origin: 50% 50%;
}
.lucky-carousel__win-glow {
  position: absolute;
  inset: -8px;
  border-radius: calc(var(--lucky-radius) + 8px);
  box-shadow: 0 0 24px var(--lucky-win-glow);
}
.lucky-carousel__win .lucky-row {
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0) 40%) padding-box,
    linear-gradient(90deg, var(--lucky-surface-2), var(--lucky-surface-1)) padding-box,
    linear-gradient(var(--lucky-win), var(--lucky-win)) border-box;
}
.lucky-carousel__title {
  font-size: 56px;
}
.lucky-row {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: ${ROW.focalGapPx}px;
  padding: ${ROW.padY}px ${ROW.padX}px;
  overflow: hidden;
  border-radius: var(--lucky-radius);
  border: ${ROW.border}px solid transparent;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0) 40%) padding-box,
    linear-gradient(90deg, var(--lucky-surface-2), var(--lucky-surface-1)) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  color: var(--lucky-text);
}
.lucky-row__art {
  padding: 6px;
}
.lucky-row__label {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
}
.lucky-row__text {
  max-width: 100%;
  padding: 0 ${LUCKY_LABEL_SIDE_PAD_EM}em;
  font-family: var(--lucky-font-display);
  font-weight: 400;
  line-height: 1.12;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${ROW.labelMaxLines};
  overflow: hidden;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.45);
}
.lucky-row__odds {
  position: relative;
  flex: none;
  padding: 0 16px;
  border-radius: 999px;
  border: 2px solid var(--lucky-finish-base);
  background: rgba(0, 0, 0, 0.42);
  color: var(--lucky-text);
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.2;
}
.lucky-stage[data-scheme="light"] .lucky-carousel__track {
  background:
    radial-gradient(ellipse 420px 150px at 50% ${ROW.markerY}px, var(--lucky-accent-glow), rgba(0, 0, 0, 0) 100%),
    linear-gradient(90deg, rgba(15, 23, 42, 0.14), rgba(15, 23, 42, 0.02) 50%, rgba(15, 23, 42, 0.14)),
    linear-gradient(180deg, var(--lucky-surface-2), var(--lucky-surface-1) 50%, var(--lucky-surface-2));
}
.lucky-stage[data-scheme="light"] .lucky-carousel__blur {
  background:
    linear-gradient(90deg, rgba(15, 23, 42, 0) 12%, rgba(15, 23, 42, 0.06) 30%, rgba(15, 23, 42, 0.06) 70%, rgba(15, 23, 42, 0) 88%),
    linear-gradient(90deg, var(--lucky-surface-1), var(--lucky-surface-2) 50%, var(--lucky-surface-1));
}
.lucky-stage[data-scheme="light"] .lucky-row {
  box-shadow: 0 10px 22px rgba(15, 23, 42, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.lucky-stage[data-scheme="light"] .lucky-row__text {
  text-shadow: none;
}
.lucky-stage[data-scheme="light"] .lucky-row__odds {
  border-color: var(--lucky-border);
  background: rgba(255, 255, 255, 0.85);
}

.lucky-orbit__halo {
  position: absolute;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0, 0, 0, 0) 58%, var(--lucky-accent-glow) 78%, rgba(0, 0, 0, 0) 100%);
  opacity: 0.5;
}
.lucky-orbit__hub {
  position: absolute;
  border-radius: 50%;
  border: 6px solid transparent;
  background:
    radial-gradient(circle at 50% 34%, var(--lucky-surface-2), var(--lucky-surface-1) 74%) padding-box,
    var(--lucky-finish-ring) border-box;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45), inset 0 2px 0 rgba(255, 255, 255, 0.12);
  color: var(--lucky-text);
}
.lucky-orbit__hub-idle,
.lucky-orbit__hub-result {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 0 11%;
  text-align: center;
}
.lucky-orbit__hub-result {
  opacity: 0;
}
.lucky-orbit__hub-title {
  max-width: 100%;
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.2;
  letter-spacing: 0.04em;
  color: var(--lucky-win);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lucky-orbit__hub-label {
  max-width: 100%;
  padding: 0 ${LUCKY_LABEL_SIDE_PAD_EM}em;
  font-family: var(--lucky-font-display);
  font-weight: 400;
  line-height: 1.1;
  overflow-wrap: anywhere;
  text-wrap: balance;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${ORBIT.hubLabelMaxLines};
  overflow: hidden;
  text-shadow: 0 3px 0 rgba(0, 0, 0, 0.4);
}
.lucky-orbit__hub-odds {
  padding: 0 16px;
  border-radius: 999px;
  background: var(--lucky-win);
  color: #111827;
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.3;
}
.lucky-orbit__chip {
  position: absolute;
}
.lucky-orbit__disc {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 8%;
  overflow: hidden;
  border-radius: 50%;
  border: 4px solid transparent;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0) 40%) padding-box,
    radial-gradient(circle at 50% 30%, var(--lucky-surface-2), var(--lucky-surface-1) 76%) padding-box,
    var(--lucky-finish) border-box;
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.42);
  color: var(--lucky-text);
  text-align: center;
}
.lucky-orbit__label {
  position: relative;
  max-width: 100%;
  padding: 0 ${LUCKY_LABEL_SIDE_PAD_EM}em;
  font-family: var(--lucky-font-display);
  font-weight: 400;
  line-height: 1.1;
  overflow-wrap: anywhere;
  text-wrap: balance;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${ORBIT.labelMaxLines};
  overflow: hidden;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.45);
}
.lucky-orbit__chip-win {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 6px solid var(--lucky-win);
  box-shadow: 0 0 22px var(--lucky-win-glow);
  opacity: 0;
}
.lucky-orbit__odds-anchor {
  position: absolute;
  z-index: 25;
  display: flex;
  justify-content: center;
}
.lucky-orbit__odds {
  padding: 0 14px;
  border-radius: 999px;
  border: 2px solid var(--lucky-finish-base);
  background: var(--lucky-surface-1);
  color: var(--lucky-text);
  font-family: var(--lucky-font-body);
  font-size: 32px;
  line-height: 1.15;
  white-space: nowrap;
}
.lucky-orbit__arm {
  position: absolute;
  inset: 0;
  z-index: 20;
  transform-origin: ${ORBIT.centerX}px ${ORBIT.centerY}px;
  will-change: transform;
}
.lucky-orbit__ring {
  position: absolute;
  border-radius: 50%;
}
.lucky-orbit__ring-line,
.lucky-orbit__ring-glow {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}
.lucky-orbit__ring-line {
  border: ${ORBIT.ringStroke}px solid var(--lucky-accent);
}
.lucky-orbit__ring-line--win {
  border-color: var(--lucky-win);
  opacity: 0;
}
.lucky-orbit__ring-glow {
  box-shadow: 0 0 22px 2px var(--lucky-accent-glow), inset 0 0 16px var(--lucky-accent-glow);
}
.lucky-orbit__notch {
  position: absolute;
  width: 36px;
  height: 24px;
  background: var(--lucky-finish-bar);
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
}
.lucky-stage[data-scheme="light"] .lucky-orbit__hub,
.lucky-stage[data-scheme="light"] .lucky-orbit__disc {
  box-shadow: 0 12px 26px rgba(15, 23, 42, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.lucky-stage[data-scheme="light"] .lucky-orbit__label,
.lucky-stage[data-scheme="light"] .lucky-orbit__hub-label {
  text-shadow: none;
}
.lucky-stage[data-theme="neon-arcade"] .lucky-orbit__disc,
.lucky-stage[data-theme="neon-arcade"] .lucky-orbit__hub {
  box-shadow: 0 0 14px var(--lucky-accent-glow), 0 12px 26px rgba(0, 0, 0, 0.42);
}

.lucky-fan__arm {
  position: absolute;
  inset: 0;
  z-index: 30;
  opacity: 0;
  will-change: transform;
}
.lucky-fan__pip {
  position: absolute;
  width: 46px;
  height: 46px;
}
.lucky-fan__gem {
  position: absolute;
  left: 7px;
  top: 7px;
  width: 32px;
  height: 32px;
  transform: rotate(45deg);
  border-radius: 6px;
  border: 3px solid var(--lucky-finish-ink);
  background: linear-gradient(135deg, var(--lucky-finish-highlight), var(--lucky-accent) 55%, var(--lucky-finish-shadow));
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.45);
}
.lucky-fan__gem--win {
  background: linear-gradient(135deg, #ffffff, var(--lucky-win) 50%, var(--lucky-finish-shadow));
  opacity: 0;
}
.lucky-fan__beam {
  position: absolute;
  left: -14px;
  top: 30px;
  width: 74px;
  height: 70px;
  background: linear-gradient(180deg, var(--lucky-accent-glow), rgba(0, 0, 0, 0));
  clip-path: polygon(38% 0, 62% 0, 100% 100%, 0 100%);
  opacity: 0.8;
}

.lucky-face[data-variant="tile"] {
  padding: ${TILE.padY}px ${TILE.padX}px;
  border-width: ${TILE.border}px;
}
.lucky-face[data-variant="tile"] .lucky-face__frame {
  inset: 6px;
}
.lucky-face[data-variant="tile"] .lucky-face__body {
  gap: 6px;
}
.lucky-face[data-variant="tile"] .lucky-face__odds {
  margin: 4px 0 0;
}
.lucky-face[data-variant="tile"] .lucky-face__pip--tl,
.lucky-face[data-variant="tile"] .lucky-face__pip--tr {
  top: 10px;
}
.lucky-face[data-variant="tile"] .lucky-face__pip--bl,
.lucky-face[data-variant="tile"] .lucky-face__pip--br {
  bottom: 10px;
}
.lucky-face[data-variant="tile"] .lucky-face__pip--tl,
.lucky-face[data-variant="tile"] .lucky-face__pip--bl {
  left: 10px;
}
.lucky-face[data-variant="tile"] .lucky-face__pip--tr,
.lucky-face[data-variant="tile"] .lucky-face__pip--br {
  right: 10px;
}
.lucky-tiles__pick-aura {
  position: absolute;
  border-radius: 36px;
  opacity: 0;
  background: radial-gradient(closest-side, var(--lucky-win-glow), rgba(0, 0, 0, 0) 100%);
}
`;
