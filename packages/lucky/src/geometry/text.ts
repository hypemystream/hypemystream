import { LUCKY_MIN_TEXT_PX } from "../constants";

/**
 * Label auto-fit for phone-scale legibility. A 1080 stage shows at about 0.36 scale on a phone, so on-stream
 * text never drops below LUCKY_MIN_TEXT_PX: a label that does not fit at the minimum is ellipsized instead.
 *
 * Measurement is an estimate (average glyph advance LUCKY_CHAR_WIDTH_EM × font size for the heavy display
 * fonts the themes use); the stage still line-clamps in CSS, so an underestimate costs an ellipsis, never
 * overflow. Pure: no DOM measurement, so main, the page and the tests agree.
 *
 * Widths are counted in "narrow units": one per character, except a full-width glyph (CJK, kana, Hangul,
 * full-width forms) or an emoji, which renders about 1 em wide and counts LUCKY_WIDE_CHAR_UNITS. The API
 * localizes command names into the streamer's language (Japanese included), so a label can be all wide glyphs.
 *
 * Words stay whole: a size counts as a fit only when every word sits on one line, so "Explosion" steps down to a
 * size that holds it instead of showing "Explosio / n" at the largest size. Only at minPx may a word break
 * (then the stage's `overflow-wrap: anywhere` breaks it too), and a spaceless run of full-width glyphs, which
 * has no word boundaries, may break at any size.
 */

export const LUCKY_CHAR_WIDTH_EM = 0.58;
export const LUCKY_LINE_HEIGHT = 1.15;
/**
 * Side padding of the stage's clipped text boxes (.lucky-face__label, .lucky-plate__label), each side, in em:
 * a slanted display face (Bangers) never loses its last glyph. The label fit takes it off the width it has.
 */
export const LUCKY_LABEL_SIDE_PAD_EM = 0.12;
/** A full-width glyph's advance (about 1 em) in narrow-character units. */
export const LUCKY_WIDE_CHAR_UNITS = 1 / LUCKY_CHAR_WIDTH_EM;

/** [first, last] code point ranges that render full width (East Asian Wide / Fullwidth, plus emoji). */
const WIDE_RANGES: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f], // Hangul Jamo
  [0x2e80, 0x303e], // CJK radicals, Kangxi, CJK symbols and punctuation
  [0x3041, 0x33ff], // Hiragana, Katakana, Bopomofo, Hangul compatibility Jamo, enclosed CJK, CJK compatibility
  [0x3400, 0x4dbf], // CJK extension A
  [0x4e00, 0x9fff], // CJK unified ideographs
  [0xa000, 0xa4cf], // Yi
  [0xac00, 0xd7a3], // Hangul syllables
  [0xf900, 0xfaff], // CJK compatibility ideographs
  [0xfe30, 0xfe4f], // CJK compatibility forms
  [0xff00, 0xff60], // Fullwidth forms (half-width katakana from U+FF61 stays narrow)
  [0xffe0, 0xffe6], // Fullwidth signs
  [0x1f300, 0x1f64f], // Pictographs, emoticons
  [0x1f900, 0x1f9ff], // Supplemental symbols and pictographs
  [0x20000, 0x3fffd], // CJK extensions B and later
];

/** One character's width in narrow units: 1, or LUCKY_WIDE_CHAR_UNITS for a full-width glyph or emoji. */
export function luckyCharUnits(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (code < 0x1100) return 1;
  for (const [first, last] of WIDE_RANGES) {
    if (code < first) return 1;
    if (code <= last) return LUCKY_WIDE_CHAR_UNITS;
  }
  return 1;
}

/** A string's estimated width in narrow units (its length for Latin text). */
export function luckyTextUnits(text: string): number {
  let units = 0;
  for (const char of text) units += luckyCharUnits(char);
  return units;
}

/**
 * The longest prefix of `text` that fits `maxUnits` (never splits a surrogate pair). With `ellipsis`, a cut
 * prefix keeps room for a trailing "…" (one unit) and ends with it.
 */
export function truncateLuckyText(text: string, maxUnits: number, ellipsis = false): string {
  if (luckyTextUnits(text) <= maxUnits) return text;
  const budget = ellipsis ? maxUnits - 1 : maxUnits;
  let kept = "";
  let units = 0;
  for (const char of text) {
    const next = units + luckyCharUnits(char);
    if (next > budget + 1e-9) break;
    kept += char;
    units = next;
  }
  return ellipsis ? `${kept.trimEnd()}…` : kept;
}

export type LuckyLabelFit = {
  /** The text to render (ellipsized when it did not fit at minPx); "" when hidden. */
  text: string;
  fontPx: number;
  /** Lines the text wraps to at fontPx (0 when hidden). */
  lines: number;
  truncated: boolean;
  hidden: boolean;
};

