"use client";

import { useId, useMemo, useRef } from "react";
import { LUCKY_REEL_GEOMETRY } from "../../geometry/reel";
import type { LuckyTheme } from "../../themes";
import { LUCKY_TIMING, type LuckyWheelReelPlan } from "../../timeline";
import { Attribution, LUCKY_BY_HEIGHT, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { ResultPlate } from "../ResultPlate";
import { CardFace, luckyFacesLayout } from "../cards/CardFace";
import { type LuckyFrame, luckyPlayClock } from "../clock";
import { useLuckySound } from "../sound";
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
 * Wheel `reel` ("event reel", §S3): a strip of identical-colour event tiles slides under a static centre
 * marker on ONE ease-out-cubic `translateX` animation and stops on `play.winnerId`'s tile (the planner put it
 * at the index that keeps the peak ≤ 15 tiles/s and jittered the landing inside its inner 60%).
 * - Above 6 tiles/s a pre-rendered motion band cross-fades over the strip, covering the tiles AND the gaps
 *   between them, so nothing strobes at the marker.
 * - Settle: the strip dims to 0.7 while a copy of the winning tile, at its resting position, fades in with a
 *   win-colour frame. One 400 ms fade; it holds.
 * - The window is framed by finished rails (gold leaf, neon tubes or chrome, from the theme) and the marker
 *   is a pair of outlined wedges in the wheel pointer's colour, so it reads at phone scale.
 * - Deliberately not a CS case opening: no crates, no rarity colour ladder, a neutral marker.
 */

const R = LUCKY_REEL_GEOMETRY;
/** The reel window: the tiles plus 20 px of track above and below. */
const WINDOW_TOP = R.centerY - R.tileHeight / 2 - 20;
const WINDOW_HEIGHT = R.tileHeight + 40;
const TILE_INSET = (R.pitch - R.tileWidth) / 2;
/** The marker wedges (64 × 44 each) overlap the rails above and below the window. */
const MARKER_W = 64;
const MARKER_H = 44;
const MARKER_OVERHANG = 18;

export function WheelReel(props: LuckyDesignProps) {
  return props.plan.design === "reel" ? <WheelReelStage {...props} plan={props.plan} /> : null;
}

