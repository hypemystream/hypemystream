"use client";

import { type RefObject, useId, useMemo, useRef } from "react";
import { relativeLuminance } from "../../color";
import { LUCKY_CHAR_WIDTH_EM, LUCKY_LINE_HEIGHT, fitLuckyLabel } from "../../geometry/text";
import {
  LUCKY_WHEEL_GEOMETRY,
  type LuckyWheelLabel,
  type LuckyWheelSlice,
  fitWheelLabel,
  wheelPoint,
  wheelSlicePath,
} from "../../geometry/wheel";
import { type LuckyTheme, luckySegmentColors } from "../../themes";
import { LUCKY_TIMING, type LuckyWheelClassicPlan } from "../../timeline";
import type { LuckyPlayMessage } from "../../types";
import { mod } from "../../util";
import { Attribution, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { ResultPlate } from "../ResultPlate";
import { type LuckyFrame, luckyPlayClock } from "../clock";
import { LUCKY_GLYPH_PATHS } from "../emblems";
import { useLuckySound } from "../sound";
import { LUCKY_WHEEL_OVERLAY } from "../stage-css";
import {
  type LuckyTrack,
  luckyFadeFrames,
  luckyRefTarget,
  luckyRevealFrames,
  luckyRootFrames,
  useLuckyLifecycle,
  useLuckyTracks,
} from "../useWaapi";

/**
 * Wheel `classic` (§S3): one pre-rendered SVG wheel rotated by ONE WAAPI animation (the planner's wind-up +
 * ease-out-cubic keyframes, monotonic, no overshoot), landing on `play.winnerId`'s slice at the seeded angle.
 * - Slices are the theme's matched-luminance jewel palette under a rotationally symmetric sheen (so its
 *   rotation is invisible), with finished dividers and crisp outlined labels.
 * - Speed blur: a pre-rendered disc of the slice colours blended into each other (a conic gradient: what a
 *   fast wheel looks like to the eye) rotates with the wheel and cross-fades in with speed, so a 30 fps
 *   capture never shows slice strobing or wagon-wheel reversal. Off with reduced effects.
 * - Rim (gold leaf, lit neon tubes or chrome), studs, the emblem hub and the gloss are static: no chase
 *   lights, nothing blinks. The pointer flicks with a small eased rotation at the planner's boundary passes
 *   (≤ 15/s), the same times as the tick cue.
 * - Settle: the winner slice gains a win-colour outline and the others dim, one 500 ms fade that holds.
 */

const BOX = 840;
const C = BOX / 2;
const G = LUCKY_WHEEL_GEOMETRY;
/** The rim ring: from just inside the slices' edge (r 400) to the box edge. */
const RIM_INNER = G.radius - 2;
const RIM_OUTER = C;
const RIM_MID = (RIM_INNER + RIM_OUTER) / 2;
const RIM_WIDTH = RIM_OUTER - RIM_INNER;
const STUDS = 24;
/** The emblem hub: inside the labels' start radius (≥ hubRadius + 16). */
const HUB_RADIUS = G.hubRadius + 6;
const HUB_DISC_RADIUS = HUB_RADIUS - 14;
const HUB_GLYPH_PX = 62;
/** Odds chip on a slice: 32 px text (the on-stream minimum). */
const CHIP_FONT_PX = 32;
const CHIP_HEIGHT = 44;
/** The pointer's drawing: 128 × 76, tip at y 63 (stage), short of the winner's label end (y 68). */
const POINTER_W = 128;
const POINTER_H = 76;

export function WheelClassic(props: LuckyDesignProps) {
  return props.plan.design === "classic" ? <WheelClassicStage {...props} plan={props.plan} /> : null;
}

type SliceArt = {
  slice: LuckyWheelSlice;
  color: string;
  path: string;
  label: LuckyWheelLabel;
  /** Sideways (tangential) shift of the label's baseline centre, px; non-zero when the chip sits beside it. */
  labelShift: number;
  odds: { text: string; centerRadius: number; width: number; shift: number } | null;
};

function WheelClassicStage(props: LuckyDesignProps & { plan: LuckyWheelClassicPlan }) {
  const { play, plan, theme, startedAtMs, reducedEffects, preempted, sound, onDone } = props;
  const wheel = plan.wheel;
  const svgId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const rotorRef = useRef<HTMLDivElement>(null);
  const blurRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<SVGSVGElement>(null);
  const pointerRef = useRef<SVGSVGElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);

  const art = useMemo(() => wheelArt(play, wheel.slices, theme), [play, wheel.slices, theme]);
  const light = relativeLuminance(theme.surface[0]) > 0.5;
  const winner = wheel.slices[wheel.winnerIndex];
  const winnerArt = art[wheel.winnerIndex];
  const finalAngle = mod(wheel.rotationDeg, 360);

  const tracks = useMemo<LuckyTrack[]>(() => {
    const spin: LuckyFrame[] = wheel.keyframes.map((frame) => ({
      at: wheel.spinStartMs + frame.offset * wheel.spinMs,
      transform: `rotate(${frame.rotateDeg}deg)`,
      easing: frame.easing,
    }));
    const blur: LuckyFrame[] = wheel.blur.map((frame) => ({
      at: wheel.spinStartMs + frame.offset * wheel.spinMs,
      opacity: frame.opacity,
    }));
    return [
      { target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) },
      { target: luckyRefTarget(rotorRef), frames: spin },
      { target: luckyRefTarget(blurRef), frames: spin },
      { target: luckyRefTarget(blurRef), frames: blur },
      { target: luckyRefTarget(pointerRef), frames: pointerFlickFrames(wheel.flicksMs) },
      { target: luckyRefTarget(resultRef), frames: luckyFadeFrames(plan.landMs, LUCKY_TIMING.wheel.settleMs) },
      { target: luckyRefTarget(plateRef), frames: luckyRevealFrames(plan.landMs + LUCKY_TIMING.plateDelayMs) },
    ];
  }, [plan, wheel]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const circle = `M ${C - G.radius} ${C} A ${G.radius} ${G.radius} 0 1 1 ${C + G.radius} ${C} A ${G.radius} ${G.radius} 0 1 1 ${C - G.radius} ${C} Z`;
  const winnerPath = winner ? wheelSlicePath(winner, G.radius, C, C) : "";
  const blurGradient = conicBlend(art);
  const divider = dividerStyle(theme, reducedEffects);
  const sheen = light ? LUCKY_WHEEL_OVERLAY.sheen.light : LUCKY_WHEEL_OVERLAY.sheen.dark;

  return (
    <div className="lucky-design lucky-design--wheel" ref={rootRef}>
      <div className="lucky-wheel" style={{ left: G.centerX - C, top: G.centerY - C }}>
        <div className="lucky-wheel__shadow" />
        <div className="lucky-wheel__rotor" ref={rotorRef}>
          <svg className="lucky-wheel__svg" viewBox={`0 0 ${BOX} ${BOX}`} width={BOX} height={BOX} aria-hidden="true">
            <defs>
              {/* Rotationally symmetric, so the spin never shows it moving: a shaded centre, a soft lit band
                  and a darker edge give the slices depth. Under the labels, so they keep their contrast. */}
              <radialGradient id={`${svgId}-sheen`} cx={C} cy={C} r={G.radius} gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#000000" stopOpacity={sheen.shade * 0.8} />
                <stop offset="0.3" stopColor="#000000" stopOpacity={0} />
                <stop offset="0.6" stopColor="#ffffff" stopOpacity={sheen.highlight} />
                <stop offset="0.8" stopColor="#ffffff" stopOpacity={0} />
                <stop offset="1" stopColor="#000000" stopOpacity={sheen.shade} />
              </radialGradient>
            </defs>
            {art.map((slice) => (
              <path key={`s-${slice.slice.id}`} d={slice.path} fill={slice.color} />
            ))}
            <circle cx={C} cy={C} r={G.radius} fill={`url(#${svgId}-sheen)`} />
            {art.length > 1
              ? art.map((slice) => {
                  const edge = wheelPoint(slice.slice.startDeg, G.radius, C, C);
                  return (
                    <g key={`d-${slice.slice.id}`}>
                      {divider.under.width > 0 ? (
                        <line
                          x1={C}
                          y1={C}
                          x2={edge.x}
                          y2={edge.y}
                          stroke={divider.under.color}
                          strokeOpacity={divider.under.opacity}
                          strokeWidth={divider.under.width}
                        />
                      ) : null}
                      <line
                        className="lucky-wheel__divider"
                        x1={C}
                        y1={C}
                        x2={edge.x}
                        y2={edge.y}
                        stroke={divider.line.color}
                        strokeOpacity={divider.line.opacity}
                        strokeWidth={divider.line.width}
                      />
                    </g>
                  );
                })
              : null}
            {art.map((slice) =>
              slice.label.hidden ? null : (
                <text
                  key={`l-${slice.slice.id}`}
                  className="lucky-wheel__label"
                  x={C + slice.label.radiusEnd}
                  y={C + slice.labelShift}
                  fontSize={slice.label.fontPx}
                  transform={`rotate(${slice.slice.midDeg - 90} ${C} ${C})`}
                  style={{ fill: theme.segmentText }}
                >
                  {slice.label.text}
                </text>
              ),
            )}
            {art.map((slice) =>
              slice.odds ? (
                <g
                  key={`o-${slice.slice.id}`}
                  className="lucky-wheel__odds"
                  data-slice={slice.slice.id}
                  transform={`rotate(${slice.slice.midDeg - 90} ${C} ${C})`}
                >
                  <rect
                    className="lucky-wheel__chip"
                    x={C + slice.odds.centerRadius - slice.odds.width / 2}
                    y={C + slice.odds.shift - CHIP_HEIGHT / 2}
                    width={slice.odds.width}
                    height={CHIP_HEIGHT}
                    rx={CHIP_HEIGHT / 2}
                  />
                  <text
                    className="lucky-wheel__chip-text"
                    x={C + slice.odds.centerRadius}
                    y={C + slice.odds.shift}
                    fontSize={CHIP_FONT_PX}
                    style={{ fill: theme.segmentText }}
                  >
                    {slice.odds.text}
                  </text>
                </g>
              ) : null,
            )}
          </svg>
        </div>
        {reducedEffects ? null : (
          <div className="lucky-wheel__blur" ref={blurRef} style={{ backgroundImage: blurGradient }} />
        )}
        <svg
          className="lucky-wheel__result"
          ref={resultRef}
          viewBox={`0 0 ${BOX} ${BOX}`}
          width={BOX}
          height={BOX}
          style={{ transform: `rotate(${finalAngle}deg)` }}
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`${svgId}-win`}>
              <path d={winnerPath} />
            </clipPath>
          </defs>
          <path d={`${circle} ${winnerPath}`} fillRule="evenodd" className="lucky-wheel__dim" />
          <path
            d={winnerPath}
            clipPath={`url(#${svgId}-win)`}
            className="lucky-wheel__win"
            style={{ stroke: theme.win, fill: theme.win }}
          />
        </svg>
        <div className="lucky-wheel__gloss" />
        <WheelRim theme={theme} svgId={svgId} />
      </div>
      <WheelPointer theme={theme} accent={play.style.accent} svgId={svgId} pointerRef={pointerRef} />
      {/* The winning slice's own odds chip is on show at the top: the plate repeats the odds only without it. */}
      <ResultPlate
        play={play}
        bottom={stack.aboveBy}
        withTitle
        withOdds={!winnerArt?.odds}
        glyph={theme.emblem.glyph}
        plateRef={plateRef}
      />
      <Attribution play={play} bottom={stack.byBottom} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}

