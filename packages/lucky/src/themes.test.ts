import { describe, expect, it } from "vitest";
import {
  colorAlpha,
  contrastRatio,
  deltaE76,
  isLuckyFlashTransition,
  isSaturatedRed,
  parseLuckyColor,
  relativeLuminance,
  toHsl,
  toLab,
} from "./color";
import { LUCKY_MAX_ENTRIES, LUCKY_THEMES } from "./constants";
import { MAX_ADJACENT_LUMINANCE_DELTA, MAX_GLOW_ALPHA, MIN_TEXT_CONTRAST } from "./photosafe";
import {
  LUCKY_SOUND_CUES,
  LUCKY_SOUND_SPEC,
  LUCKY_THEME_TOKENS,
  getLuckyTheme,
  luckyFontHref,
  luckySegmentColor,
  luckySegmentColors,
  luckyThemeCssVars,
} from "./themes";

const themes = LUCKY_THEMES.map((id) => LUCKY_THEME_TOKENS[id]);

function colorsOf(theme: (typeof themes)[number]): string[] {
  return [
    ...theme.surface,
    theme.border,
    theme.text,
    theme.textMuted,
    theme.accent,
    theme.accentGlow,
    theme.win,
    theme.winGlow,
    ...theme.segmentPalette,
    theme.segmentText,
    theme.segmentTextOutline,
    ...Object.values(theme.tier),
    theme.cardBack.ink,
    ...theme.cardBack.base,
    ...Object.values(theme.wheel),
    theme.finish.shadow,
    theme.finish.highlight,
    theme.finish.base,
    theme.finish.ink,
    theme.emblem.ink,
    ...theme.emblem.disc,
    theme.emblem.pip,
  ];
}

/** CIE L*a*b* chroma: how colourful a colour is at its lightness (greys are 0). */
function chroma(color: string): number {
  const [, a, b] = toLab(color);
  return Math.hypot(a, b);
}

/** Every pair of neighbouring slices on a ring of 2..12 (the wheel's sizes), coloured like the stage. */
function ringNeighbours(theme: (typeof themes)[number]): [string, string, number][] {
  const pairs: [string, string, number][] = [];
  for (let count = 2; count <= LUCKY_MAX_ENTRIES.wheel; count++) {
    const colors = luckySegmentColors(theme, count);
    colors.forEach((color, i) => pairs.push([color, colors[(i + 1) % count] as string, count]));
  }
  return pairs;
}

