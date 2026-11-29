"use client";

import type { Ref } from "react";
import { sanitizeLuckyHttpsUrl } from "../play";
import type { LuckyPlayMessage } from "../types";
import { LUCKY_BY_HEIGHT } from "./stage-css";

export { LUCKY_BY_HEIGHT };

type Placement = { top?: number; bottom?: number };

function placementStyle({ top, bottom }: Placement) {
  return top !== undefined ? { top } : { bottom: bottom ?? 0 };
}

export type AttributionProps = Placement & {
  play: LuckyPlayMessage;
  /** The element the design animates. */
  pillRef?: Ref<HTMLDivElement>;
};

/**
 * "Spun by nick" / "Drawn by nick" (`play.strings.attribution`, rendered in the streamer's language by the API's
 * play route) with the viewer's avatar and, for gifts, the gift icon. Hidden when the streamer turned "Show who
 * triggered" off. Image URLs are re-checked here (https only): the frame came off the wire.
 */
export function Attribution({ play, top, bottom, pillRef }: AttributionProps) {
  const text = play.style.showAttribution ? play.strings.attribution : null;
  if (!text) return null;
  const who = play.attribution;
  const avatarUrl = sanitizeLuckyHttpsUrl(who?.avatarUrl);
  const giftUrl = sanitizeLuckyHttpsUrl(who?.giftImageUrl);
  const initial = who ? (Array.from(who.nickname.trim())[0] ?? "").toUpperCase() : "";
  return (
    <div className="lucky-anchor" style={placementStyle({ top, bottom })}>
      <div className="lucky-by" ref={pillRef}>
        {avatarUrl ? (
          <img className="lucky-by__avatar" src={avatarUrl} alt="" referrerPolicy="no-referrer" />
        ) : initial ? (
          <span className="lucky-by__avatar lucky-by__avatar--initial">{initial}</span>
        ) : null}
        <span className="lucky-by__text">{text}</span>
        {giftUrl ? <img className="lucky-by__gift" src={giftUrl} alt="" referrerPolicy="no-referrer" /> : null}
      </div>
    </div>
  );
}

export type UpNextProps = Placement & {
  play: LuckyPlayMessage;
  lineRef?: Ref<HTMLDivElement>;
};

/** "Next up: a, b +4" (rendered by the API's play route) when more plays wait. A neutral line: no call to action. */
export function UpNext({ play, top, bottom, lineRef }: UpNextProps) {
  if (!play.strings.upNext) return null;
  return (
    <div className="lucky-anchor" style={placementStyle({ top, bottom })}>
      <div className="lucky-next" ref={lineRef}>
        {play.strings.upNext}
      </div>
    </div>
  );
}

/**
 * The "Next up" line's height budget (stage px): 32 px at line-height 1.2, its padding and border (.lucky-next).
 * The attribution pill's height is LUCKY_BY_HEIGHT, derived from the box LUCKY_STAGE_CSS renders.
 */
const NEXT_HEIGHT = 52;
const GAP = 12;

/**
 * The bottom stack every design shares, as stage px from the bottom edge: "Next up" at the very bottom, the
 * attribution pill above it, and `aboveBy` for whatever sits on top (the wheel's result plate; a card design's
 * plate ends above it, luckyPlateTopAbove).
 */
export function luckyBottomStack(play: Pick<LuckyPlayMessage, "strings" | "style">): {
  nextBottom: number;
  byBottom: number;
  aboveBy: number;
} {
  const hasNext = Boolean(play.strings.upNext);
  const hasBy = Boolean(play.style.showAttribution && play.strings.attribution);
  const nextBottom = 12;
  const byBottom = hasNext ? nextBottom + NEXT_HEIGHT + GAP : 24;
  const aboveBy = hasBy ? byBottom + LUCKY_BY_HEIGHT + 16 : hasNext ? byBottom : 28;
  return { nextBottom, byBottom, aboveBy };
}