/**
 * Slice art in entry order: colour (ring-aware palette), path, radial label fit and the odds chip. With odds
 * on, a slice wide enough for a label line and a chip side by side keeps the label's full length and puts the
 * chip beside its outer end; a narrower slice puts the chip in line at the rim end and shortens the label.
 */
function wheelArt(play: LuckyPlayMessage, slices: readonly LuckyWheelSlice[], theme: LuckyTheme): SliceArt[] {
  const colors = luckySegmentColors(theme, slices.length);
  const byId = new Map(play.items.map((item) => [item.id, item]));
  return slices.map((slice, index) => {
    const item = byId.get(slice.id);
    const text = item?.label ?? "";
    const base = fitWheelLabel(text, slice.sweepDeg);
    const art: SliceArt = {
      slice,
      color: colors[index] ?? theme.segmentPalette[0] ?? "#334155",
      path: wheelSlicePath(slice, G.radius, C, C),
      label: base,
      labelShift: 0,
      odds: null,
    };
    if (!play.style.showOdds || !item?.oddsLabel || base.hidden) return art;
    const width = Math.ceil(item.oddsLabel.length * CHIP_FONT_PX * LUCKY_CHAR_WIDTH_EM) + 28;
    const centerRadius = base.radiusEnd - width / 2;
    const halfSweep = (Math.min(slice.sweepDeg, 180) * Math.PI) / 360;

    // Side by side: the label line and the chip share the slice's width from the label's start outwards.
    const lineHeight = base.fontPx * LUCKY_LINE_HEIGHT;
    const stack = lineHeight + 8 + CHIP_HEIGHT;
    const stackStart = Math.max(base.radiusStart, (stack / 2 + 8) / Math.sin(halfSweep));
    if (stackStart < base.radiusEnd - width) {
      const fit = fitLuckyLabel(text, {
        widthPx: base.radiusEnd - stackStart,
        maxLines: 1,
        maxPx: base.fontPx,
        minPx: G.labelMinPx,
      });
      if (!fit.hidden && !fit.truncated) {
        return {
          ...art,
          label: { ...fit, radiusStart: stackStart, radiusEnd: base.radiusEnd },
          labelShift: -(stack / 2 - lineHeight / 2),
          odds: { text: item.oddsLabel, centerRadius, width, shift: stack / 2 - CHIP_HEIGHT / 2 },
        };
      }
    }

    // In line: the chip at the rim end, the label shortened in front of it.
    const innerRadius = centerRadius - width / 2;
    const labelEnd = innerRadius - 12;
    if (2 * halfSweep * innerRadius < CHIP_HEIGHT + 6) return art;
    const fit = fitLuckyLabel(text, {
      widthPx: labelEnd - base.radiusStart,
      maxLines: 1,
      maxPx: base.fontPx,
      minPx: G.labelMinPx,
    });
    return {
      ...art,
      label: { ...fit, radiusStart: base.radiusStart, radiusEnd: labelEnd },
      odds: { text: item.oddsLabel, centerRadius, width, shift: 0 },
    };
  });
}

