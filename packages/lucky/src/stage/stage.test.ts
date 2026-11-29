import { describe, expect, it } from "vitest";
import { contrastRatio, parseLuckyColor, relativeLuminance } from "../color";
import { LUCKY_THEMES } from "../constants";
import { buildLuckyFixturePlay } from "../fixtures";
import { LUCKY_FIXTURE_LABELS } from "../fixtures";
import { LUCKY_CARD_GEOMETRY, fitCardLabel } from "../geometry/grid";
import { LUCKY_REEL_GEOMETRY } from "../geometry/reel";
import { LUCKY_PLATE_BOX, fitPlateLabel, luckyPlateHeightPx } from "../geometry/wheel";
import { MAX_ADJACENT_LUMINANCE_DELTA, MAX_GLOW_BLUR_PX, MIN_TEXT_CONTRAST } from "../photosafe";
import { LUCKY_SOUND_SPEC, LUCKY_THEME_TOKENS } from "../themes";
import { planTimelineForPlay } from "../timeline";
import type { LuckyPlayMessage } from "../types";
import { luckyBottomStack } from "./Attribution";
import {
  type CardFaceVariant,
  luckyFaceCaptionPx,
  luckyFaceFocalPx,
  luckyFaceLabel,
  luckyFaceLabelFor,
  luckyFacesFocalPx,
  luckyFacesLayout,
} from "./cards/CardFace";
import { luckySpotlightPlateTop, luckySpotlightRevealY } from "./cards/CardsSpotlight";
import { luckyCutFrames, luckyPilePoses, luckyPose } from "./cards/pile";
import {
  LUCKY_FALLBACK_FADE,
  luckyElapsedMs,
  luckyFallbackKeyframes,
  luckyHoldStartMs,
  luckyKeyframeAt,
  luckyKeyframes,
  luckyPlayClock,
  luckyStagePlan,
  luckyStagePlay,
} from "./clock";
import { LUCKY_GLYPH_PATHS, LUCKY_MEDALLION_MONOGRAM_MIN_PX, luckyMonogram } from "./emblems";
import { LUCKY_CUE_GAIN, luckyCueSchedule, luckyDbToGain, luckyTickHz } from "./sound";
import { LUCKY_BY_BOX, LUCKY_BY_HEIGHT, LUCKY_STAGE_CSS, LUCKY_WHEEL_OVERLAY } from "./stage-css";
import { luckyPointerGem, luckyWheelReducedDivider } from "./wheel/WheelClassic";

// The React render path is covered by stage-render.test.ts (jsdom); these are the pure pieces.

