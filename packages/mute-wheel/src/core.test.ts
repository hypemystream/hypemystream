import {
  DEFAULT_MUTE_WHEEL_CONFIG,
  type MuteWheelLiveFrame,
  applyMuteWheelResult,
  mergeMuteWheelConfig,
  parseMuteWheelLiveFrame,
  pickMuteWheelSegment,
  sanitizeMuteWheelConfig,
} from "@hms/api-contract";
import {
  MUTE_WHEEL_DESIGNS,
  MUTE_WHEEL_DESIGN_SIZE,
  MUTE_WHEEL_LEGACY_DESIGNS,
  MUTE_WHEEL_THEMES,
  isMuteWheelLuckyDesign,
} from "@hms/api-contract";
import { LUCKY_THEMES } from "@hms/lucky";
import { describe, expect, it } from "vitest";
import { buildMuteTrack, muteSpinEase, muteWheelFontHref, muteWheelFontHrefs, trackWinnerIndex } from "./index";
import { MUTE_WHEEL_DESIGN_DEFS } from "./stage/designs";
import { EMPTY_ANCHORS, anchorFrame, formatMuteClock } from "./stage/timeline";

const play = { stacking: "add" as const, maxMuteSeconds: 600 };
const segs = [
  { label: "", seconds: 10, weight: 1, color: "#111111" },
  { label: "", seconds: 20, weight: 0, color: "#222222" },
  { label: "", seconds: 30, weight: 3, color: "#333333" },
];

describe("mute arithmetic", () => {
  it("stacks, caps, subtracts and clears", () => {
    let s = applyMuteWheelResult({ remainingMs: 0, totalMs: 0 }, "mute", 30, play);
    expect(s).toEqual({ remainingMs: 30_000, totalMs: 30_000 });
    s = applyMuteWheelResult({ remainingMs: 10_000, totalMs: 30_000 }, "mute", 30, play);
    expect(s.remainingMs).toBe(40_000);
    expect(applyMuteWheelResult(s, "mute", 3600, play).remainingMs).toBe(600_000);
    expect(applyMuteWheelResult(s, "mute", 5, { ...play, stacking: "longest" }).remainingMs).toBe(40_000);
    expect(applyMuteWheelResult(s, "mute", 5, { ...play, stacking: "replace" }).remainingMs).toBe(5_000);
    expect(applyMuteWheelResult(s, "demute", 100, play)).toEqual({ remainingMs: 0, totalMs: 0 });
    expect(applyMuteWheelResult(s, "demute", 10, play).remainingMs).toBe(30_000);
    expect(applyMuteWheelResult(s, "unmute", 0, play).remainingMs).toBe(0);
  });

  it("picks by weight and never a zero-weight segment", () => {
    expect(pickMuteWheelSegment(segs, () => 0)).toBe(0);
    expect(pickMuteWheelSegment(segs, () => 0.3)).toBe(2);
    expect(pickMuteWheelSegment(segs, () => 0.9999)).toBe(2);
    expect(pickMuteWheelSegment([{ weight: 0 }], () => 0.5)).toBeNull();
  });
});

describe("config sanitizing", () => {
  it("falls back to defaults and clamps", () => {
    const c = sanitizeMuteWheelConfig({ play: { spinMs: 99_999 }, style: { design: "nope", font: "Comic Sans" } });
    expect(c.play.spinMs).toBe(12_000);
    expect(c.style.design).toBe("classic-wheel");
    expect(c.style.theme).toBe("midnight-gold");
    expect(c.style.themeAccent).toBeNull();
    expect(c.style.font).toBe("Inter");
    expect(c.muteSegments).toHaveLength(DEFAULT_MUTE_WHEEL_CONFIG.muteSegments.length);
  });

  it("moves the retired designs to their closest replacement", () => {
    expect(MUTE_WHEEL_LEGACY_DESIGNS).toEqual({
      wheel: "classic-wheel",
      carousel: "time-reel",
      reel: "time-stack",
      pill: "mini-pill",
    });
    for (const [legacy, next] of Object.entries(MUTE_WHEEL_LEGACY_DESIGNS)) {
      expect(sanitizeMuteWheelConfig({ style: { design: legacy } }).style.design).toBe(next);
    }
    expect(sanitizeMuteWheelConfig({ style: { design: "orbit" } }).style.design).toBe("orbit");
  });

  it("sanitizes the Lucky theme and its accent override", () => {
    const c = sanitizeMuteWheelConfig({ style: { theme: "neon-arcade", themeAccent: "#ABC" } });
    expect(c.style.theme).toBe("neon-arcade");
    expect(c.style.themeAccent).toBe("#aabbcc");
    const bad = sanitizeMuteWheelConfig({ style: { theme: "vaporwave", themeAccent: "red" } });
    expect(bad.style.theme).toBe("midnight-gold");
    expect(bad.style.themeAccent).toBeNull();
    // Reset to the theme default through a patch.
    expect(mergeMuteWheelConfig(c, { style: { themeAccent: null } }).style.themeAccent).toBeNull();
  });

  it("merges nested style keys", () => {
    const c = mergeMuteWheelConfig(DEFAULT_MUTE_WHEEL_CONFIG, { style: { colors: { accent: "#ABC" } } });
    expect(c.style.colors.accent).toBe("#aabbcc");
    expect(c.style.colors.panel).toBe(DEFAULT_MUTE_WHEEL_CONFIG.style.colors.panel);
  });

  it("drops chat triggers without a command", () => {
    const c = sanitizeMuteWheelConfig({
      triggers: [{ trigger: "chat_command" }, { trigger: "gift", action: "demute" }],
    });
    expect(c.triggers).toHaveLength(1);
    expect(c.triggers[0].action).toBe("demute");
  });
});