type StrokeSpec = { color: string; width: number; opacity: number };

/** The reduced-effects divider: the finish's base (white glass on a light theme), faint (see dividerStyle). */
export function luckyWheelReducedDivider(theme: LuckyTheme): StrokeSpec {
  const light = relativeLuminance(theme.surface[0]) > 0.5;
  const alpha = light ? LUCKY_WHEEL_OVERLAY.reducedDivider.light : LUCKY_WHEEL_OVERLAY.reducedDivider.dark;
  return { color: light ? "#ffffff" : theme.finish.base, width: 3, opacity: alpha };
}

/**
 * The slice dividers per finish: a gold-leaf line on a dark keyline, a lit tube with a soft static halo, or
 * a clean white glass edge. Static and identical on every divider, so the spin shows nothing new.
 *
 * Reduced effects has no speed-blur layer to cover the dividers as they pass the pointer (up to 18 a second
 * on a 12-slice wheel at the 540°/s cap), so there they are one soft line within a 0.10 luminance step of
 * every slice (luckyWheelReducedDivider): never a bright line strobing past the pointer.
 */
function dividerStyle(theme: LuckyTheme, reducedEffects = false): { under: StrokeSpec; line: StrokeSpec } {
  if (reducedEffects) {
    return { under: { color: theme.finish.ink, width: 0, opacity: 0 }, line: luckyWheelReducedDivider(theme) };
  }
  switch (theme.finish.kind) {
    case "neon":
      return {
        under: { color: theme.finish.base, width: 9, opacity: 0.3 },
        line: { color: theme.finish.highlight, width: 2.5, opacity: 1 },
      };
    case "chrome":
      return {
        under: { color: theme.finish.ink, width: 7, opacity: 0.1 },
        line: { color: "#ffffff", width: 4, opacity: 1 },
      };
    default:
      return {
        under: { color: theme.finish.ink, width: 7, opacity: 0.55 },
        line: { color: theme.finish.base, width: 2.5, opacity: 1 },
      };
  }
}