describe("luckyFallbackKeyframes", () => {
  it("is hidden until landMs, fades in once, holds, and fades out by durationMs", () => {
    const track = luckyFallbackKeyframes({ durationMs: 8600, landMs: 5500 });
    expect(track.durationMs).toBe(8600);
    expect(track.visibleFromMs).toBe(5500);
    expect(track.visibleUntilMs).toBe(8200);
    const offsets = track.keyframes.map((frame) => frame.offset);
    expect(offsets[0]).toBe(0);
    expect(offsets[offsets.length - 1]).toBe(1);
    for (let i = 1; i < offsets.length; i++) expect(offsets[i]).toBeGreaterThanOrEqual(offsets[i - 1] as number);
    expect(track.keyframes.map((frame) => frame.opacity)).toEqual([0, 0, 1, 1, 0]);
    // One rise and one fall, each a ≥ 300 ms ease: never a flash.
    const rise = ((offsets[2] as number) - (offsets[1] as number)) * track.durationMs;
    const fall = (1 - (offsets[3] as number)) * track.durationMs;
    expect(rise).toBeCloseTo(LUCKY_FALLBACK_FADE.inMs, 6);
    expect(fall).toBeCloseTo(LUCKY_FALLBACK_FADE.outMs, 6);
  });

  it("stretches a malformed timeline so the card stays readable", () => {
    for (const timeline of [
      { durationMs: 0, landMs: 0 },
      { durationMs: 500, landMs: 4000 },
      { durationMs: Number.NaN, landMs: Number.NaN },
    ]) {
      const track = luckyFallbackKeyframes(timeline);
      expect(track.visibleUntilMs - track.visibleFromMs).toBeGreaterThanOrEqual(
        LUCKY_FALLBACK_FADE.inMs + LUCKY_FALLBACK_FADE.minHoldMs,
      );
      for (const frame of track.keyframes) {
        expect(frame.offset).toBeGreaterThanOrEqual(0);
        expect(frame.offset).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("luckyPlayClock", () => {
  const plan = { landMs: 5500, durationMs: 8600 };

  it("is the identity when the message timeline matches the local plan", () => {
    const clock = luckyPlayClock(plan, { landMs: 5500, durationMs: 8600 });
    expect(clock.durationMs).toBe(8600);
    for (const ms of [0, 300, 2750, 5500, 7000, 8600]) expect(clock.at(ms)).toBeCloseTo(ms, 9);
    expect(clock.offset(8600)).toBe(1);
    expect(clock.offset(-50)).toBe(0);
  });

  it("pins land and duration onto a skewed message timeline", () => {
    const clock = luckyPlayClock(plan, { landMs: 6000, durationMs: 9000 });
    expect(clock.durationMs).toBe(9000);
    expect(clock.at(5500)).toBeCloseTo(6000, 9);
    expect(clock.at(8600)).toBeCloseTo(9000, 9);
    expect(clock.offset(5500)).toBeCloseTo(6000 / 9000, 9);
  });

  it("falls back to the local plan when the message timeline is unusable", () => {
    for (const timeline of [
      { landMs: 0, durationMs: 0 },
      { landMs: 9000, durationMs: 8000 },
      { landMs: Number.NaN, durationMs: 8600 },
    ]) {
      const clock = luckyPlayClock(plan, timeline);
      expect(clock.durationMs).toBe(8600);
      expect(clock.landMs).toBe(5500);
      expect(clock.at(5500)).toBeCloseTo(5500, 9);
    }
  });
});

describe("what the stage renders", () => {
  const fixture = (design: "classic" | "reel" | "spotlight" | "topcard", count: number) => {
    const play = buildLuckyFixturePlay({ design, count });
    if (!play) throw new Error("fixture");
    return play;
  };

  it("plans every shipped design, and returns null (FallbackReveal) for skewed designs, themes and kinds", () => {
    for (const [design, count] of [
      ["classic", 8],
      ["reel", 8],
      ["spotlight", 6],
      ["topcard", 3],
    ] as const) {
      const play = fixture(design, count);
      expect(luckyStagePlan(luckyStagePlay(play))?.design).toBe(design);
    }
    const play = fixture("spotlight", 6);
    expect(luckyStagePlan(luckyStagePlay({ ...play, design: "shell" }))).toBeNull();
    expect(luckyStagePlan(luckyStagePlay({ ...play, design: "classic" }))).toBeNull();
    expect(luckyStagePlan(luckyStagePlay({ ...play, theme: "candy-pop" }))).toBeNull();
    expect(luckyStagePlan(luckyStagePlay({ ...play, kind: "dice" as never }))).toBeNull();
  });

  it("re-sanitizes the style snapshot of a frame off the wire", () => {
    const play = fixture("classic", 4);
    const staged = luckyStagePlay({ ...play, style: { holdMs: 99999, accent: "red" } as never });
    expect(staged.style.holdMs).toBe(6000);
    expect(staged.style.accent).toBeNull();
    expect(staged.style.design).toBe("classic");
    expect(() => luckyStagePlay({ ...play, kind: "dice" as never, style: undefined as never })).not.toThrow();
  });

  it("puts the hold start at the design's reveal end, mapped onto the message timeline", () => {
    // Pace-1 numbers from the plan: wheel/reel land 5500 + 500 settle, Spotlight N = 6 reveals to 6900,
    // Top Card lands 3050 + a 300 ms nameplate.
    expect(luckyHoldStartMs(fixture("classic", 8))).toBeCloseTo(6000, 6);
    expect(luckyHoldStartMs(fixture("reel", 8))).toBeCloseTo(6000, 6);
    expect(luckyHoldStartMs(fixture("spotlight", 6))).toBeCloseTo(6900, 6);
    expect(luckyHoldStartMs(fixture("topcard", 3))).toBeCloseTo(3350, 6);

    const play = fixture("classic", 8);
    const skewed = { ...play, timeline: { ...play.timeline, landMs: 6000, durationMs: 9000 } };
    const hold = luckyHoldStartMs(skewed);
    expect(hold).toBeGreaterThan(6000);
    expect(hold).toBeLessThan(9000);
  });

  it("puts a FallbackReveal play's hold start at the end of its fade in", () => {
    const play = fixture("reel", 4);
    for (const skewed of [
      { ...play, design: "pointer-ring" },
      { ...play, theme: "spooky" },
    ]) {
      expect(luckyHoldStartMs(skewed)).toBe(play.timeline.landMs + LUCKY_FALLBACK_FADE.inMs);
    }
  });
});

describe("luckyKeyframes", () => {
  const clock = luckyPlayClock({ landMs: 5000, durationMs: 10000 }, { landMs: 5000, durationMs: 10000 });

  it("sorts, maps and pads a track into play-long WAAPI keyframes", () => {
    const keyframes = luckyKeyframes(clock, [
      { at: 6000, opacity: 1 },
      { at: 2000, opacity: 0, easing: "ease-in" },
    ]);
    expect(keyframes).toEqual([
      { offset: 0, opacity: 0 },
      { offset: 0.2, opacity: 0, easing: "ease-in" },
      { offset: 0.6, opacity: 1 },
      { offset: 1, opacity: 1 },
    ]);
  });

  it("keeps offsets in [0, 1] and non-decreasing, and only ever animates transform / opacity", () => {
    const keyframes = luckyKeyframes(clock, [
      { at: -500, transform: "rotate(0deg)", opacity: 0 },
      { at: 3000, transform: "rotate(90deg)", opacity: 1 },
      { at: 3000, transform: "rotate(120deg)", opacity: 1 },
      { at: 99999, transform: "rotate(720deg)", opacity: 1 },
      { at: Number.NaN, transform: "rotate(5deg)" },
    ]);
    let previous = 0;
    for (const frame of keyframes) {
      expect(frame.offset).toBeGreaterThanOrEqual(previous);
      expect(frame.offset).toBeLessThanOrEqual(1);
      previous = frame.offset;
      for (const key of Object.keys(frame)) expect(["offset", "easing", "transform", "opacity"]).toContain(key);
    }
    expect(keyframes[0]?.offset).toBe(0);
    expect(keyframes[keyframes.length - 1]?.offset).toBe(1);
    expect(luckyKeyframes(clock, [])).toEqual([]);
  });

  it("steps to the last keyframe at or before an offset without WAAPI", () => {
    const keyframes = luckyKeyframes(clock, [
      { at: 1000, opacity: 0 },
      { at: 4000, opacity: 1 },
    ]);
    expect(luckyKeyframeAt(keyframes, 0.05)?.opacity).toBe(0);
    expect(luckyKeyframeAt(keyframes, 0.5)?.opacity).toBe(1);
  });
});

describe("pile and cut passes", () => {
  it("seeds the pile jitter from the play, so every OBS scene draws the same pile", () => {
    expect(luckyPilePoses(6, 42)).toEqual(luckyPilePoses(6, 42));
    expect(luckyPilePoses(6, 42)).not.toEqual(luckyPilePoses(6, 43));
    const poses = luckyPilePoses(6, 7);
    for (const pose of poses) {
      expect(Math.abs(pose.rotate)).toBeLessThanOrEqual(2.5);
    }
    // The top card (index 0) sits highest.
    expect((poses[0] as { y: number }).y).toBeLessThan((poses[5] as { y: number }).y);
  });

  it("returns every packet to rest after each pass and never changes opacity", () => {
    const rest = { x: 10, y: -4, rotate: 1, scale: 1 };
    for (const packet of ["top", "bottom"] as const) {
      const frames = luckyCutFrames({ rest, packet, startMs: 300, passMs: 350, passes: 3 });
      expect(frames).toHaveLength(9);
      for (let pass = 0; pass < 3; pass++) {
        expect(frames[pass * 3]?.transform).toBe(luckyPose(rest));
        expect(frames[pass * 3 + 2]?.transform).toBe(luckyPose(rest));
        expect(frames[pass * 3 + 2]?.at).toBe(300 + (pass + 1) * 350);
      }
      expect(new Set(frames.map((frame) => frame.opacity))).toEqual(new Set([1]));
    }
  });
});

describe("sound cues", () => {
  it("keeps the land chime at least 6 dB under the tick peak", () => {
    expect(LUCKY_CUE_GAIN.landNote * 2).toBeLessThanOrEqual(
      LUCKY_CUE_GAIN.tick * luckyDbToGain(LUCKY_SOUND_SPEC.landHeadroomDb) + 1e-9,
    );
  });

  it("raises the tick pitch from the theme's low to high Hz with progress", () => {
    const sound = { tickWave: "triangle" as const, tickLoHz: 600, tickHiHz: 1000, chimeRootHz: 523.25 };
    expect(luckyTickHz(sound, 0)).toBe(600);
    expect(luckyTickHz(sound, 1)).toBe(1000);
    expect(luckyTickHz(sound, 0.5)).toBe(800);
    expect(luckyTickHz(sound, Number.NaN)).toBe(600);
    expect(luckyTickHz(sound, 7)).toBe(1000);
  });

  it("schedules the plan's cues on the message timeline and skips the past on a late mount", () => {
    const play = buildLuckyFixturePlay({ design: "spotlight", count: 6 });
    const plan = play && planTimelineForPlay(play);
    if (!play || !plan) throw new Error("fixture");
    const clock = luckyPlayClock(plan, play.timeline);
    const all = luckyCueSchedule(plan, clock, 0);
    expect(all).toHaveLength(plan.cues.length);
    expect(all.filter((cue) => cue.cue === "riffle").every((cue) => cue.spanMs > 0)).toBe(true);
    // Ticks stay within the photosafe/sound rate cap.
    const ticks = all.filter((cue) => cue.cue === "tick").map((cue) => cue.atMs);
    for (let i = 1; i < ticks.length; i++) {
      expect((ticks[i] as number) - (ticks[i - 1] as number)).toBeGreaterThanOrEqual(1000 / 15 - 1e-6);
    }
    const late = luckyCueSchedule(plan, clock, 5000);
    expect(late.length).toBeLessThan(all.length);
    expect(late.every((cue) => cue.atMs >= 5000 - 40)).toBe(true);
    expect(late.some((cue) => cue.cue === "land")).toBe(true);
  });
});

describe("stage css", () => {
  it("never reports negative elapsed time", () => {
    expect(luckyElapsedMs(1000, 400)).toBe(0);
    expect(luckyElapsedMs(1000, 1600)).toBe(600);
  });

  it("keeps the stylesheet escape-safe and free of CSS-driven motion", () => {
    expect(LUCKY_STAGE_CSS).not.toContain("</");
    expect(LUCKY_STAGE_CSS).not.toContain(">");
    expect(LUCKY_STAGE_CSS).not.toMatch(/@keyframes|animation|transition|backdrop-filter|steps\(|(^|[\s;])filter:/);
    expect(LUCKY_STAGE_CSS).toContain("width: 1080px");
  });

  it("renders the face, plate and pill boxes the label fit and the bottom stack measure", () => {
    // A rule's body, from its own line (so `.lucky-face {` is not `.lucky-reel__win .lucky-face {`).
    const rule = (selector: string) => {
      const start = LUCKY_STAGE_CSS.indexOf(`
${selector} {`);
      expect(start, selector).toBeGreaterThanOrEqual(0);
      return LUCKY_STAGE_CSS.slice(start, LUCKY_STAGE_CSS.indexOf("}", start));
    };
    const spotlight = LUCKY_CARD_GEOMETRY.spotlight;
    const topcard = LUCKY_CARD_GEOMETRY.topcard;
    const reel = LUCKY_REEL_GEOMETRY;
    expect(rule(".lucky-face")).toContain(`padding: ${spotlight.padY}px ${spotlight.padX}px;`);
    expect(rule(".lucky-face")).toContain(`border: ${spotlight.border}px solid`);
    expect(rule('.lucky-face[data-variant="topcard"]')).toContain(`padding: ${topcard.padY}px ${topcard.padX}px;`);
    expect(rule('.lucky-face[data-variant="topcard"]')).toContain(`border-width: ${topcard.border}px;`);
    expect(rule('.lucky-face[data-variant="reel"]')).toContain(`padding: ${reel.padY}px ${reel.padX}px;`);
    expect(rule('.lucky-face[data-variant="reel"]')).toContain(`border-width: ${reel.border}px;`);
    expect(rule(".lucky-face__label")).toContain("padding: 0 0.12em;");

    const plate = LUCKY_PLATE_BOX;
    expect(rule(".lucky-plate")).toContain(`max-width: ${plate.maxWidth}px;`);
    expect(rule(".lucky-plate")).toContain(`padding: ${plate.padTop}px ${plate.padX}px ${plate.padBottom}px;`);
    expect(rule(".lucky-plate")).toContain(`border: ${plate.border}px solid`);
    expect(rule(".lucky-plate__title")).toContain(`font-size: ${plate.titlePx}px;`);
    expect(rule(".lucky-plate__title")).toContain(`line-height: ${plate.titleLineHeight};`);
    // The label fills the plate's content box (no wider max-width of its own), so the fit's width is the box's.
    expect(rule(".lucky-plate__label")).toContain("max-width: 100%;");
    expect(rule(".lucky-plate__label")).toContain("padding: 0 0.12em;");
    expect(rule(".lucky-plate__label")).toContain(`line-height: ${plate.labelLineHeight};`);
    expect(rule(".lucky-plate__label")).toContain(`-webkit-line-clamp: ${plate.labelMaxLines};`);

    // The pill is as tall as its avatar plus its padding and border: 52 + 2 × (6 + 3) = 70.
    expect(rule(".lucky-by")).toContain(`padding: ${LUCKY_BY_BOX.padY}px 26px ${LUCKY_BY_BOX.padY}px`);
    expect(rule(".lucky-by")).toContain(`border: ${LUCKY_BY_BOX.border}px solid`);
    expect(rule(".lucky-by__avatar")).toContain(`height: ${LUCKY_BY_BOX.avatar}px;`);
    expect(LUCKY_BY_HEIGHT).toBe(70);
  });

  it("never sets on-stream text under 32 px", () => {
    const sizes = [...LUCKY_STAGE_CSS.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((match) => Number(match[1]));
    expect(sizes.length).toBeGreaterThan(5);
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(32);
  });

  it("keeps every glow soft: blur ≤ 24 px on the theme glow colours", () => {
    const glows = [
      ...LUCKY_STAGE_CSS.matchAll(/(-?\d+)(?:px)? (-?\d+)(?:px)? (\d+)px(?: -?\d+px)? var\(--lucky-[a-z-]*glow\)/g),
    ];
    expect(glows.length).toBeGreaterThan(3);
    for (const glow of glows) expect(Number(glow[3])).toBeLessThanOrEqual(MAX_GLOW_BLUR_PX);
  });
});

describe("wheel overlays on the winning slice", () => {
  /** `top` at `alpha` over an opaque `base` (sRGB source-over, like the browser). */
  const over = (base: string, top: string, alpha: number): string => {
    const b = parseLuckyColor(base);
    const t = parseLuckyColor(top);
    if (!b || !t) throw new Error(`colour ${base} / ${top}`);
    const mix = (x: number, y: number) => Math.round(x * (1 - alpha) + y * alpha);
    return `rgb(${mix(b.r, t.r)}, ${mix(b.g, t.g)}, ${mix(b.b, t.b)})`;
  };

  it("keeps the winner's label ≥ 4.5:1 under its win tint and the gloss highlight, in every theme", () => {
    for (const id of LUCKY_THEMES) {
      const theme = LUCKY_THEME_TOKENS[id];
      // The same split as the stage root's data-scheme.
      const light = relativeLuminance(theme.surface[0]) > 0.5;
      const gloss = light ? LUCKY_WHEEL_OVERLAY.gloss.light : LUCKY_WHEEL_OVERLAY.gloss.dark;
      const sheen = light ? LUCKY_WHEEL_OVERLAY.sheen.light : LUCKY_WHEEL_OVERLAY.sheen.dark;
      // The win tint and the gloss sit over the label too; the sheen only under it.
      const text = over(over(theme.segmentText, theme.win, LUCKY_WHEEL_OVERLAY.winTint), "#ffffff", gloss);
      for (const slice of theme.segmentPalette) {
        // Both ends of the sheen: its lit band and its shaded edge.
        for (const shaded of [over(slice, "#ffffff", sheen.highlight), over(slice, "#000000", sheen.shade)]) {
          const ground = over(over(shaded, theme.win, LUCKY_WHEEL_OVERLAY.winTint), "#ffffff", gloss);
          expect(contrastRatio(text, ground), `${id} ${slice}`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        }
      }
    }
  });

  it("keeps the reduced-effects dividers within a 0.10 luminance step of every slice (no blur covers them)", () => {
    for (const id of LUCKY_THEMES) {
      const theme = LUCKY_THEME_TOKENS[id];
      const light = relativeLuminance(theme.surface[0]) > 0.5;
      const sheen = light ? LUCKY_WHEEL_OVERLAY.sheen.light : LUCKY_WHEEL_OVERLAY.sheen.dark;
      const divider = luckyWheelReducedDivider(theme);
      expect(divider.width).toBeGreaterThan(0);
      for (const slice of theme.segmentPalette) {
        // Over the bare slice and both ends of the sheen it is drawn on.
        for (const ground of [slice, over(slice, "#ffffff", sheen.highlight), over(slice, "#000000", sheen.shade)]) {
          const line = over(ground, divider.color, divider.opacity);
          const step = Math.abs(relativeLuminance(line) - relativeLuminance(ground));
          expect(step, `${id} ${slice}`).toBeLessThan(MAX_ADJACENT_LUMINANCE_DELTA);
        }
      }
    }
  });

  it("gives the pointer gem the win colour, or the accent override when the pointer is the win colour", () => {
    const midnight = LUCKY_THEME_TOKENS["midnight-gold"];
    expect(midnight.wheel.pointer).toBe(midnight.win);
    expect(luckyPointerGem(midnight, null)).toBe(midnight.accent);
    expect(luckyPointerGem(midnight, "#12ab34")).toBe("#12ab34");
    const glass = LUCKY_THEME_TOKENS["clean-glass"];
    expect(luckyPointerGem(glass, "#12ab34")).toBe(glass.win);
  });

  it("keeps every label ≥ 4.5:1 on the shaded slices while the wheel spins", () => {
    for (const id of LUCKY_THEMES) {
      const theme = LUCKY_THEME_TOKENS[id];
      const light = relativeLuminance(theme.surface[0]) > 0.5;
      const sheen = light ? LUCKY_WHEEL_OVERLAY.sheen.light : LUCKY_WHEEL_OVERLAY.sheen.dark;
      for (const slice of theme.segmentPalette) {
        for (const ground of [over(slice, "#ffffff", sheen.highlight), over(slice, "#000000", sheen.shade)]) {
          expect(contrastRatio(theme.segmentText, ground), `${id} ${slice}`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        }
      }
    }
  });
});

describe("card faces and emblems", () => {
  const variants: CardFaceVariant[] = ["spotlight", "topcard", "reel"];
  const heights: Record<CardFaceVariant, number> = { spotlight: 320, topcard: 420, reel: 260, tile: 200 };

  it("gives every theme glyph a path, and takes a monogram only from a letter", () => {
    for (const id of LUCKY_THEMES) expect(LUCKY_GLYPH_PATHS[LUCKY_THEME_TOKENS[id].emblem.glyph]).toMatch(/^M /);
    expect(luckyMonogram("tornado")).toBe("T");
    expect(luckyMonogram("  écume")).toBe("É");
    expect(luckyMonogram("ゾンビ出現")).toBe("ゾ");
    // A value or a pictograph is not an initial: the medallion shows the theme glyph instead.
    expect(luckyMonogram("10 star jumps")).toBeNull();
    expect(luckyMonogram("🌪 Tornado")).toBeNull();
    expect(luckyMonogram("   ")).toBeNull();
  });

  it("never shrinks the label for the focal point, and keeps the monogram at on-stream size", () => {
    // The monogram is half the medallion; it only shows from LUCKY_MEDALLION_MONOGRAM_MIN_PX up.
    expect(LUCKY_MEDALLION_MONOGRAM_MIN_PX * 0.5).toBeGreaterThanOrEqual(32);
    const labels = [...LUCKY_FIXTURE_LABELS, "A", "Reverse Controls For Thirty Seconds And Then Some More"];
    for (const variant of variants) {
      for (const label of labels) {
        for (const withOdds of [false, true]) {
          const fit = luckyFaceLabel(label, variant);
          const focal = luckyFaceFocalPx(fit, variant, withOdds);
          // Either no focal point or one big enough to read; the label is the fit for the whole card either way.
          expect(focal === 0 || focal >= 44, `${variant} ${label}`).toBe(true);
          // Everything stacked inside the frame (border + vertical padding) fits the card.
          const frame = { spotlight: 2 * 24, topcard: 2 * 33, reel: 2 * 19, tile: 2 * 18 }[variant];
          const used = frame + focal + 10 + fit.lines * fit.fontPx * 1.12 + (withOdds ? 52 : 0);
          expect(used, `${variant} ${label} ${withOdds}`).toBeLessThanOrEqual(heights[variant]);
        }
      }
    }
    // A short label leaves room for a full-size medallion on every variant.
    for (const variant of variants) {
      expect(luckyFaceFocalPx(luckyFaceLabel("Tornado", variant), variant, true)).toBeGreaterThanOrEqual(68);
    }
    expect(fitCardLabel("Tornado", "spotlight").hidden).toBe(false);
  });

  it("gives every face of a strip or grid one focal size, refitting only the labels that need it", () => {
    const frame = { spotlight: 2 * 24, topcard: 2 * 33, reel: 2 * 19, tile: 2 * 18 } as const;
    const stress = [...LUCKY_FIXTURE_LABELS, "Reverse Controls For Thirty Seconds And Then Some More"];
    for (const variant of variants) {
      for (const withOdds of [false, true]) {
        const items = stress.map((label) => ({ label, oddsLabel: "12%" }));
        const focal = luckyFacesFocalPx(items, variant, withOdds);
        // Never under the monogram size, so a strip never mixes initials and bare glyphs.
        expect(focal, variant).toBeGreaterThanOrEqual(LUCKY_MEDALLION_MONOGRAM_MIN_PX);
        for (const { label } of items) {
          const fit = luckyFaceLabelFor(label, variant, focal, withOdds);
          expect(fit.hidden, `${variant} ${label}`).toBe(false);
          expect(fit.fontPx).toBeGreaterThanOrEqual(32);
          const used = frame[variant] + focal + 16 + fit.lines * fit.fontPx * 1.15 + (withOdds ? 52 : 0);
          expect(used, `${variant} ${label} ${withOdds}`).toBeLessThanOrEqual(heights[variant]);
          // A label that already fitted beside the shared focal point keeps its own fit.
          const own = luckyFaceLabel(label, variant);
          if (luckyFaceFocalPx(own, variant, withOdds) >= focal) expect(fit).toEqual(own);
        }
      }
    }
  });

  it("lays every face of a play out alike: one focal size over one caption block that fits every label", () => {
    const frame = { spotlight: 2 * 24, topcard: 2 * 33, reel: 2 * 19, tile: 2 * 18 } as const;
    const decks = [
      LUCKY_FIXTURE_LABELS.slice(0, 6),
      [...LUCKY_FIXTURE_LABELS],
      ["Tornado", "Night Falls"],
      ["Reverse Controls For Thirty Seconds And Then Some More", "A"],
    ];
    for (const variant of variants) {
      for (const withOdds of [false, true]) {
        for (const labels of decks) {
          const items = labels.map((label) => ({ label, oddsLabel: "12%" }));
          const layout = luckyFacesLayout(items, variant, withOdds);
          expect(layout.focalPx).toBe(luckyFacesFocalPx(items, variant, withOdds));
          let tallest = 0;
          for (const { label } of items) {
            const caption = luckyFaceCaptionPx(luckyFaceLabelFor(label, variant, layout.focalPx, withOdds));
            expect(caption, `${variant} ${label}`).toBeLessThanOrEqual(layout.captionPx);
            tallest = Math.max(tallest, caption);
          }
          // The block is exactly the tallest label, and the whole stack still fits inside the card's frame.
          expect(layout.captionPx).toBe(tallest);
          const used = frame[variant] + layout.focalPx + 10 + layout.captionPx + (withOdds ? 52 : 0);
          expect(used, `${variant} ${labels.join("|")} ${withOdds}`).toBeLessThanOrEqual(heights[variant]);
        }
      }
    }
    // One-line labels only: a one-line block, so a short deck keeps its labels tight under the focal point.
    const short = luckyFacesLayout([{ label: "Tornado", oddsLabel: "" }], "spotlight", false);
    expect(short.captionPx).toBe(Math.ceil(40 * 1.12));
  });
});

describe("spotlight reveal layout", () => {
  const STAGE = 1080;
  const spotlight = LUCKY_CARD_GEOMETRY.spotlight;
  /** The selector frame's half height around the 1.3× winner (12 px margin a side, scaled with the card). */
  const FRAME_HALF_H = ((spotlight.height + 24) / 2) * LUCKY_CARD_GEOMETRY.winnerScale;

  function spotlightPlay(label: string, options: { upNext: boolean; attribution: boolean }): LuckyPlayMessage {
    const base = buildLuckyFixturePlay({ design: "spotlight", count: 9, queued: 2 });
    if (!base) throw new Error("fixture");
    return {
      ...base,
      items: base.items.map((item) => (item.id === base.winnerId ? { ...item, label } : item)),
      strings: { ...base.strings, upNext: options.upNext ? base.strings.upNext : null },
      style: { ...base.style, showAttribution: options.attribution },
    };
  }

  it("keeps the plate clear of the attribution pill and of the winner's frame, whatever the label", () => {
    const labels = [
      "Tornado",
      "Spawn Exploding Chickens",
      "Big Head Mode For Everyone",
      "Reverse Controls For Thirty Seconds",
      "Reverse Controls For Thirty Seconds And Then Some More",
    ];
    for (const label of labels) {
      for (const upNext of [true, false]) {
        for (const attribution of [true, false]) {
          const play = spotlightPlay(label, { upNext, attribution });
          const revealY = luckySpotlightRevealY(play);
          const plateTop = luckySpotlightPlateTop(revealY);
          const plateBottom = plateTop + luckyPlateHeightPx(fitPlateLabel(label), false);
          const stack = luckyBottomStack(play);
          const context = `${label} upNext=${upNext} by=${attribution}`;
          // The plate ends above whatever the bottom stack shows (the pill, else "Next up", else the edge).
          expect(plateBottom, context).toBeLessThanOrEqual(STAGE - stack.aboveBy);
          if (attribution) expect(plateBottom, context).toBeLessThan(STAGE - stack.byBottom - LUCKY_BY_HEIGHT);
          // It never slides under the 1.3× winner's selector frame, and the title above stays on stage.
          expect(plateTop - (revealY + FRAME_HALF_H), context).toBeGreaterThanOrEqual(16);
          expect(revealY - (spotlight.height * LUCKY_CARD_GEOMETRY.winnerScale) / 2 - 104, context).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps the default composition when the plate fits, and lifts the whole reveal when it does not", () => {
    const short = spotlightPlay("Tornado", { upNext: true, attribution: true });
    expect(luckySpotlightRevealY(short)).toBe(500);
    expect(luckySpotlightPlateTop(500)).toBe(754);
    // A two-line plate at 72 px (198.4 px) from 754 would end at 952: under the pill (934-1004) with "Next up".
    const long = spotlightPlay("Spawn Exploding Chickens", { upNext: true, attribution: true });
    expect(fitPlateLabel("Spawn Exploding Chickens")).toMatchObject({ fontPx: 72, lines: 2 });
    expect(luckySpotlightRevealY(long)).toBeLessThan(500);
    // Without "Next up" the pill sits lower and the same plate fits at the default spot.
    expect(luckySpotlightRevealY(spotlightPlay("Spawn Exploding Chickens", { upNext: false, attribution: true }))).toBe(
      500,
    );
  });
});