export type LuckyLabelBox = {
  /** The text box's width before `insetEm`. */
  widthPx: number;
  /** Width the text loses per px of font size (the label's own em-based side padding), e.g. 0.24 for 0.12em a side. */
  insetEm?: number;
  maxLines: number;
  maxPx: number;
  minPx?: number;
  /** Optional height limit; reduces maxLines at larger sizes. */
  heightPx?: number;
  stepPx?: number;
};

/**
 * Greedy word wrap at `charsPerLine` narrow units (long words, and runs of full-width glyphs with no spaces,
 * break). Each line holds at least one character.
 */
export function wrapLuckyLabel(label: string, charsPerLine: number): string[] {
  const width = Math.max(1, Math.floor(charsPerLine));
  const lines: string[] = [];
  let current = "";
  for (const word of label.split(/\s+/).filter(Boolean)) {
    let rest = word;
    while (luckyTextUnits(rest) > width) {
      if (current) {
        lines.push(current);
        current = "";
      }
      const head = truncateLuckyText(rest, width) || (Array.from(rest)[0] as string);
      lines.push(head);
      rest = rest.slice(head.length);
    }
    if (!rest) continue;
    if (!current) current = rest;
    else if (luckyTextUnits(current) + 1 + luckyTextUnits(rest) <= width) current = `${current} ${rest}`;
    else {
      lines.push(current);
      current = rest;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function fitLuckyLabel(label: string, box: LuckyLabelBox): LuckyLabelFit {
  const text = label.trim().replace(/\s+/g, " ");
  const minPx = Math.max(LUCKY_MIN_TEXT_PX, box.minPx ?? LUCKY_MIN_TEXT_PX);
  const maxPx = Math.max(minPx, box.maxPx);
  const step = Math.max(1, box.stepPx ?? 2);
  const hidden: LuckyLabelFit = { text: "", fontPx: minPx, lines: 0, truncated: text.length > 0, hidden: true };
  if (!text) return hidden;

  // Step down from maxPx, always trying minPx itself last (a range that is not a multiple of the step). Above
  // minPx a size fits only when no word has to break; at minPx a word too long for any size may break.
  for (let fontPx = maxPx; ; fontPx = Math.max(minPx, fontPx - step)) {
    const { charsPerLine, maxLines } = luckyLabelCapacity(box, fontPx);
    if (charsPerLine >= 1 && maxLines >= 1 && (fontPx === minPx || luckyWordsFitWhole(text, charsPerLine))) {
      const lines = wrapLuckyLabel(text, charsPerLine);
      if (lines.length <= maxLines) return { text, fontPx, lines: lines.length, truncated: false, hidden: false };
    }
    if (fontPx === minPx) break;
  }

  const { charsPerLine, maxLines } = luckyLabelCapacity(box, minPx);
  if (charsPerLine < 4 || maxLines < 1) return hidden;
  const kept = wrapLuckyLabel(text, charsPerLine).slice(0, maxLines);
  // The kept lines are consecutive slices of `text`: cut `text` itself after the last one, so a long word the
  // wrap broke across lines never gains a space on stream. Then make room for the ellipsis on the last line.
  let end = 0;
  for (const line of kept) {
    const at = text.indexOf(line, end);
    end = (at < 0 ? end : at) + line.length;
  }
  const shown = text.slice(0, end);
  const overflow = luckyTextUnits(kept[kept.length - 1] ?? "") + 1 - charsPerLine;
  const cut = overflow > 0 ? truncateLuckyText(shown, luckyTextUnits(shown) - overflow) : shown;
  return { text: `${cut.trimEnd()}…`, fontPx: minPx, lines: kept.length, truncated: true, hidden: false };
}

/**
 * True when every space-separated word fits one line of `charsPerLine` narrow units. A word holding a full-width
 * glyph (CJK, kana) is exempt: those runs have no spaces and break between glyphs on stage too.
 */
export function luckyWordsFitWhole(label: string, charsPerLine: number): boolean {
  for (const word of label.split(/\s+/)) {
    if (luckyTextUnits(word) <= charsPerLine) continue;
    if (!Array.from(word).some((char) => luckyCharUnits(char) > 1)) return false;
  }
  return true;
}

/** The narrow units per line and the lines a box holds at `fontPx`. */
export function luckyLabelCapacity(box: LuckyLabelBox, fontPx: number): { charsPerLine: number; maxLines: number } {
  const widthPx = box.widthPx - (box.insetEm ?? 0) * fontPx;
  const charsPerLine = Math.floor(widthPx / (fontPx * LUCKY_CHAR_WIDTH_EM));
  const byHeight = box.heightPx === undefined ? box.maxLines : Math.floor(box.heightPx / (fontPx * LUCKY_LINE_HEIGHT));
  return { charsPerLine, maxLines: Math.min(box.maxLines, byHeight) };
}