/**
 * The speed-blur disc: slice colours blended along a conic gradient (stops at slice centres), plus soft
 * concentric bands where the labels smear. CSS only, rendered once; only its opacity and rotation animate.
 */
function conicBlend(art: readonly SliceArt[]): string {
  if (art.length === 0) return "none";
  const stops = art.map((slice) => `${slice.color} ${slice.slice.midDeg.toFixed(2)}deg`);
  const first = art[0] as SliceArt;
  const last = art[art.length - 1] as SliceArt;
  // Close the ring: the colour at 0° / 360° is the blend of the last and first slices.
  const seam = mixHex(last.color, first.color);
  return [
    "radial-gradient(circle, rgba(255, 255, 255, 0.12) 0 18%, rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0.07) 46%, rgba(255, 255, 255, 0) 62%, rgba(255, 255, 255, 0.05) 78%, rgba(255, 255, 255, 0) 90%)",
    `conic-gradient(from 0deg, ${seam} 0deg, ${stops.join(", ")}, ${seam} 360deg)`,
  ].join(", ");
}

/** The midpoint of two #rrggbb colours (anything else falls back to the first); `t` weights towards `b`. */
function mixHex(a: string, b: string, t = 0.5): string {
  const pa = /^#([0-9a-f]{6})$/i.exec(a);
  const pb = /^#([0-9a-f]{6})$/i.exec(b);
  if (!pa || !pb) return a;
  const na = Number.parseInt(pa[1] as string, 16);
  const nb = Number.parseInt(pb[1] as string, 16);
  const mix = (shift: number) => Math.round(((na >> shift) & 255) * (1 - t) + ((nb >> shift) & 255) * t);
  return `rgb(${mix(16)}, ${mix(8)}, ${mix(0)})`;
}