describe("theme tokens", () => {
  it("defines every MVP theme with every token present and parseable", () => {
    expect(Object.keys(LUCKY_THEME_TOKENS).sort()).toEqual([...LUCKY_THEMES].sort());
    for (const theme of themes) {
      expect(theme.id).toBe(LUCKY_THEMES.find((id) => id === theme.id));
      expect(theme.labelKey.length).toBeGreaterThan(0);
      for (const color of colorsOf(theme)) expect(parseLuckyColor(color), `${theme.id} ${color}`).not.toBeNull();
      expect(theme.font.display.length).toBeGreaterThan(0);
      expect(theme.font.body.length).toBeGreaterThan(0);
      expect(theme.radius).toBeGreaterThan(0);
      expect(theme.segmentPalette.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("keeps ANY two segment colours under a 0.10 luminance step (a cycled palette can put any pair side by side)", () => {
    for (const theme of themes) {
      for (const a of theme.segmentPalette) {
        for (const b of theme.segmentPalette) {
          const delta = Math.abs(relativeLuminance(a) - relativeLuminance(b));
          expect(delta, `${theme.id} ${a} ↔ ${b}`).toBeLessThan(MAX_ADJACENT_LUMINANCE_DELTA);
        }
      }
    }
  });

  it("colours every wheel ring (1-12 slices) with no two neighbours sharing a colour", () => {
    for (const theme of themes) {
      for (let count = 1; count <= LUCKY_MAX_ENTRIES.wheel; count++) {
        const colors = luckySegmentColors(theme, count);
        expect(colors).toHaveLength(count);
        for (const color of colors) expect(theme.segmentPalette).toContain(color);
        if (count < 2) continue;
        colors.forEach((color, i) => {
          const next = colors[(i + 1) % count] as string;
          expect(color, `${theme.id} ${count} slices: ${i} ↔ ${(i + 1) % count}`).not.toBe(next);
          expect(Math.abs(relativeLuminance(color) - relativeLuminance(next))).toBeLessThan(
            MAX_ADJACENT_LUMINANCE_DELTA,
          );
          expect(isSaturatedRed(color) && isSaturatedRed(next)).toBe(false);
        });
      }
    }
  });

  it("chooses rich, saturated slice colours (matched luminance limits brightness, never colourfulness)", () => {
    for (const theme of themes) {
      const light = relativeLuminance(theme.surface[0]) > 0.5;
      for (const color of theme.segmentPalette) {
        const [lightness] = toLab(color);
        // Dark themes: deep jewel tones, never muddy browns or near-black navies (L* ≥ 35). Light themes:
        // bright candy glass (L* ≥ 70). Both clearly coloured, never greyed (chroma, HSL saturation).
        expect(lightness, `${theme.id} ${color} L*`).toBeGreaterThanOrEqual(light ? 70 : 35);
        expect(chroma(color), `${theme.id} ${color} chroma`).toBeGreaterThanOrEqual(24);
        expect(toHsl(color)[1], `${theme.id} ${color} saturation`).toBeGreaterThanOrEqual(0.6);
      }
      expect(new Set(theme.segmentPalette).size).toBe(theme.segmentPalette.length);
    }
  });

  it("separates ring neighbours by colour (ΔE ≥ 20), since their luminance is matched", () => {
    for (const theme of themes) {
      for (const [a, b, count] of ringNeighbours(theme)) {
        expect(deltaE76(a, b), `${theme.id} ${count} slices: ${a} ↔ ${b}`).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it("keeps segment text at ≥ 4.5:1 against every palette colour, and body text on the surfaces", () => {
    for (const theme of themes) {
      for (const color of theme.segmentPalette) {
        expect(contrastRatio(theme.segmentText, color), `${theme.id} ${color}`).toBeGreaterThanOrEqual(
          MIN_TEXT_CONTRAST,
        );
      }
      for (const surface of theme.surface) {
        expect(contrastRatio(theme.text, surface)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    }
  });

  it("outlines slice labels for legibility: text ≥ 7:1 against its outline, ≥ 4.5:1 against every slice", () => {
    for (const theme of themes) {
      expect(contrastRatio(theme.segmentText, theme.segmentTextOutline), theme.id).toBeGreaterThanOrEqual(7);
      for (const color of theme.segmentPalette) {
        // The outline sits on the far side of the slice from the text, so the edge only ever adds contrast.
        const text = relativeLuminance(theme.segmentText);
        const outline = relativeLuminance(theme.segmentTextOutline);
        const slice = relativeLuminance(color);
        expect(Math.sign(text - slice), `${theme.id} ${color}`).toBe(Math.sign(text - outline));
        expect(contrastRatio(theme.segmentText, color)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    }
  });

  it("keeps the card emblem, pips and pointer legible", () => {
    for (const theme of themes) {
      // The medallion's initial or glyph on both stops of its disc.
      for (const disc of theme.emblem.disc) {
        expect(contrastRatio(theme.emblem.ink, disc), `${theme.id} emblem on ${disc}`).toBeGreaterThanOrEqual(
          MIN_TEXT_CONTRAST,
        );
      }
      // Graphics (WCAG 1.4.11, 3:1): corner pips on the card faces, the pointer against its outline.
      for (const surface of theme.surface) {
        expect(contrastRatio(theme.emblem.pip, surface), `${theme.id} pip on ${surface}`).toBeGreaterThanOrEqual(3);
      }
      expect(contrastRatio(theme.wheel.pointer, theme.finish.ink), `${theme.id} pointer`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.finish.base, theme.finish.ink), `${theme.id} finish`).toBeGreaterThanOrEqual(3);
    }
  });

  it("makes each theme a different object: finish, emblem glyph and card-back motif all differ", () => {
    expect(new Set(themes.map((theme) => theme.finish.kind)).size).toBe(themes.length);
    expect(new Set(themes.map((theme) => theme.emblem.glyph)).size).toBe(themes.length);
    expect(new Set(themes.map((theme) => theme.cardBack.pattern)).size).toBe(themes.length);
    expect(new Set(themes.map((theme) => theme.font.display)).size).toBe(themes.length);
    expect(LUCKY_THEME_TOKENS["midnight-gold"].finish.kind).toBe("foil");
    expect(LUCKY_THEME_TOKENS["neon-arcade"].finish.kind).toBe("neon");
    expect(LUCKY_THEME_TOKENS["clean-glass"].finish.kind).toBe("chrome");
  });

  it("keeps glows soft (alpha ≤ 0.6)", () => {
    for (const theme of themes) {
      expect(colorAlpha(theme.accentGlow)).toBeLessThanOrEqual(MAX_GLOW_ALPHA);
      expect(colorAlpha(theme.winGlow)).toBeLessThanOrEqual(MAX_GLOW_ALPHA);
    }
  });

  it("never puts saturated reds next to each other", () => {
    for (const theme of themes) {
      const palette = theme.segmentPalette;
      palette.forEach((color, i) => {
        const next = palette[(i + 1) % palette.length] as string;
        expect(isSaturatedRed(color) && isSaturatedRed(next)).toBe(false);
      });
    }
    expect(isSaturatedRed("#ef4444")).toBe(true);
    expect(isSaturatedRed("#312e81")).toBe(false);
  });

  it("keeps face-down card backs low contrast (identical backs never flash)", () => {
    for (const theme of themes) {
      for (const base of theme.cardBack.base) expect(contrastRatio(theme.cardBack.ink, base)).toBeLessThan(1.6);
    }
  });

  it("never makes a card flipping face-up a flash (a deal flips up to 20 cards a second)", () => {
    for (const theme of themes) {
      for (const back of [...theme.cardBack.base, theme.cardBack.ink]) {
        for (const face of theme.surface) {
          expect(isLuckyFlashTransition(back, face), `${theme.id} ${back} → ${face}`).toBe(false);
        }
      }
    }
    expect(isLuckyFlashTransition("#000000", "#ffffff")).toBe(true);
    // Both sides at or above 0.80 luminance: a big step, but not a WCAG flash.
    expect(isLuckyFlashTransition("#ffffff", "#e2e8f0")).toBe(false);
    expect(isLuckyFlashTransition("#ffffff", "#cbd5e1")).toBe(true);
    expect(isLuckyFlashTransition("#1a1333", "#1e1b4b")).toBe(false);
    expect(isLuckyFlashTransition("nope", "#ffffff")).toBe(true);
  });

  it("makes the MVP surfaces clearly different from each other (ΔE ≥ 20)", () => {
    for (let i = 0; i < themes.length; i++) {
      for (let j = i + 1; j < themes.length; j++) {
        const a = themes[i];
        const b = themes[j];
        if (!a || !b) continue;
        expect(deltaE76(a.surface[0], b.surface[0]), `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it("keeps the owner's Card-Game tokens in midnight-gold and no indigo in neon-arcade", () => {
    const midnight = LUCKY_THEME_TOKENS["midnight-gold"];
    expect(midnight.surface).toEqual(["#1a1333", "#1e1b4b"]);
    expect(midnight.border).toBe("#312e81");
    expect(midnight.text).toBe("#f8fafc");
    expect(midnight.accent).toBe("#6366f1");
    expect(midnight.win).toBe("#ffd700");
    const neon = LUCKY_THEME_TOKENS["neon-arcade"];
    expect(colorsOf(neon)).not.toContain("#6366f1");
    expect(neon.accent).toBe("#22d3ee");
    expect(neon.win).toBe("#e879f9");
  });

  it("tunes the shared cue set per theme within sane ranges", () => {
    expect(LUCKY_SOUND_CUES).toEqual(["tick", "whoosh", "riffle", "deal", "flip", "land"]);
    expect(LUCKY_SOUND_SPEC.tick.maxPerSecond).toBe(15);
    expect(LUCKY_SOUND_SPEC.landHeadroomDb).toBeLessThanOrEqual(-6);
    for (const theme of themes) {
      expect(["sine", "triangle"]).toContain(theme.sound.tickWave);
      expect(theme.sound.tickLoHz).toBeGreaterThanOrEqual(400);
      expect(theme.sound.tickHiHz).toBeGreaterThan(theme.sound.tickLoHz);
      expect(theme.sound.tickHiHz).toBeLessThanOrEqual(1500);
      expect(theme.sound.chimeRootHz).toBeGreaterThan(200);
    }
  });
});

describe("theme helpers", () => {
  it("falls back to midnight-gold for unknown ids", () => {
    expect(getLuckyTheme("retro-pixel").id).toBe("midnight-gold");
    expect(getLuckyTheme(undefined).id).toBe("midnight-gold");
    expect(getLuckyTheme("clean-glass").id).toBe("clean-glass");
  });

  it("maps tokens to --lucky-* variables and applies the accent override with the theme's glow alpha", () => {
    const theme = LUCKY_THEME_TOKENS["neon-arcade"];
    const vars = luckyThemeCssVars(theme);
    expect(vars["--lucky-surface-1"]).toBe(theme.surface[0]);
    expect(vars["--lucky-accent"]).toBe(theme.accent);
    expect(vars["--lucky-segment-7"]).toBe(theme.segmentPalette[7]);
    expect(vars["--lucky-font-display"]).toContain("Bangers");
    expect(vars["--lucky-radius"]).toBe("12px");
    expect(vars["--lucky-segment-outline"]).toBe(theme.segmentTextOutline);
    expect(vars["--lucky-finish-base"]).toBe(theme.finish.base);
    expect(vars["--lucky-finish-ink"]).toBe(theme.finish.ink);
    expect(vars["--lucky-emblem-ink"]).toBe(theme.emblem.ink);
    expect(vars["--lucky-emblem-disc-2"]).toBe(theme.emblem.disc[1]);
    expect(vars["--lucky-emblem-pip"]).toBe(theme.emblem.pip);
    const custom = luckyThemeCssVars(theme, "#ff8800");
    expect(custom["--lucky-accent"]).toBe("#ff8800");
    expect(custom["--lucky-accent-glow"]).toBe("rgba(255, 136, 0, 0.45)");
  });

  it("cycles segment colours and builds bunny font URLs like the banner page", () => {
    const theme = LUCKY_THEME_TOKENS["midnight-gold"];
    expect(luckySegmentColor(theme, 8)).toBe(theme.segmentPalette[0]);
    expect(luckySegmentColor(theme, -1)).toBe(theme.segmentPalette[7]);
    // A 9-slice ring would close palette[0] against palette[0]: its last slice takes a mid-palette colour.
    expect(luckySegmentColor(theme, 8, 9)).toBe(theme.segmentPalette[4]);
    expect(luckySegmentColors(theme, 9)).toEqual([...theme.segmentPalette, theme.segmentPalette[4]]);
    expect(luckySegmentColors(theme, 10).slice(8)).toEqual([theme.segmentPalette[0], theme.segmentPalette[1]]);
    expect(luckySegmentColors(theme, 0)).toEqual([]);
    expect(luckyFontHref("Lilita One")).toBe("https://fonts.bunny.net/css?family=lilita-one:400");
    expect(luckyFontHref("Arial Black")).toBeNull();
  });
});
