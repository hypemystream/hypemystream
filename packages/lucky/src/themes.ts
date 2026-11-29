import { hexToRgba } from "./color";
import { LUCKY_DEFAULT_THEME, type LuckyThemeId } from "./constants";
import { isLuckyThemeId } from "./sanitize";

/**
 * Themes as data (plan §S4): one token set shared by both kinds. The stage maps tokens to `--lucky-*` CSS
 * variables (`luckyThemeCssVars`); `style.accent` overrides `accent`. The theme tests enforce the photosafe
 * colour rules: ANY two `segmentPalette` colours differ by a luminance step < 0.10 (a 9-12 slice wheel cycles
 * the palette and its ring closes on slice 0, so every pair can end up adjacent), `segmentText` contrast
 * ≥ 4.5:1 against every palette colour and against its own outline, glow alpha ≤ 0.6, no adjacent saturated
 * reds, a card flipping face-up is not a flash, and MVP surfaces ΔE ≥ 20 apart.
 *
 * Matched luminance constrains brightness, not hue or saturation: each palette is eight saturated hues picked
 * at one relative luminance (OKLCH at max in-gamut chroma) and ordered so ring neighbours sit far apart in hue.
 */

/** The oscillator shapes the tick cue may use (OscillatorType without "custom"; this module has no DOM lib). */
export type LuckyOscillatorWave = "sine" | "triangle" | "square" | "sawtooth";

/** The theme's emblem: the hub, card medallions (when a label has no initial) and the corner pips. */
export type LuckyGlyph = "star" | "bolt" | "spark";

/** Face-down back motifs (stage/cards/CardFace.tsx draws them; all low contrast, identical on every card). */
export type LuckyCardBackPattern = "sunburst" | "grid" | "frost";

/** How the rim, hub ring, pointer and frames are finished: gold leaf, lit tubes on black glass, or silver. */
export type LuckyFinishKind = "foil" | "neon" | "chrome";

export type LuckyTheme = {
  id: LuckyThemeId;
  /** i18n key (the English string) for the desktop theme picker. */
  labelKey: string;
  /** Card faces, plates and tiles: a two-stop gradient. */
  surface: readonly [string, string];
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  /** rgba, alpha ≤ 0.6. Constant-brightness glow (selector, pointer gem). */
  accentGlow: string;
  /** Winner highlight frame / aura. */
  win: string;
  /** rgba, alpha ≤ 0.6. */
  winGlow: string;
  /**
   * 8 colours; ANY two differ by a relative-luminance Δ < 0.10 (photosafe: no radial stripe pattern however
   * many slices cycle the palette). Colour slices with `luckySegmentColors`, never by index alone.
   */
  segmentPalette: readonly string[];
  /** Contrast ≥ 4.5:1 against every palette colour. */
  segmentText: string;
  /** The static outline painted under slice labels (≥ 4.5:1 against `segmentText`), so a label stays crisp. */
  segmentTextOutline: string;
  /** v2 rarity frames (unused in MVP). */
  tier: { common: string; rare: string; epic: string; legendary: string };
  /** Families from the banner font list, loaded from bunny fonts (`luckyFontHref`). */
  font: { display: string; body: string };
  /** Card / plate corner radius in stage px. */
  radius: number;
  /** Low-contrast face-down backs: identical, so a face-down shuffle never changes luminance. */
  cardBack: { pattern: LuckyCardBackPattern; ink: string; base: readonly [string, string] };
  wheel: { rim: string; stud: string; hub: string; pointer: string };
  /**
   * Static metallic / neon finish for the rim, hub ring, pointer and card / plate frames, as gradient stops
   * `shadow` → `highlight` → `base`. `ink` is the deep outline around the pointer and the reel marker, so
   * they read at phone scale on any background.
   */
  finish: { kind: LuckyFinishKind; shadow: string; highlight: string; base: string; ink: string };
  /**
   * The card-face focal point when an entry has no art: a medallion (`disc` inner → outer) carrying the
   * label's initial or the theme glyph in `ink` (≥ 4.5:1 on both disc stops), and the corner `pip` colour.
   */
  emblem: { glyph: LuckyGlyph; ink: string; disc: readonly [string, string]; pip: string };
  /** Tunes the §S5 cue set so a theme sounds like it looks; the cue set itself never changes. */
  sound: { tickWave: LuckyOscillatorWave; tickLoHz: number; tickHiHz: number; chimeRootHz: number };
};