/** Pointer flicks at the planner's boundary passes: a quick eased nudge and an eased return, ≤ 15/s. */
function pointerFlickFrames(flicksMs: readonly number[]): LuckyFrame[] {
  const frames: LuckyFrame[] = [{ at: 0, transform: "rotate(0deg)" }];
  flicksMs.forEach((atMs, index) => {
    const next = flicksMs[index + 1] ?? atMs + 400;
    const gap = Math.max(30, next - atMs);
    // Smaller nudges when the passes come fast, so a quick spin reads as a buzz, not a flail.
    const amplitude = 6 + 8 * Math.max(0, Math.min(1, (gap - 67) / 160));
    frames.push({ at: atMs, transform: "rotate(0deg)", easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    frames.push({
      at: atMs + Math.min(45, gap * 0.35),
      transform: `rotate(${-amplitude}deg)`,
      easing: "cubic-bezier(0.4, 0, 0.3, 1)",
    });
    frames.push({ at: atMs + Math.min(gap, 260), transform: "rotate(0deg)" });
  });
  return frames;
}

/** Metal gradient stops (gold leaf or chrome): banded light → shade → light, like a turned rim. */
function MetalStops({ theme }: { theme: LuckyTheme }) {
  const { shadow, highlight, base } = theme.finish;
  return (
    <>
      <stop offset="0" stopColor={shadow} />
      <stop offset="0.16" stopColor={highlight} />
      <stop offset="0.32" stopColor={base} />
      <stop offset="0.5" stopColor={shadow} />
      <stop offset="0.66" stopColor={highlight} />
      <stop offset="0.82" stopColor={base} />
      <stop offset="1" stopColor={shadow} />
    </>
  );
}

/**
 * The static rim and the emblem hub: gold leaf (Midnight Gold) or chrome (Clean Glass) with bevel lines and
 * domed studs, or black glass between two lit tubes (Neon Arcade). Nothing on it moves or blinks.
 */
function WheelRim({ theme, svgId }: { theme: LuckyTheme; svgId: string }) {
  const finish = theme.finish;
  const neon = finish.kind === "neon";
  const id = (name: string) => `${svgId}-${name}`;
  const studs = Array.from({ length: STUDS }, (_, index) => {
    const angle = (index + 0.5) * (360 / STUDS);
    return { index, angle, ...wheelPoint(angle, RIM_MID, C, C) };
  });
  const glyphScale = HUB_GLYPH_PX / 100;
  return (
    <svg className="lucky-wheel__rim" viewBox={`0 0 ${BOX} ${BOX}`} width={BOX} height={BOX} aria-hidden="true">
      <defs>
        <linearGradient id={id("metal")} x1="0" y1="0" x2="1" y2="1">
          <MetalStops theme={theme} />
        </linearGradient>
        <radialGradient id={id("stud")} cx="0.36" cy="0.3" r="0.75">
          <stop offset="0" stopColor={finish.highlight} />
          <stop offset="0.45" stopColor={finish.base} />
          <stop offset="1" stopColor={finish.shadow} />
        </radialGradient>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.16} />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity={0} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0.05} />
        </linearGradient>
        <radialGradient id={id("disc")} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor={theme.emblem.disc[0]} />
          <stop offset="1" stopColor={theme.emblem.disc[1]} />
        </radialGradient>
      </defs>

      {neon ? (
        <>
          <circle cx={C} cy={C} r={RIM_MID} fill="none" stroke={theme.wheel.rim} strokeWidth={RIM_WIDTH} />
          <circle cx={C} cy={C} r={RIM_MID} fill="none" stroke={`url(#${id("glass")})`} strokeWidth={RIM_WIDTH} />
          <NeonTube r={RIM_OUTER - 4} color={finish.base} core={finish.highlight} />
          <NeonTube r={RIM_INNER + 2} color={finish.shadow} core="#fdf4ff" />
          {studs.map((stud) => (
            <g key={stud.angle}>
              <circle
                cx={stud.x}
                cy={stud.y}
                r={4.5}
                fill={stud.index % 2 === 0 ? finish.base : finish.shadow}
                fillOpacity={0.35}
              />
              <circle cx={stud.x} cy={stud.y} r={2.6} fill={stud.index % 2 === 0 ? finish.highlight : "#fdf4ff"} />
            </g>
          ))}
        </>
      ) : (
        <>
          <circle cx={C} cy={C} r={RIM_MID} fill="none" stroke={`url(#${id("metal")})`} strokeWidth={RIM_WIDTH} />
          <circle cx={C} cy={C} r={RIM_OUTER - 1} fill="none" stroke={finish.ink} strokeOpacity={0.5} strokeWidth={2} />
          <circle cx={C} cy={C} r={RIM_OUTER - 4} fill="none" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={1.5} />
          <circle
            cx={C}
            cy={C}
            r={RIM_INNER + 1}
            fill="none"
            stroke={finish.ink}
            strokeOpacity={0.55}
            strokeWidth={3}
          />
          <circle cx={C} cy={C} r={RIM_INNER + 3.5} fill="none" stroke="#ffffff" strokeOpacity={0.3} strokeWidth={1} />
          {studs.map((stud) => (
            <g key={stud.angle}>
              <circle cx={stud.x} cy={stud.y + 1.5} r={6.5} fill={finish.ink} fillOpacity={0.35} />
              <circle cx={stud.x} cy={stud.y} r={6} fill={`url(#${id("stud")})`} />
            </g>
          ))}
        </>
      )}

      {/* The emblem hub. */}
      <circle cx={C} cy={C + 6} r={HUB_RADIUS + 2} fill="#000000" fillOpacity={0.35} />
      {neon ? (
        <>
          <circle cx={C} cy={C} r={HUB_RADIUS} fill={theme.wheel.rim} />
          <circle cx={C} cy={C} r={HUB_RADIUS} fill={`url(#${id("glass")})`} />
          <NeonTube r={HUB_RADIUS - 3} color={finish.base} core={finish.highlight} />
        </>
      ) : (
        <>
          <circle cx={C} cy={C} r={HUB_RADIUS} fill={`url(#${id("metal")})`} />
          <circle
            cx={C}
            cy={C}
            r={HUB_RADIUS - 1}
            fill="none"
            stroke={finish.ink}
            strokeOpacity={0.45}
            strokeWidth={2}
          />
        </>
      )}
      <circle cx={C} cy={C} r={HUB_DISC_RADIUS} fill={`url(#${id("disc")})`} />
      <circle
        cx={C}
        cy={C}
        r={HUB_DISC_RADIUS}
        fill="none"
        stroke={neon ? finish.shadow : finish.ink}
        strokeOpacity={neon ? 0.9 : 0.5}
        strokeWidth={neon ? 2.5 : 2}
      />
      <circle
        cx={C}
        cy={C}
        r={HUB_DISC_RADIUS - 7}
        fill="none"
        stroke={theme.emblem.pip}
        strokeOpacity={0.55}
        strokeWidth={2.5}
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
      <path
        d={LUCKY_GLYPH_PATHS[theme.emblem.glyph]}
        transform={`translate(${C - HUB_GLYPH_PX / 2} ${C - HUB_GLYPH_PX / 2}) scale(${glyphScale})`}
        fill={theme.emblem.ink}
      />
      <ellipse cx={C - 16} cy={C - 26} rx={34} ry={16} fill="#ffffff" fillOpacity={neon ? 0.08 : 0.16} />
    </svg>
  );
}

