"use client";

import type { CSSProperties } from "react";
import type { LuckyGlyph } from "../themes";

/**
 * The themes' emblems as plain SVG paths (no emoji, no icon font: OBS renders them identically everywhere),
 * drawn in a 100 × 100 box with `currentColor`. They appear on the wheel hub, in the card medallions when a
 * label has no initial, and as the cards' corner pips. Static: nothing here animates.
 */

/** An n-point star centred in the 100 box. */
function starPath(points: number, outer: number, inner: number): string {
  const corners: string[] = [];
  for (let index = 0; index < points * 2; index++) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (Math.PI * index) / points - Math.PI / 2;
    corners.push(`${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return `M ${corners.join(" L ")} Z`;
}

export const LUCKY_GLYPH_PATHS: Readonly<Record<LuckyGlyph, string>> = {
  /** Midnight Gold: an eight-point compass star. */
  star: starPath(8, 48, 21),
  /** Neon Arcade: a lightning bolt. */
  bolt: "M 60 2 L 16 56 L 44 56 L 34 98 L 84 38 L 55 38 L 68 2 Z",
  /** Clean Glass: a four-point sparkle. */
  spark: "M 50 0 C 54 34 66 46 100 50 C 66 54 54 66 50 100 C 46 66 34 54 0 50 C 34 46 46 34 50 0 Z",
};

/** A theme glyph as an inline SVG filled with `currentColor`. */
export function LuckyGlyphIcon({
  glyph,
  size,
  className,
  style,
}: {
  glyph: LuckyGlyph;
  size: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <path d={LUCKY_GLYPH_PATHS[glyph]} fill="currentColor" />
    </svg>
  );
}

/**
 * The medallion's monogram: the label's first letter, upper-cased. Digits, symbols and emoji give null, and
 * the medallion shows the theme glyph instead (a "1" or a pictograph reads as a value, not an initial).
 */
export function luckyMonogram(label: string): string | null {
  for (const char of Array.from(label.trim())) {
    if (/\p{L}/u.test(char)) return char.toLocaleUpperCase();
    if (!/\s/.test(char)) return null;
  }
  return null;
}

/** Below this the monogram would fall under the 32 px on-stream minimum: the medallion carries the glyph. */
export const LUCKY_MEDALLION_MONOGRAM_MIN_PX = 68;
/** The monogram's size as a share of the medallion's diameter. */
const MONOGRAM_SCALE = 0.5;

/**
 * The card-face focal point for an entry without art: a finished ring (gold leaf, neon tubes or silver,
 * from the theme's `finish`), a bead ring in the pip colour, and an inner disc carrying the label's initial
 * or the theme glyph. Pure CSS gradients, no ids, so any number of cards can render it.
 */
export function LuckyMedallion({ label, glyph, size }: { label: string; glyph: LuckyGlyph; size: number }) {
  const monogram = size >= LUCKY_MEDALLION_MONOGRAM_MIN_PX ? luckyMonogram(label) : null;
  return (
    <div className="lucky-medal" style={{ width: size, height: size }}>
      <span className="lucky-medal__disc" />
      <span className="lucky-medal__beads" />
      {monogram ? (
        <span className="lucky-medal__mono" style={{ fontSize: `${Math.round(size * MONOGRAM_SCALE)}px` }}>
          {monogram}
        </span>
      ) : (
        <LuckyGlyphIcon glyph={glyph} size={Math.round(size * 0.46)} className="lucky-medal__glyph" />
      )}
    </div>
  );
}