/**
 * MVP themes. Each is a different object, not a recolour:
 * - midnight-gold: the owner's Card-Game look (Card-Game styles.css :root tokens): indigo #6366f1 / #818cf8,
 *   surfaces #1a1333 / #1e1b4b, border #312e81, amber #fbbf24, gold #ffd700, text #f8fafc. Deep indigo with
 *   gold-leaf rims and frames and a jewel palette (ruby, emerald, sapphire, amethyst, topaz, …). Its round-2
 *   violet, round-3 rose and golden-ticket palettes are the rare / epic / legendary tier frames.
 * - neon-arcade: black glass lit by steady cyan #22d3ee and magenta #e879f9 tubes (no indigo, so it never
 *   reads as a second midnight-gold); the palette alternates the cyan and magenta families. No flicker.
 * - clean-glass: bright frosted white with silver trim, candy-glass slices and crisp navy type; the most
 *   readable over any game.
 */
export const LUCKY_THEME_TOKENS: Readonly<Record<LuckyThemeId, LuckyTheme>> = {
  "midnight-gold": {
    id: "midnight-gold",
    labelKey: "Midnight Gold",
    surface: ["#1a1333", "#1e1b4b"],
    border: "#312e81",
    text: "#f8fafc",
    textMuted: "#a5b4fc",
    accent: "#6366f1",
    accentGlow: "rgba(129, 140, 248, 0.45)",
    win: "#ffd700",
    winGlow: "rgba(255, 215, 0, 0.5)",
    // Ruby, deep teal, amethyst, emerald, magenta, sapphire, topaz, royal violet: all at luminance ≈ 0.105.
    segmentPalette: ["#b31345", "#0e6663", "#8717d2", "#0e6a31", "#a71387", "#0d5da4", "#9d3c0c", "#572bf7"],
    segmentText: "#ffffff",
    segmentTextOutline: "#0b0820",
    tier: { common: "#312e81", rare: "#a855f7", epic: "#fb7185", legendary: "#ffd700" },
    font: { display: "Lilita One", body: "Fredoka One" },
    radius: 20,
    cardBack: { pattern: "sunburst", ink: "#2b2670", base: ["#1e1b4b", "#1a1333"] },
    wheel: { rim: "#1e1b4b", stud: "#ffd700", hub: "#1e1b4b", pointer: "#ffd700" },
    finish: { kind: "foil", shadow: "#8a5a12", highlight: "#fff3b0", base: "#e2b33c", ink: "#0b0820" },
    emblem: { glyph: "star", ink: "#ffd700", disc: ["#2e2a85", "#14102e"], pip: "#ffd700" },
    sound: { tickWave: "triangle", tickLoHz: 600, tickHiHz: 1000, chimeRootHz: 523.25 },
  },
  "neon-arcade": {
    id: "neon-arcade",
    labelKey: "Neon Arcade",
    surface: ["#0a0a0f", "#12121c"],
    border: "#22d3ee",
    text: "#ecfeff",
    textMuted: "#a5f3fc",
    accent: "#22d3ee",
    accentGlow: "rgba(34, 211, 238, 0.45)",
    win: "#e879f9",
    winGlow: "rgba(232, 121, 249, 0.45)",
    // The cyan family (jade, teal, cerulean, cobalt) alternating with the magenta family (electric violet,
    // purple, orchid, fuchsia).
    segmentPalette: ["#006641", "#571aff", "#006464", "#8100e0", "#00617b", "#9b00ae", "#0058ae", "#aa007b"],
    segmentText: "#ffffff",
    segmentTextOutline: "#05040a",
    tier: { common: "#22d3ee", rare: "#67e8f9", epic: "#e879f9", legendary: "#f0abfc" },
    font: { display: "Bangers", body: "Lilita One" },
    radius: 12,
    cardBack: { pattern: "grid", ink: "#1a2a3a", base: ["#0a0a0f", "#12121c"] },
    wheel: { rim: "#07070d", stud: "#22d3ee", hub: "#0a0a0f", pointer: "#22d3ee" },
    finish: { kind: "neon", shadow: "#e879f9", highlight: "#a5f3fc", base: "#22d3ee", ink: "#05040a" },
    emblem: { glyph: "bolt", ink: "#67e8f9", disc: ["#1a1030", "#06060b"], pip: "#e879f9" },
    sound: { tickWave: "triangle", tickLoHz: 700, tickHiHz: 1100, chimeRootHz: 587.33 },
  },
  "clean-glass": {
    id: "clean-glass",
    labelKey: "Clean Glass",
    surface: ["#ffffff", "#e8eef5"],
    border: "#cbd5e1",
    text: "#0f172a",
    textMuted: "#475569",
    accent: "#0ea5e9",
    accentGlow: "rgba(14, 165, 233, 0.35)",
    win: "#f59e0b",
    winGlow: "rgba(245, 158, 11, 0.4)",
    // Candy glass at luminance ≈ 0.55: rose, aqua, peach, sky, lemon, lilac, mint, periwinkle.
    segmentPalette: ["#f5b0d0", "#59d7cf", "#f5b6a0", "#72d0f3", "#dfc352", "#d3b8f4", "#58dd7e", "#aec4f4"],
    segmentText: "#0f172a",
    segmentTextOutline: "#ffffff",
    tier: { common: "#cbd5e1", rare: "#38bdf8", epic: "#a78bfa", legendary: "#f59e0b" },
    font: { display: "Fredoka One", body: "Fredoka One" },
    radius: 24,
    cardBack: { pattern: "frost", ink: "#e2e8f0", base: ["#ffffff", "#f1f5f9"] },
    wheel: { rim: "#ffffff", stud: "#cbd5e1", hub: "#ffffff", pointer: "#0284c7" },
    finish: { kind: "chrome", shadow: "#94a3b8", highlight: "#ffffff", base: "#d5dde8", ink: "#0f172a" },
    emblem: { glyph: "spark", ink: "#0f172a", disc: ["#f0f9ff", "#bae6fd"], pip: "#0284c7" },
    sound: { tickWave: "sine", tickLoHz: 600, tickHiHz: 950, chimeRootHz: 659.25 },
  },
};