/** A lit tube: a soft static halo, the tube, and its hot core. Constant brightness; never animated. */
function NeonTube({ r, color, core }: { r: number; color: string; core: string }) {
  return (
    <>
      <circle cx={C} cy={C} r={r} fill="none" stroke={color} strokeOpacity={0.3} strokeWidth={10} />
      <circle cx={C} cy={C} r={r} fill="none" stroke={color} strokeWidth={3.5} />
      <circle cx={C} cy={C} r={r} fill="none" stroke={core} strokeOpacity={0.85} strokeWidth={1.2} />
    </>
  );
}

/** The pointer gem: the win colour, or the accent (the override when set) when the pointer is the win colour. */
export function luckyPointerGem(theme: LuckyTheme, accent: string | null | undefined): string {
  return theme.wheel.pointer.toLowerCase() === theme.win.toLowerCase() ? (accent ?? theme.accent) : theme.win;
}

/** The pointer body: a broad rounded wedge (big enough to read at phone scale), tip at y 63. */
const POINTER_BODY =
  "M 12 16 Q 12 4 24 4 L 104 4 Q 116 4 116 16 Q 116 25 109 32 L 69 60 Q 64 65 59 60 L 19 32 Q 12 25 12 16 Z";

/**
 * The top pointer: a finished wedge with a deep outline and a gem, pivoting near its top for the flicks. Its
 * tip stops at stage y ≈ 63, short of where slice labels end (radius 372, y = 68), so it never covers the
 * winner's label. Its gem is the win colour (the accent, or the style's override, when the pointer already is the
 * win colour).
 */