describe("track + timeline", () => {
  it("puts the winner at the winner index, deterministically", () => {
    const a = buildMuteTrack(segs, 2, 42, 40);
    expect(a[trackWinnerIndex(40)]).toBe(2);
    expect(buildMuteTrack(segs, 2, 42, 40)).toEqual(a);
  });

  it("eases from 0 to 1 without overshoot", () => {
    expect(muteSpinEase(0)).toBe(0);
    expect(muteSpinEase(1)).toBe(1);
    for (let t = 0; t <= 1; t += 0.05) expect(muteSpinEase(t)).toBeLessThanOrEqual(1);
  });

  it("keeps a spin's start across repeated polls and re-anchors the countdown only on real changes", () => {
    const frame = (elapsedMs: number, remainingMs: number): MuteWheelLiveFrame =>
      parseMuteWheelLiveFrame({
        v: 1,
        seq: 1,
        spin: { id: "s1", action: "mute", segments: segs, winner: 0, seed: 1, durationMs: 5000, elapsedMs },
        mute: { remainingMs, totalMs: 60_000 },
        sound: { enabled: false, volume: 0 },
      }) as MuteWheelLiveFrame;
    const a = anchorFrame(EMPTY_ANCHORS, frame(1000, 30_000), 10_000);
    const b = anchorFrame(a, frame(1450, 29_500), 10_480);
    expect(b.spin?.startAt).toBe(9000);
    expect(b.mute?.endAt).toBe(a.mute?.endAt);
    const c = anchorFrame(b, frame(1500, 45_000), 10_500);
    expect(c.mute?.endAt).toBe(55_500);
    expect(anchorFrame(c, null, 11_000).spin).toBeNull();
  });

  it("formats the clock rounding up", () => {
    expect(formatMuteClock(44_100)).toBe("0:45");
    expect(formatMuteClock(90_000)).toBe("1:30");
    expect(formatMuteClock(0)).toBe("0:00");
  });

  it("only fetches non-system fonts", () => {
    expect(muteWheelFontHref("Arial Black")).toBeNull();
    expect(muteWheelFontHref("Space Grotesk")).toContain("space-grotesk");
  });
});

describe("designs", () => {
  it("uses the same theme ids as the Lucky widgets", () => {
    expect([...MUTE_WHEEL_THEMES]).toEqual([...LUCKY_THEMES]);
  });

  it("gives every design a canvas, a spinner, a time box and a tick count", () => {
    const spin = {
      id: "s",
      action: "mute" as const,
      segments: segs,
      winner: 2,
      seed: 42,
      durationMs: 5000,
      elapsedMs: 0,
      viewer: null,
    };
    for (const design of MUTE_WHEEL_DESIGNS) {
      expect(MUTE_WHEEL_DESIGN_SIZE[design].width).toBeGreaterThan(0);
      const def = MUTE_WHEEL_DESIGN_DEFS[design];
      expect(typeof def.Spinner).toBe("function");
      expect(typeof def.Timer).toBe("function");
      const ticks = def.ticks(spin);
      expect(Number.isInteger(ticks) && ticks > 0).toBe(true);
      expect(def.ticks(spin)).toBe(ticks);
    }
  });

  it("loads the theme fonts for Lucky designs, the show face for Prime Time / Sticker Bomb, the font for Mini Pill", () => {
    const base = DEFAULT_MUTE_WHEEL_CONFIG.style;
    expect(isMuteWheelLuckyDesign("card-fan")).toBe(true);
    expect(isMuteWheelLuckyDesign("prime-time")).toBe(false);
    expect(muteWheelFontHrefs({ ...base, design: "classic-wheel", theme: "neon-arcade" }).join()).toContain("bangers");
    expect(muteWheelFontHrefs({ ...base, design: "prime-time" })).toEqual([muteWheelFontHref("Luckiest Guy")]);
    expect(muteWheelFontHrefs({ ...base, design: "mini-pill", font: "Sora" })).toEqual([muteWheelFontHref("Sora")]);
    expect(muteWheelFontHrefs({ ...base, design: "mini-pill", font: "Arial Black" })).toEqual([]);
  });
});
