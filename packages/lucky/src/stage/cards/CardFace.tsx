"use client";

import { useState } from "react";
import { LUCKY_CARD_GEOMETRY, fitCardLabel, luckyFaceLabelBox } from "../../geometry/grid";
import { LUCKY_REEL_GEOMETRY, fitReelLabel, luckyReelLabelBox } from "../../geometry/reel";
import { LUCKY_LINE_HEIGHT, type LuckyLabelFit, fitLuckyLabel } from "../../geometry/text";
import { sanitizeLuckyImageUrl } from "../../play";
import type { LuckyGlyph, LuckyTheme } from "../../themes";
import type { LuckyPlayItem } from "../../types";
import { LUCKY_GLYPH_PATHS, LuckyGlyphIcon, LuckyMedallion } from "../emblems";

/**
 * The shared face of a card (Spotlight, Top Card) and of a reel tile: the owner's Card-Game card (5:7, big
 * icon area over the name, diagonal surface gradient, framed) rebuilt as data-driven React with no innerHTML
 * and no emoji. The focal point is the entry's art in a framed window when it has a vetted image URL, else a
 * theme medallion carrying the label's initial (or the theme glyph). A finished frame (gold leaf / neon /
 * silver), a static foil sheen and four corner pips make every face a card, not a text tile. Every face of
 * a kind is the same colour (no per-card luminance ladder), so a strip or grid of faces never strobes.
 */

export type CardFaceVariant = "spotlight" | "topcard" | "reel" | "tile";

/**
 * Face box and focal-point budget per variant (stage px). `padY` and `border` come from the geometry that
 * LUCKY_STAGE_CSS writes into .lucky-face and its data-variant rules, so this budget is the rendered box.
 */
const FACE_BOX: Readonly<
  Record<
    CardFaceVariant,
    { width: number; height: number; padY: number; border: number; focalMax: number; pip: number }
  >
> = {
  spotlight: {
    width: LUCKY_CARD_GEOMETRY.spotlight.width,
    height: LUCKY_CARD_GEOMETRY.spotlight.height,
    padY: LUCKY_CARD_GEOMETRY.spotlight.padY,
    border: LUCKY_CARD_GEOMETRY.spotlight.border,
    focalMax: 112,
    pip: 18,
  },
  topcard: {
    width: LUCKY_CARD_GEOMETRY.topcard.width,
    height: LUCKY_CARD_GEOMETRY.topcard.height,
    padY: LUCKY_CARD_GEOMETRY.topcard.padY,
    border: LUCKY_CARD_GEOMETRY.topcard.border,
    focalMax: 148,
    pip: 22,
  },
  tile: {
    width: LUCKY_CARD_GEOMETRY.tile.width,
    height: LUCKY_CARD_GEOMETRY.tile.height,
    padY: LUCKY_CARD_GEOMETRY.tile.padY,
    border: LUCKY_CARD_GEOMETRY.tile.border,
    focalMax: 72,
    pip: 14,
  },
  reel: {
    width: LUCKY_REEL_GEOMETRY.tileWidth,
    height: LUCKY_REEL_GEOMETRY.tileHeight,
    padY: LUCKY_REEL_GEOMETRY.padY,
    border: LUCKY_REEL_GEOMETRY.border,
    focalMax: 96,
    pip: 14,
  },
};
/** The face label's rendered line height (.lucky-face__label). */
const FACE_LABEL_LINE_HEIGHT = 1.12;
/** The odds chip: 32 px at line-height 1.15, its 2 px border and its margins (.lucky-face__odds). */
const ODDS_BLOCK_PX = 52;
/** The gap between the focal point and the label, plus a little air so the chip never crowds the label. */
const FOCAL_GAP_PX = 16;
/** Under this the focal point is dropped: the label always wins the space. */
const FOCAL_MIN_PX = 44;
/**
 * The focal point a strip or grid keeps when its labels compete for space: big enough for the monogram
 * (≥ LUCKY_MEDALLION_MONOGRAM_MIN_PX). The few labels that then need more room refit (smaller or ellipsized).
 */
const FOCAL_FLOOR_PX: Readonly<Record<CardFaceVariant, number>> = {
  spotlight: 72,
  topcard: 104,
  reel: 68,
  tile: 0,
};

export function luckyFaceLabel(label: string, variant: CardFaceVariant): LuckyLabelFit {
  return variant === "reel" ? fitReelLabel(label) : fitCardLabel(label, variant);
}

/**
 * The focal point's size (medallion diameter or art window side) for a face: whatever height the label and
 * the odds chip leave, capped per variant; 0 when that is under FOCAL_MIN_PX.
 */