function WheelPointer({
  theme,
  accent,
  svgId,
  pointerRef,
}: {
  theme: LuckyTheme;
  /** The style's accent override (a sanitized #rrggbb), else the theme accent. */
  accent: string | null;
  svgId: string;
  pointerRef: RefObject<SVGSVGElement | null>;
}) {
  const fill = theme.wheel.pointer;
  const gem = luckyPointerGem(theme, accent);
  const neon = theme.finish.kind === "neon";
  return (
    <svg
      className="lucky-pointer"
      ref={pointerRef}
      viewBox={`0 0 ${POINTER_W} ${POINTER_H}`}
      width={POINTER_W}
      height={POINTER_H}
      style={{ left: G.centerX - POINTER_W / 2 }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${svgId}-ptr`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={mixHex(fill, "#ffffff", 0.55)} />
          <stop offset="0.45" stopColor={fill} />
          <stop offset="1" stopColor={mixHex(fill, "#000000", 0.38)} />
        </linearGradient>
        <radialGradient id={`${svgId}-gem`} cx="0.38" cy="0.32" r="0.7">
          <stop offset="0" stopColor={mixHex(gem, "#ffffff", 0.6)} />
          <stop offset="0.55" stopColor={gem} />
          <stop offset="1" stopColor={mixHex(gem, "#000000", 0.4)} />
        </radialGradient>
      </defs>
      <path d={POINTER_BODY} transform="translate(0 5)" fill="#000000" fillOpacity={0.4} />
      {neon ? (
        <path d={POINTER_BODY} fill="none" stroke={theme.finish.base} strokeOpacity={0.35} strokeWidth={10} />
      ) : null}
      <path d={POINTER_BODY} fill={`url(#${svgId}-ptr)`} />
      <path
        d={POINTER_BODY}
        fill="none"
        stroke={theme.finish.ink}
        strokeWidth={4}
        strokeLinejoin="round"
        strokeOpacity={0.9}
      />
      <path d="M 26 10 L 102 10" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={64} cy={23} r={12} fill={`url(#${svgId}-gem)`} stroke={theme.finish.ink} strokeWidth={2.5} />
      <circle cx={60} cy={19} r={3.5} fill="#ffffff" fillOpacity={0.8} />
    </svg>
  );
}
