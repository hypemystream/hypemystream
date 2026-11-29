"use client";

import { useId, useMemo, useRef } from "react";
import {
  LUCKY_CAROUSEL_GEOMETRY,
  carouselRowTop,
  carouselStripHeight,
  fitCarouselLabel,
} from "../../geometry/carousel";
import type { LuckyLabelFit } from "../../geometry/text";
import { sanitizeLuckyImageUrl } from "../../play";
import type { LuckyGlyph, LuckyTheme } from "../../themes";
import { LUCKY_EASING, type LuckyWheelCarouselPlan } from "../../timeline";
import type { LuckyPlayItem } from "../../types";
import { Attribution, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { luckyPlateTitle } from "../ResultPlate";
import { type LuckyFrame, luckyPlayClock } from "../clock";
import { LuckyMedallion } from "../emblems";
import { useLuckySound } from "../sound";
import {
  type LuckyTrack,
  luckyFadeFrames,
  luckyRefTarget,
  luckyRootFrames,
  useLuckyLifecycle,
  useLuckyTracks,
} from "../useWaapi";

/**
 * Wheel `carousel` ("Vertical reel"): a column of wide event rows fills the stage from top to bottom and
 * scrolls DOWN through a framed window on ONE ease-out-cubic `translateY` animation, slowing until
 * `play.winnerId`'s row sits in the window.
 * - The column fades out at the top and bottom edges (a static mask), so rows glide in and out softly.
 * - Above 5 rows/s a pre-rendered motion band cross-fades over the column, covering the rows and the gaps
 *   between them, so nothing strobes in the window.
 * - Settle: the column dims to 0.4 while a copy of the winning row, in the window, fades in with a win-colour
 *   frame and lifts to 1.08×. One fade; it holds. The row is the result (no separate plate).
 * - Reduced motion: no scroll at all. The column waits hidden and fades in already on the winner just before
 *   the land moment, so the result arrives as one quick fade.
 */

const G = LUCKY_CAROUSEL_GEOMETRY;
const ROW_LEFT = G.centerX - G.rowWidth / 2;
const WINDOW_PAD_X = 22;
const WINDOW_PAD_Y = 14;
const WINDOW_W = G.rowWidth + WINDOW_PAD_X * 2;
const WINDOW_H = G.rowHeight + WINDOW_PAD_Y * 2;
const WINDOW_TOP = G.markerY - WINDOW_H / 2;
const WINDOW_LEFT = G.centerX - WINDOW_W / 2;
/** The side markers (wedges pointing in at the window). */
const MARKER_W = 44;
const MARKER_H = 64;
/** The quick fade the reduced-motion column uses, ending at the land moment. */
const REDUCED_FADE_MS = 320;

export function WheelCarousel(props: LuckyDesignProps) {
  return props.plan.design === "carousel" ? <WheelCarouselStage {...props} plan={props.plan} /> : null;
}

function WheelCarouselStage(props: LuckyDesignProps & { plan: LuckyWheelCarouselPlan }) {
  const { play, plan, theme, startedAtMs, reducedEffects, preempted, sound, onDone } = props;
  const c = plan.carousel;
  const svgId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const blurRef = useRef<HTMLDivElement>(null);
  const winRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => new Map(play.items.map((item) => [item.id, item])), [play.items]);
  const winner = byId.get(play.winnerId);
  const count = c.rows.length;
  // Rows repeat ids, so a strip position is the identity (positions never reorder).
  const rows = useMemo(
    () => c.rows.map((id, index) => ({ key: `row-${index}`, item: byId.get(id), top: carouselRowTop(index, count) })),
    [c.rows, byId, count],
  );

  const showOdds = play.style.showOdds && play.items.some((item) => Boolean(item.oddsLabel));
  // One fit per label for the whole column, so every row of the same entry looks the same.
  const fits = useMemo(() => {
    const map = new Map<string, LuckyLabelFit>();
    for (const item of play.items) map.set(item.id, fitCarouselLabel(item.label, showOdds));
    return map;
  }, [play.items, showOdds]);

  const tracks = useMemo<LuckyTrack[]>(() => {
    const endMs = c.scrollStartMs + c.scrollMs;
    const scroll: LuckyFrame[] = reducedEffects
      ? [{ at: 0, transform: `translateY(${c.endY}px)` }]
      : [
          { at: c.scrollStartMs, transform: `translateY(${c.startY}px)`, easing: c.easing },
          { at: endMs, transform: `translateY(${c.endY}px)` },
        ];
    const column: LuckyFrame[] = reducedEffects
      ? [
          { at: 0, opacity: 0 },
          { at: plan.landMs - REDUCED_FADE_MS, opacity: 0, easing: LUCKY_EASING.fade },
          { at: plan.landMs, opacity: 1 },
          { at: plan.landMs, opacity: 1, easing: LUCKY_EASING.fade },
          { at: plan.landMs + c.settleMs, opacity: 0.4 },
        ]
      : [
          { at: plan.landMs, opacity: 1, easing: LUCKY_EASING.fade },
          { at: plan.landMs + c.settleMs, opacity: 0.4 },
        ];
    const blur: LuckyFrame[] = c.blur.map((frame) => ({
      at: c.scrollStartMs + frame.offset * c.scrollMs,
      opacity: frame.opacity,
    }));
    const win: LuckyFrame[] = [
      { at: plan.landMs, opacity: 0, transform: "scale(1)", easing: LUCKY_EASING.standard },
      { at: plan.landMs + c.settleMs, opacity: 1, transform: "scale(1.08)" },
    ];
    return [
      { target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) },
      { target: luckyRefTarget(stripRef), frames: scroll },
      { target: luckyRefTarget(columnRef), frames: column },
      { target: luckyRefTarget(blurRef), frames: blur },
      { target: luckyRefTarget(winRef), frames: win },
      { target: luckyRefTarget(titleRef), frames: luckyFadeFrames(plan.landMs, c.settleMs) },
    ];
  }, [plan, c, reducedEffects]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const title = luckyPlateTitle(play);
  const glyph = theme.emblem.glyph;

  return (
    <div className="lucky-design lucky-design--carousel" ref={rootRef}>
      <div className="lucky-carousel" style={{ left: ROW_LEFT - 40, width: G.rowWidth + 80 }}>
        <div className="lucky-carousel__track" />
        <span className="lucky-carousel__rail lucky-carousel__rail--left" />
        <span className="lucky-carousel__rail lucky-carousel__rail--right" />
        <div className="lucky-carousel__column" ref={columnRef}>
          <div
            className="lucky-carousel__strip"
            ref={stripRef}
            style={{ height: carouselStripHeight(count), transform: `translateY(${c.startY}px)` }}
          >
            {rows.map((row) =>
              row.item ? (
                <div key={row.key} className="lucky-carousel__row" style={{ top: row.top }}>
                  <CarouselRow item={row.item} fit={fits.get(row.item.id)} showOdds={showOdds} glyph={glyph} />
                </div>
              ) : null,
            )}
          </div>
        </div>
        {reducedEffects ? null : <div className="lucky-carousel__blur" ref={blurRef} />}
      </div>
      <div
        className="lucky-carousel__window"
        style={{ left: WINDOW_LEFT, top: WINDOW_TOP, width: WINDOW_W, height: WINDOW_H }}
      >
        <span className="lucky-carousel__window-glow lucky-glow" />
      </div>
      <CarouselMarker theme={theme} svgId={svgId} side="left" />
      <CarouselMarker theme={theme} svgId={svgId} side="right" />
      {winner ? (
        <div
          className="lucky-carousel__win"
          ref={winRef}
          style={{ left: ROW_LEFT, top: G.markerY - G.rowHeight / 2, width: G.rowWidth, height: G.rowHeight }}
        >
          <span className="lucky-carousel__win-glow lucky-glow" />
          <CarouselRow item={winner} fit={fits.get(winner.id)} showOdds={showOdds} glyph={glyph} />
        </div>
      ) : null}
      {title ? (
        <div className="lucky-anchor" style={{ top: WINDOW_TOP - 112 }}>
          <div className="lucky-title lucky-carousel__title" ref={titleRef}>
            {title}
          </div>
        </div>
      ) : null}
      <Attribution play={play} bottom={stack.byBottom} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}

/** One row: the entry's art (or a theme medallion) on the left, its name, and the odds chip on the right. */
function CarouselRow({
  item,
  fit,
  showOdds,
  glyph,
}: {
  item: Pick<LuckyPlayItem, "label" | "oddsLabel" | "imageUrl">;
  fit: LuckyLabelFit | undefined;
  showOdds: boolean;
  glyph: LuckyGlyph;
}) {
  const label = fit ?? fitCarouselLabel(item.label, showOdds);
  const imageUrl = sanitizeLuckyImageUrl(item.imageUrl);
  const odds = showOdds && item.oddsLabel ? item.oddsLabel : null;
  return (
    <div className="lucky-row">
      <span className="lucky-face__sheen" />
      {imageUrl ? (
        <div className="lucky-face__window lucky-row__art" style={{ width: G.focalPx, height: G.focalPx }}>
          <img className="lucky-face__art" src={imageUrl} alt="" referrerPolicy="no-referrer" />
        </div>
      ) : (
        <LuckyMedallion label={item.label} glyph={glyph} size={G.focalPx} />
      )}
      <div className="lucky-row__label">
        {label.hidden ? null : (
          <span className="lucky-row__text" style={{ fontSize: `${label.fontPx}px` }}>
            {label.text}
          </span>
        )}
      </div>
      {odds ? <span className="lucky-row__odds">{odds}</span> : null}
    </div>
  );
}

/** A wedge pointing in at the window from one side (the reel marker's shape, turned on its side). */
function CarouselMarker({ theme, svgId, side }: { theme: LuckyTheme; svgId: string; side: "left" | "right" }) {
  const body = "M 8 6 Q 3 6 3 11 L 3 53 Q 3 58 8 58 Q 12 58 15 55 L 39 35 Q 43 32 39 29 L 15 9 Q 12 6 8 6 Z";
  const gradient = `${svgId}-carousel-mark`;
  const left = side === "left" ? WINDOW_LEFT - MARKER_W + 10 : WINDOW_LEFT + WINDOW_W - 10;
  return (
    <svg
      className={`lucky-carousel__marker lucky-carousel__marker--${side}`}
      viewBox={`0 0 ${MARKER_W} ${MARKER_H}`}
      width={MARKER_W}
      height={MARKER_H}
      style={{ left, top: G.markerY - MARKER_H / 2 }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${gradient}-${side}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={theme.finish.highlight} />
          <stop offset="0.5" stopColor={theme.wheel.pointer} />
          <stop offset="1" stopColor={theme.finish.kind === "neon" ? theme.finish.base : theme.finish.shadow} />
        </linearGradient>
      </defs>
      <path d={body} transform="translate(0 3)" fill="#000000" fillOpacity={0.35} />
      <path d={body} fill={`url(#${gradient}-${side})`} />
      <path
        d={body}
        fill="none"
        stroke={theme.finish.ink}
        strokeWidth={3.5}
        strokeLinejoin="round"
        strokeOpacity={0.9}
      />
    </svg>
  );
}