export function luckyFaceFocalPx(label: LuckyLabelFit, variant: CardFaceVariant, withOdds: boolean): number {
  const box = FACE_BOX[variant];
  const labelPx = label.hidden ? 0 : label.lines * label.fontPx * LUCKY_LINE_HEIGHT;
  const inner = box.height - 2 * (box.padY + box.border);
  const free = inner - labelPx - (withOdds ? ODDS_BLOCK_PX : 0) - FOCAL_GAP_PX;
  const size = Math.floor(Math.min(focalCapPx(variant), free));
  return size >= FOCAL_MIN_PX ? size : 0;
}

function focalCapPx(variant: CardFaceVariant): number {
  const box = FACE_BOX[variant];
  return Math.min(box.focalMax, box.width - 2 * (box.pip + 16));
}

/**
 * One focal size for every face of a play (a reel strip or a Spotlight grid), so the faces match: the
 * largest that every label leaves room for, but never under the variant's floor.
 */
export function luckyFacesFocalPx(
  items: readonly Pick<LuckyPlayItem, "label" | "oddsLabel">[],
  variant: CardFaceVariant,
  showOdds: boolean,
): number {
  let size = focalCapPx(variant);
  for (const item of items) {
    const label = luckyFaceLabel(item.label, variant);
    size = Math.min(size, luckyFaceFocalPx(label, variant, showOdds && Boolean(item.oddsLabel)));
  }
  return Math.max(size, Math.min(FOCAL_FLOOR_PX[variant], focalCapPx(variant)));
}

/**
 * A face label under a given focal size: its usual fit when that fits beside the focal point, else refit
 * into the height that is left (a smaller size or fewer lines, never under 32 px; ellipsized past that).
 */
export function luckyFaceLabelFor(
  label: string,
  variant: CardFaceVariant,
  focalPx: number,
  withOdds: boolean,
): LuckyLabelFit {
  const fit = luckyFaceLabel(label, variant);
  const box = FACE_BOX[variant];
  const room =
    box.height -
    2 * (box.padY + box.border) -
    (withOdds ? ODDS_BLOCK_PX : 0) -
    (focalPx > 0 ? focalPx + FOCAL_GAP_PX : 0);
  if (fit.hidden || fit.lines * fit.fontPx * LUCKY_LINE_HEIGHT <= room) return fit;
  return fitLuckyLabel(
    label,
    variant === "reel" ? luckyReelLabelBox(room) : luckyFaceLabelBox(LUCKY_CARD_GEOMETRY[variant], room),
  );
}

/** The height a face label renders at (0 when hidden): the caption block it needs. */
export function luckyFaceCaptionPx(label: LuckyLabelFit): number {
  return label.hidden ? 0 : Math.ceil(label.lines * label.fontPx * FACE_LABEL_LINE_HEIGHT);
}

/**
 * One layout for every face of a play (a reel strip, a Spotlight grid and its reveal copy): the shared focal
 * size (luckyFacesFocalPx) and the tallest caption any label needs beside it. Every face then stacks the same
 * focal point over the same caption block, so the art windows and medallions line up across the strip or
 * grid whatever each label's line count, and each label is centred in its block.
 */
export function luckyFacesLayout(
  items: readonly Pick<LuckyPlayItem, "label" | "oddsLabel">[],
  variant: CardFaceVariant,
  showOdds: boolean,
): { focalPx: number; captionPx: number } {
  const focalPx = luckyFacesFocalPx(items, variant, showOdds);
  let captionPx = 0;
  for (const item of items) {
    const label = luckyFaceLabelFor(item.label, variant, focalPx, showOdds && Boolean(item.oddsLabel));
    captionPx = Math.max(captionPx, luckyFaceCaptionPx(label));
  }
  return { focalPx, captionPx };
}

const PIP_CORNERS = ["tl", "tr", "bl", "br"] as const;

