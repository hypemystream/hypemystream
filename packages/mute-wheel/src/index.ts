import {
  MUTE_WHEEL_SYSTEM_FONTS,
  type MuteWheelFont,
  type MuteWheelStageSegment,
  type MuteWheelStyle,
  type MuteWheelTheme,
  isMuteWheelLuckyDesign,
} from "@hms/api-contract";
import { getLuckyTheme, luckyFontHref } from "@hms/lucky";

/**
 * @hms/mute-wheel — the Mute Wheel OBS widget's pure core (track maths, fonts). The React designs are in
 * "./stage" (the OBS page and the desktop preview render the same component). The config / frame contract and
 * the mute arithmetic live in @hms/api-contract (`mute-wheel.ts`), which desktop main imports as a value.
 */

/** A small seeded PRNG (mulberry32): every viewer of one spin draws the same decorative strip. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where the winner sits on a strip of `length` items (near the end, so the strip has room to run). */
export function trackWinnerIndex(length: number): number {
  return Math.max(0, length - 5);
}

/**
 * The strip a carousel / reel spin scrolls through: `length` segment indexes drawn by weight from the seed, with the
 * winner at `trackWinnerIndex(length)`. Zero-weight segments still appear (they are on the wheel, they just never win).
 */
export function buildMuteTrack(
  segments: readonly MuteWheelStageSegment[],
  winner: number,
  seed: number,
  length = 48,
): number[] {
  const rand = mulberry32(seed);
  const n = segments.length;
  const track: number[] = [];
  const winAt = trackWinnerIndex(length);
  for (let i = 0; i < length; i++) {
    if (i === winAt) {
      track.push(winner);
      continue;
    }
    let pick = Math.floor(rand() * n);
    // Avoid two identical neighbours so the motion reads as movement.
    if (n > 1 && track.length > 0 && pick === track[track.length - 1]) pick = (pick + 1) % n;
    track.push(pick);
  }
  return track;
}

/** A CSS font stack for a curated family, with a clean system fallback. */
export function muteWheelFontStack(font: MuteWheelFont): string {
  return `"${font}", "Inter", "Segoe UI", system-ui, sans-serif`;
}

/** The fonts.bunny.net stylesheet for a family (null for system fonts). Weights 400–800. */
export function muteWheelFontHref(font: MuteWheelFont): string | null {
  if (MUTE_WHEEL_SYSTEM_FONTS.includes(font)) return null;
  const slug = font.trim().toLowerCase().replace(/\s+/g, "-");
  return `https://fonts.bunny.net/css?family=${encodeURIComponent(slug)}:400,600,700,800`;
}

/**
 * The Lucky-look designs' segment fills: the theme's photosafe palette by position. The demute wheel walks the same
 * palette in reverse, so it reads differently at a glance without leaving the photosafe set.
 */
export function muteWheelLuckyPalette(theme: MuteWheelTheme, demute: boolean): readonly string[] {
  const palette = getLuckyTheme(theme).segmentPalette;
  return demute ? [...palette].reverse() : palette;
}

/** The display face Prime Time and Sticker Bomb are drawn in (part of their look, like a Lucky theme's fonts). */
export const MUTE_WHEEL_SHOW_FONT: MuteWheelFont = "Luckiest Guy";

/**
 * Every stylesheet the selected design needs: the Lucky theme's two faces for the Lucky-look designs, the show face
 * for Prime Time / Sticker Bomb, and the streamer's font for Mini Pill.
 */
export function muteWheelFontHrefs(style: Pick<MuteWheelStyle, "design" | "theme" | "font">): string[] {
  if (isMuteWheelLuckyDesign(style.design)) {
    const theme = getLuckyTheme(style.theme);
    return [
      ...new Set(
        [luckyFontHref(theme.font.display), luckyFontHref(theme.font.body)].filter((href): href is string => !!href),
      ),
    ];
  }
  const href = muteWheelFontHref(
    style.design === "prime-time" || style.design === "sticker-bomb" ? MUTE_WHEEL_SHOW_FONT : style.font,
  );
  return href ? [href] : [];
}

/**
 * The spin's easing as a function of progress t∈[0,1] → distance∈[0,1]: a long glide that settles softly
 * (no bounce, no overshoot — gentle motion only). Matches the reference's cubic-bezier(0.05, 0.7, 0.1, 1) feel.
 */
export function muteSpinEase(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 4;
}