/** The theme for an id, or midnight-gold for anything unknown (a newer desktop's theme on an older page). */
export function getLuckyTheme(id: unknown): LuckyTheme {
  return LUCKY_THEME_TOKENS[isLuckyThemeId(id) ? id : LUCKY_DEFAULT_THEME];
}

const SYSTEM_FONTS = new Set(["Impact", "Arial Black"]);

/** A CSS font stack with a heavy system fallback. */
export function luckyFontStack(family: string): string {
  return `"${family}", "Arial Black", system-ui, sans-serif`;
}

/** The bunny fonts stylesheet for a theme family (null for system fonts); same shape as the banner page's. */
export function luckyFontHref(family: string): string | null {
  if (SYSTEM_FONTS.has(family)) return null;
  const slug = family.trim().toLowerCase().replace(/\s+/g, "-");
  return `https://fonts.bunny.net/css?family=${encodeURIComponent(slug)}:400`;
}

/**
 * The theme as `--lucky-*` CSS custom properties for the stage root. `accent` (a sanitized `#rrggbb`)
 * overrides the theme accent and derives its glow at the theme's glow alpha.
 */
export function luckyThemeCssVars(theme: LuckyTheme, accent?: string | null): Record<string, string> {
  const accentColor = accent ?? theme.accent;
  const accentGlow = accent ? hexToRgba(accent, glowAlpha(theme.accentGlow)) : theme.accentGlow;
  const vars: Record<string, string> = {
    "--lucky-surface-1": theme.surface[0],
    "--lucky-surface-2": theme.surface[1],
    "--lucky-border": theme.border,
    "--lucky-text": theme.text,
    "--lucky-text-muted": theme.textMuted,
    "--lucky-accent": accentColor,
    "--lucky-accent-glow": accentGlow,
    "--lucky-win": theme.win,
    "--lucky-win-glow": theme.winGlow,
    "--lucky-segment-text": theme.segmentText,
    "--lucky-tier-common": theme.tier.common,
    "--lucky-tier-rare": theme.tier.rare,
    "--lucky-tier-epic": theme.tier.epic,
    "--lucky-tier-legendary": theme.tier.legendary,
    "--lucky-font-display": luckyFontStack(theme.font.display),
    "--lucky-font-body": luckyFontStack(theme.font.body),
    "--lucky-radius": `${theme.radius}px`,
    "--lucky-card-back-ink": theme.cardBack.ink,
    "--lucky-card-back-1": theme.cardBack.base[0],
    "--lucky-card-back-2": theme.cardBack.base[1],
    "--lucky-wheel-rim": theme.wheel.rim,
    "--lucky-wheel-stud": theme.wheel.stud,
    "--lucky-wheel-hub": theme.wheel.hub,
    "--lucky-wheel-pointer": theme.wheel.pointer,
    "--lucky-segment-outline": theme.segmentTextOutline,
    "--lucky-finish-shadow": theme.finish.shadow,
    "--lucky-finish-highlight": theme.finish.highlight,
    "--lucky-finish-base": theme.finish.base,
    "--lucky-finish-ink": theme.finish.ink,
    "--lucky-emblem-ink": theme.emblem.ink,
    "--lucky-emblem-disc-1": theme.emblem.disc[0],
    "--lucky-emblem-disc-2": theme.emblem.disc[1],
    "--lucky-emblem-pip": theme.emblem.pip,
  };
  theme.segmentPalette.forEach((color, index) => {
    vars[`--lucky-segment-${index}`] = color;
  });
  return vars;
}