export function CardFace({
  item,
  variant,
  showOdds,
  glyph,
  focalPx,
  captionPx,
}: {
  item: Pick<LuckyPlayItem, "label" | "oddsLabel" | "imageUrl">;
  variant: CardFaceVariant;
  showOdds: boolean;
  glyph: LuckyGlyph;
  /** One focal size for every face of the play (luckyFacesLayout); default: sized for this face alone. */
  focalPx?: number;
  /** The play's caption block height (luckyFacesLayout), so focal points line up; default: the label's own. */
  captionPx?: number;
}) {
  const imageUrl = sanitizeLuckyImageUrl(item.imageUrl);
  const odds = showOdds && item.oddsLabel ? item.oddsLabel : null;
  const own = luckyFaceLabel(item.label, variant);
  const focal = focalPx ?? luckyFaceFocalPx(own, variant, odds !== null);
  const label = focalPx === undefined ? own : luckyFaceLabelFor(item.label, variant, focal, odds !== null);
  const pip = FACE_BOX[variant].pip;
  return (
    <div className="lucky-face" data-variant={variant} data-art={imageUrl ? "true" : undefined}>
      <span className="lucky-face__sheen" />
      <span className="lucky-face__frame" />
      {PIP_CORNERS.map((corner) => (
        <LuckyGlyphIcon
          key={corner}
          glyph={glyph}
          size={pip}
          className={`lucky-face__pip lucky-face__pip--${corner}`}
        />
      ))}
      <div className="lucky-face__body">
        {focal > 0 && imageUrl ? (
          <FaceArt key={imageUrl} url={imageUrl} label={item.label} glyph={glyph} size={focal} />
        ) : focal > 0 ? (
          <LuckyMedallion label={item.label} glyph={glyph} size={focal} />
        ) : null}
        <div className="lucky-face__caption" style={captionPx ? { minHeight: captionPx } : undefined}>
          {label.hidden ? null : (
            <div className="lucky-face__label" style={{ fontSize: `${label.fontPx}px` }}>
              {label.text}
            </div>
          )}
        </div>
      </div>
      {odds ? <div className="lucky-face__odds">{odds}</div> : null}
    </div>
  );
}

/**
 * The entry's art in a framed window. Art that fails to load (offline, a moved file, a relative path served
 * from another origin) falls back to the medallion, so a face never shows an empty frame.
 */