function WheelReelStage(props: LuckyDesignProps & { plan: LuckyWheelReelPlan }) {
  const { play, plan, theme, startedAtMs, reducedEffects, preempted, sound, onDone } = props;
  const reel = plan.reel;
  const svgId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const blurRef = useRef<HTMLDivElement>(null);
  const winRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => new Map(play.items.map((item) => [item.id, item])), [play.items]);
  const winner = byId.get(play.winnerId);
  // Tiles repeat ids, so a strip position is the identity (positions never reorder).
  const tiles = useMemo(
    () =>
      reel.tiles.map((id, position) => ({
        key: `tile-${position}`,
        item: byId.get(id),
        left: position * R.pitch + TILE_INSET,
      })),
    [reel.tiles, byId],
  );

  const tracks = useMemo<LuckyTrack[]>(() => {
    const settleMs = LUCKY_TIMING.reel.settleMs;
    const scroll: LuckyFrame[] = [
      { at: reel.scrollStartMs, transform: `translateX(${reel.startX}px)`, easing: reel.easing },
      { at: reel.scrollStartMs + reel.scrollMs, transform: `translateX(${reel.endX}px)` },
    ];
    const blur: LuckyFrame[] = reel.blur.map((frame) => ({
      at: reel.scrollStartMs + frame.offset * reel.scrollMs,
      opacity: frame.opacity,
    }));
    return [
      { target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) },
      { target: luckyRefTarget(stripRef), frames: scroll },
      { target: luckyRefTarget(stripRef), frames: luckyFadeFrames(plan.landMs, settleMs, 1, 0.7) },
      { target: luckyRefTarget(blurRef), frames: blur },
      { target: luckyRefTarget(winRef), frames: luckyFadeFrames(plan.landMs, settleMs) },
      { target: luckyRefTarget(plateRef), frames: luckyRevealFrames(plan.landMs + LUCKY_TIMING.plateDelayMs) },
    ];
  }, [plan, reel]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const showOdds = play.style.showOdds;
  // One face layout for the whole strip: every tile's focal point sits at the same height.
  const layout = useMemo(() => luckyFacesLayout(play.items, "reel", showOdds), [play.items, showOdds]);

  return (
    <div className="lucky-design lucky-design--reel" ref={rootRef}>
      <div className="lucky-reel" style={{ top: WINDOW_TOP, height: WINDOW_HEIGHT }}>
        <div className="lucky-reel__track" />
        <span className="lucky-reel__rail lucky-reel__rail--top" />
        <span className="lucky-reel__rail lucky-reel__rail--bottom" />
        <div
          className="lucky-reel__strip"
          ref={stripRef}
          style={{ width: reel.tiles.length * R.pitch, transform: `translateX(${reel.startX}px)` }}
        >
          {tiles.map((tile) =>
            tile.item ? (
              <div key={tile.key} className="lucky-reel__tile" style={{ left: tile.left }}>
                <CardFace
                  item={tile.item}
                  variant="reel"
                  showOdds={showOdds}
                  glyph={theme.emblem.glyph}
                  focalPx={layout.focalPx}
                  captionPx={layout.captionPx}
                />
              </div>
            ) : null,
          )}
        </div>
        {reducedEffects ? null : <div className="lucky-reel__blur" ref={blurRef} />}
        {winner ? (
          <div
            className="lucky-reel__win"
            ref={winRef}
            style={{ left: reel.endX + reel.winnerIndex * R.pitch + TILE_INSET }}
          >
            <span className="lucky-reel__win-glow lucky-glow" />
            <CardFace
              item={winner}
              variant="reel"
              showOdds={showOdds}
              glyph={theme.emblem.glyph}
              focalPx={layout.focalPx}
              captionPx={layout.captionPx}
            />
          </div>
        ) : null}
      </div>
      <div
        className="lucky-reel__marker"
        style={{
          left: R.markerX - MARKER_W / 2,
          width: MARKER_W,
          top: WINDOW_TOP - MARKER_OVERHANG,
          height: WINDOW_HEIGHT + MARKER_OVERHANG * 2,
        }}
      >
        <ReelMarker theme={theme} svgId={svgId} side="top" />
        <ReelMarker theme={theme} svgId={svgId} side="bottom" />
      </div>
      {/* The winning tile shows its own odds chip, so the plate does not repeat it. */}
      <ResultPlate
        play={play}
        top={WINDOW_TOP + WINDOW_HEIGHT + 56}
        withTitle
        withOdds={false}
        glyph={theme.emblem.glyph}
        plateRef={plateRef}
      />
      {/* The pill heads the reel ("Spun by …" then it spins); the plate lands under it. */}
      <Attribution play={play} top={WINDOW_TOP - 16 - 24 - LUCKY_BY_HEIGHT} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}

/** One marker wedge (the bottom one is the top one flipped): finished fill, deep outline, a top highlight. */
function ReelMarker({ theme, svgId, side }: { theme: LuckyTheme; svgId: string; side: "top" | "bottom" }) {
  const body = "M 6 8 Q 6 3 11 3 L 53 3 Q 58 3 58 8 Q 58 12 55 15 L 35 39 Q 32 43 29 39 L 9 15 Q 6 12 6 8 Z";
  const gradient = `${svgId}-mark`;
  return (
    <svg
      className={`lucky-reel__notch lucky-reel__notch--${side}`}
      viewBox={`0 0 ${MARKER_W} ${MARKER_H}`}
      width={MARKER_W}
      height={MARKER_H}
      aria-hidden="true"
    >
      {side === "top" ? (
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={theme.finish.highlight} />
            <stop offset="0.5" stopColor={theme.wheel.pointer} />
            <stop offset="1" stopColor={theme.finish.kind === "neon" ? theme.finish.base : theme.finish.shadow} />
          </linearGradient>
        </defs>
      ) : null}
      <path d={body} transform="translate(0 4)" fill="#000000" fillOpacity={0.35} />
      <path d={body} fill={`url(#${gradient})`} />
      <path
        d={body}
        fill="none"
        stroke={theme.finish.ink}
        strokeWidth={3.5}
        strokeLinejoin="round"
        strokeOpacity={0.9}
      />
      <path d="M 15 8 L 49 8" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}