/**
 * The colour of slice `index` in a ring of `count` slices (the wheel). It cycles the palette, except that a
 * ring whose last slice would repeat slice 0's colour (count = palette length + 1, e.g. 9 slices on 8
 * colours) gives that last slice a mid-palette colour, so two neighbouring slices never merge into one.
 * Without `count` it is a plain cycle (a strip, not a ring).
 */
export function luckySegmentColor(theme: LuckyTheme, index: number, count?: number): string {
  const palette = theme.segmentPalette;
  const size = palette.length;
  let slot = ((index % size) + size) % size;
  if (count !== undefined && count > 1 && size > 2) {
    const last = (((count - 1) % size) + size) % size;
    const isLast = ((index % count) + count) % count === count - 1;
    if (isLast && last === 0) slot = Math.floor(size / 2);
  }
  return palette[slot] as string;
}

/** Colours for a ring of `count` wheel slices (see luckySegmentColor): no two neighbours share a colour. */
export function luckySegmentColors(theme: LuckyTheme, count: number): string[] {
  const n = Math.max(0, Math.floor(count));
  return Array.from({ length: n }, (_, index) => luckySegmentColor(theme, index, n));
}

function glowAlpha(color: string): number {
  const match = /,\s*([01]|0?\.\d+)\s*\)$/.exec(color);
  return match ? Number(match[1]) : 0.45;
}

// ─── Sound (§S5): the standard synthesized cue set; no audio files ship ─────────

export const LUCKY_SOUND_CUES = ["tick", "whoosh", "riffle", "deal", "flip", "land"] as const;
export type LuckySoundCue = (typeof LUCKY_SOUND_CUES)[number];

/**
 * Cue recipes for `stage/sound.ts` (WebAudio, one gain node). Pitches come from the theme's `sound` tokens.
 * Never the owner's Card-Game sound files. No fanfare and no "jackpot" sting (Compliance).
 */
export const LUCKY_SOUND_SPEC = {
  /** Short soft click; pitch rises tickLoHz → tickHiHz with motion progress. Capped at 15/s with the motion. */
  tick: { decayMs: 45, maxPerSecond: 15 },
  /** Band-passed white noise, filter sweeping down. Wheel spin start, reel start. */
  whoosh: { durationMs: 300, filterFromHz: 2400, filterToHz: 500 },
  /** Three short filtered-noise bursts per cut pass. */
  riffle: { burstMs: 120, burstsPerPass: 3 },
  /** Light high-passed noise flick per card dealt. */
  deal: { durationMs: 30, highpassHz: 2000 },
  /** Soft "thup": low-passed noise plus a quiet low sine. */
  flip: { durationMs: 60, lowpassHz: 900, sineHz: 140 },
  /** Two-note soft chime (a major third: root, root × 2^(4/12)), sine, slow decay. */
  land: { durationMs: 700, intervalSemitones: 4, gapMs: 90 },
  /** The land chime never exceeds −6 dB relative to the ticks' peak. */
  landHeadroomDb: -6,
  /** Default style volume. */
  defaultVolume: 0.5,
} as const;