function FaceArt({ url, label, glyph, size }: { url: string; label: string; glyph: LuckyGlyph; size: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <LuckyMedallion label={label} glyph={glyph} size={size} />;
  return (
    <div className="lucky-face__window" style={{ width: size, height: size }}>
      <img className="lucky-face__art" src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </div>
  );
}

/**
 * The face-down back: identical on every card (a face-down cut never changes luminance). A low-contrast
 * theme motif in `cardBack.ink` (Midnight Gold: a sunburst; Neon Arcade: a lit grid; Clean Glass: frosted
 * rings), an inner frame and a centre emblem in the theme's finish. A 100 × 140 drawing (the 5:7 card).
 */
export function CardBack({ theme, square = false }: { theme: LuckyTheme; square?: boolean }) {
  const h = square ? 100 : 140;
  return (
    <div className="lucky-back" data-pattern={theme.cardBack.pattern}>
      <svg
        className="lucky-back__art"
        viewBox={`0 0 100 ${h}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        focusable="false"
      >
        <CardBackMotif theme={theme} h={h} />
      </svg>
    </div>
  );
}

/** 32 alternating wedges around the card centre (y = `cy`), long enough to reach every corner. */
function sunburstPath(cy: number): string {
  const rays = 32;
  const parts: string[] = [];
  for (let index = 0; index < rays; index += 2) {
    const a = (2 * Math.PI * index) / rays;
    const b = (2 * Math.PI * (index + 1)) / rays;
    const point = (angle: number) =>
      `${(50 + 110 * Math.cos(angle)).toFixed(2)} ${(cy + 110 * Math.sin(angle)).toFixed(2)}`;
    parts.push(`M 50 ${cy} L ${point(a)} L ${point(b)} Z`);
  }
  return parts.join(" ");
}

/** A fine 8-unit grid over the whole card, `h` units tall (one path, so it costs one element). */
function gridPath(h: number): string {
  return [
    ...Array.from({ length: 13 }, (_, step) => `M ${2 + step * 8} 0 V ${h}`),
    // 18 rows for a 5:7 card (exactly the path it always drew), 13 for a square tile.
    ...Array.from({ length: Math.ceil(h / 8) }, (_, step) => `M 0 ${2 + step * 8} H 100`),
  ].join(" ");
}

/** The two back drawings (5:7 cards, square tiles), built once. */
const BACK_PATHS: Readonly<Record<number, { sunburst: string; grid: string }>> = {
  140: { sunburst: sunburstPath(70), grid: gridPath(140) },
  100: { sunburst: sunburstPath(50), grid: gridPath(100) },
};

/** Concentric frost rings around the card centre. */
const FROST_RADII = Array.from({ length: 9 }, (_, step) => 14 + step * 9);

/** Every glyph scaled into a `size` box centred on (cx, cy) of the back's drawing. */
function glyphAt(glyph: LuckyGlyph, cx: number, cy: number, size: number): { d: string; transform: string } {
  const scale = size / 100;
  return {
    d: LUCKY_GLYPH_PATHS[glyph],
    transform: `translate(${cx - size / 2} ${cy - size / 2}) scale(${scale})`,
  };
}

/** The corner pips of a back `h` units tall. */
function backCorners(h: number): readonly (readonly [number, number])[] {
  return [
    [16, 16],
    [84, 16],
    [16, h - 16],
    [84, h - 16],
  ];
}

/** The back's trim colours: its frame, the centre ring and the centre glyph, from the theme's finish. */
function backTrim(theme: LuckyTheme): { frame: string; ring: string; glyph: string } {
  switch (theme.finish.kind) {
    case "neon":
      return { frame: theme.finish.base, ring: theme.win, glyph: theme.emblem.ink };
    case "chrome":
      return { frame: theme.finish.shadow, ring: theme.finish.shadow, glyph: theme.emblem.pip };
    default:
      return { frame: theme.finish.base, ring: theme.finish.base, glyph: theme.emblem.pip };
  }
}

function CardBackMotif({ theme, h }: { theme: LuckyTheme; h: number }) {
  const ink = theme.cardBack.ink;
  const glyph = theme.emblem.glyph;
  const trim = backTrim(theme);
  const neon = theme.finish.kind === "neon";
  const cy = h / 2;
  const center = glyphAt(glyph, 50, cy, 17);
  const pattern = theme.cardBack.pattern;
  const paths = BACK_PATHS[h] ?? BACK_PATHS[140];
  return (
    <>
      {pattern === "sunburst" ? <path d={paths?.sunburst} fill={ink} opacity={0.9} /> : null}
      {pattern === "grid" ? <path d={paths?.grid} stroke={ink} strokeWidth={0.9} fill="none" /> : null}
      {pattern === "frost" ? (
        <g stroke={ink} strokeWidth={1.4} fill="none">
          {FROST_RADII.map((radius) => (
            <circle key={radius} cx={50} cy={cy} r={radius} />
          ))}
        </g>
      ) : null}
      {/* The inner frame: a finished line (with a soft static halo for neon tubes) and a fine pip-colour line. */}
      {neon ? (
        <rect
          x={7}
          y={7}
          width={86}
          height={h - 14}
          rx={7}
          fill="none"
          stroke={trim.frame}
          strokeOpacity={0.28}
          strokeWidth={4}
        />
      ) : null}
      <rect
        x={7}
        y={7}
        width={86}
        height={h - 14}
        rx={7}
        fill="none"
        stroke={trim.frame}
        strokeOpacity={0.8}
        strokeWidth={1.3}
      />
      <rect
        x={10.5}
        y={10.5}
        width={79}
        height={h - 21}
        rx={4.5}
        fill="none"
        stroke={theme.emblem.pip}
        strokeOpacity={0.35}
        strokeWidth={0.7}
      />
      {backCorners(h).map(([x, y]) => {
        const corner = glyphAt(glyph, x, y, 7);
        return (
          <path key={`${x}-${y}`} d={corner.d} transform={corner.transform} fill={theme.emblem.pip} opacity={0.7} />
        );
      })}
      {/* The centre emblem: a finished ring around the theme glyph. */}
      <circle cx={50} cy={cy} r={17} fill={theme.emblem.disc[1]} />
      {neon ? (
        <circle cx={50} cy={cy} r={17} fill="none" stroke={trim.ring} strokeOpacity={0.3} strokeWidth={5} />
      ) : null}
      <circle cx={50} cy={cy} r={17} fill="none" stroke={trim.ring} strokeWidth={1.6} />
      <circle
        cx={50}
        cy={cy}
        r={13.5}
        fill="none"
        stroke={theme.emblem.pip}
        strokeOpacity={0.45}
        strokeWidth={0.7}
        strokeDasharray="1.2 1.8"
      />
      <path d={center.d} transform={center.transform} fill={trim.glyph} />
    </>
  );
}

/** A two-sided card: `flipRef` is the element the design rotates (rotateY 180° = face down). Tiles get the square back. */
export function FlipCard({
  item,
  variant,
  showOdds,
  theme,
  focalPx,
  captionPx,
  flipRef,
}: {
  item: Pick<LuckyPlayItem, "label" | "oddsLabel" | "imageUrl">;
  variant: "spotlight" | "topcard" | "tile";
  showOdds: boolean;
  theme: LuckyTheme;
  focalPx?: number;
  captionPx?: number;
  flipRef?: (element: HTMLDivElement | null) => void;
}) {
  return (
    <div className="lucky-flip" ref={flipRef} style={{ transform: "perspective(1400px) rotateY(180deg)" }}>
      <div className="lucky-flip__side lucky-flip__side--front">
        <CardFace
          item={item}
          variant={variant}
          showOdds={showOdds}
          glyph={theme.emblem.glyph}
          focalPx={focalPx}
          captionPx={captionPx}
        />
      </div>
      <div className="lucky-flip__side lucky-flip__side--back">
        <CardBack theme={theme} square={variant === "tile"} />
      </div>
    </div>
  );
}
