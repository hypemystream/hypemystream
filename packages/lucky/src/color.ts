/**
 * Colour math for the theme checks (photosafe luminance steps, text contrast, theme distinctness) and the
 * accent override. Accepts `#rrggbb` and `rgb()/rgba()`; anything else parses as null.
 */

export type LuckyRgba = { r: number; g: number; b: number; a: number };

const HEX6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const RGB_FN = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([01]|0?\.\d+)\s*)?\)$/i;

export function parseLuckyColor(color: string): LuckyRgba | null {
  const hex = HEX6.exec(color.trim());
  if (hex) {
    return {
      r: Number.parseInt(hex[1] as string, 16),
      g: Number.parseInt(hex[2] as string, 16),
      b: Number.parseInt(hex[3] as string, 16),
      a: 1,
    };
  }
  const fn = RGB_FN.exec(color.trim());
  if (!fn) return null;
  const [r, g, b] = [Number(fn[1]), Number(fn[2]), Number(fn[3])];
  if (r > 255 || g > 255 || b > 255) return null;
  return { r, g, b, a: fn[4] === undefined ? 1 : Number(fn[4]) };
}

/** Alpha of a colour (1 for hex; NaN when unparseable). */
export function colorAlpha(color: string): number {
  return parseLuckyColor(color)?.a ?? Number.NaN;
}

/** `rgba(r, g, b, alpha)` from `#rrggbb` (the accent override's glow). */
export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseLuckyColor(hex);
  if (!rgb) return `rgba(0, 0, 0, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function toLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance, 0 (black) .. 1 (white). NaN when unparseable. */
export function relativeLuminance(color: string): number {
  const rgb = parseLuckyColor(color);
  if (!rgb) return Number.NaN;
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

/**
 * True when changing from colour `a` to `b` is half of a WCAG 2.3.1 "general flash": a relative-luminance
 * change of 10% or more of the maximum where the darker colour is below 0.80. A change that is not one can
 * repeat (cards flipping face-up during a deal) without counting towards the 3-flashes-per-second limit.
 * Unparseable colours count as a flash.
 */
export function isLuckyFlashTransition(a: string, b: string): boolean {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (!Number.isFinite(la) || !Number.isFinite(lb)) return true;
  return Math.abs(la - lb) >= 0.1 && Math.min(la, lb) < 0.8;
}

/** WCAG contrast ratio, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** CIE L*a*b* (D65). */
export function toLab(color: string): [number, number, number] {
  const rgb = parseLuckyColor(color);
  if (!rgb) return [Number.NaN, Number.NaN, Number.NaN];
  const r = toLinear(rgb.r);
  const g = toLinear(rgb.g);
  const b = toLinear(rgb.b);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > (6 / 29) ** 3 ? Math.cbrt(t) : t / (3 * (6 / 29) ** 2) + 4 / 29);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** CIE76 ΔE: ~2.3 is a just-noticeable difference; 20+ reads as clearly different colours. */
export function deltaE76(a: string, b: string): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** HSL with hue in degrees and saturation/lightness 0..1. */
export function toHsl(color: string): [number, number, number] {
  const rgb = parseLuckyColor(color);
  if (!rgb) return [Number.NaN, Number.NaN, Number.NaN];
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

/** A saturated red (judged more strictly by flash guidelines): hue within 15° of red, saturation ≥ 0.6. */
export function isSaturatedRed(color: string): boolean {
  const [h, s, l] = toHsl(color);
  return (h <= 15 || h >= 345) && s >= 0.6 && l >= 0.2 && l <= 0.8;
}
