"use client";

import type { Ref } from "react";
import { LUCKY_STAGE_SIZE } from "../constants";
import { fitPlateLabel, luckyPlateHeightPx } from "../geometry/wheel";
import type { LuckyGlyph } from "../themes";
import type { LuckyPlayItem, LuckyPlayMessage } from "../types";
import { luckyBottomStack } from "./Attribution";
import { LuckyGlyphIcon } from "./emblems";

/** The winning item, bound by id (never an index). */
export function luckyWinnerItem(play: Pick<LuckyPlayMessage, "items" | "winnerId">): LuckyPlayItem | null {
  return play.items.find((item) => item.id === play.winnerId) ?? null;
}

/** The plate kicker: the frame's rendered title (e.g. "Picked Card!", by the API), else the streamer's style title. */
export function luckyPlateTitle(play: Pick<LuckyPlayMessage, "strings" | "style">): string | null {
  return play.strings.plateTitle || play.style.title || null;
}

/**
 * The top of a plate placed under a card (it grows down): `preferredTop`, lifted just enough that the plate,
 * at the height its fitted winner label renders, ends above the bottom stack (`aboveBy`: the attribution pill
 * and "Next up"). A two-line label with "Next up" showing would otherwise run its lower frame under the pill.
 */
export function luckyPlateTopAbove(
  play: Pick<LuckyPlayMessage, "items" | "winnerId" | "strings" | "style">,
  preferredTop: number,
  withTitle = false,
): number {
  const label = fitPlateLabel(luckyWinnerItem(play)?.label ?? "");
  const bottomLimit = LUCKY_STAGE_SIZE - luckyBottomStack(play).aboveBy;
  return Math.min(preferredTop, Math.floor(bottomLimit - luckyPlateHeightPx(label, withTitle)));
}

export type ResultPlateProps = {
  play: LuckyPlayMessage;
  /** Stage px from the top (the plate grows down) or from the bottom (it grows up). Centred horizontally. */
  top?: number;
  bottom?: number;
  /** Show the kicker inside the plate (wheel designs). Card designs show it above the card instead. */
  withTitle?: boolean;
  /**
   * Show the odds chip (when `style.showOdds`). A design whose winning face already shows its odds on the
   * reveal (a card, a reel tile, a slice chip) passes false, so the same odds never show twice.
   */
  withOdds?: boolean;
  /** The theme glyph, drawn small at both ends of the plate as a static ornament. */
  glyph?: LuckyGlyph;
  /** The element the design animates (opacity + scale 0.9 → 1, §S3 reveal). */
  plateRef?: Ref<HTMLDivElement>;
};

/**
 * The on-stream result: the winner's label at 72 → 56 px over at most two lines (`fitPlateLabel`, never
 * under 56 px), an optional kicker, and the true profile odds chip when `style.showOdds` and the winning face
 * does not already show it. Static: the design fades it in once and it holds; nothing on it pulses.
 */
export function ResultPlate({
  play,
  top,
  bottom,
  withTitle = false,
  withOdds = true,
  glyph,
  plateRef,
}: ResultPlateProps) {
  const winner = luckyWinnerItem(play);
  const label = fitPlateLabel(winner?.label ?? "");
  const title = withTitle ? luckyPlateTitle(play) : null;
  const odds = withOdds && play.style.showOdds && winner?.oddsLabel ? winner.oddsLabel : null;
  return (
    <div className="lucky-anchor" style={top !== undefined ? { top } : { bottom: bottom ?? 0 }}>
      <div className="lucky-plate" ref={plateRef} data-grow={top !== undefined ? "down" : "up"}>
        {glyph ? (
          <LuckyGlyphIcon glyph={glyph} size={22} className="lucky-plate__ornament lucky-plate__ornament--start" />
        ) : null}
        {glyph ? (
          <LuckyGlyphIcon glyph={glyph} size={22} className="lucky-plate__ornament lucky-plate__ornament--end" />
        ) : null}
        {title ? <div className="lucky-plate__title">{title}</div> : null}
        {label.hidden ? null : (
          <div className="lucky-plate__label" style={{ fontSize: `${label.fontPx}px` }}>
            {label.text}
          </div>
        )}
        {odds ? <div className="lucky-plate__odds">{odds}</div> : null}
      </div>
    </div>
  );
}
