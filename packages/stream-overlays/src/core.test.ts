import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIKE_GOAL_STYLE,
  LIKE_GOAL_DESIGNS,
  OVERLAY_SIZE_PX,
  STREAM_OVERLAY_CATALOG,
  STREAM_OVERLAY_REGISTRY,
  STREAM_OVERLAY_SOURCE_SIZE,
  STREAM_OVERLAY_TYPES,
  advanceLikeGoalTrack,
  likeGoalFill,
  likeGoalLadder,
  likeGoalStateOf,
  renderLikeGoalWords,
  resolveLikeGoal,
  resolvedLikeGoalKey,
  sanitizeLikeGoalDefaultConfig,
  sanitizeLikeGoalGameConfig,
  sanitizeLikeGoalLiveState,
  sanitizeLikeGoalStyle,
  seedLikeGoalTrack,
  splitLikeGoalTemplate,
  streamOverlayFontHref,
} from "./index";
import type { LikeGoalRule } from "./index";

const add = (goal: number, addAmount: number | null = null): LikeGoalRule => ({ goal, onComplete: "add", addAmount });

describe("ladders", () => {
  it("add N defaults to the goal size, double doubles, stop has one goal", () => {
    expect(likeGoalLadder(add(2000))).toEqual([2000, 4000, 6000]);
    expect(likeGoalLadder(add(2000, 500))).toEqual([2000, 2500, 3000]);
    expect(likeGoalLadder({ goal: 2000, onComplete: "double", addAmount: null })).toEqual([2000, 4000, 8000]);
    expect(likeGoalLadder({ goal: 2000, onComplete: "stop", addAmount: null })).toEqual([2000]);
  });

  it("seeding never fires and lands on the right goal", () => {
    const track = seedLikeGoalTrack(add(1000), 2500);
    expect(track).toEqual({ total: 2500, index: 2, start: 2000 });
    const state = likeGoalStateOf(add(1000), track, "Go", true);
    expect(state).toMatchObject({ current: 2500, goal: 3000, from: 2000, reached: false });
    expect(likeGoalFill(state)).toBeCloseTo(0.5);
  });

  it("advance counts goals reached and caps the fires per sample", () => {
    const rule = add(100);
    const first = advanceLikeGoalTrack(seedLikeGoalTrack(rule, 0), rule, 150);
    expect(first.hits).toBe(1);
    const burst = advanceLikeGoalTrack(first.track, rule, 2000);
    expect(burst.hits).toBe(3);
    // The extra goals are finished silently: the bar is on the right goal.
    expect(burst.track.start).toBe(2000);
  });

  it("stop fires once and then stays full", () => {
    const rule: LikeGoalRule = { goal: 500, onComplete: "stop", addAmount: null };
    const a = advanceLikeGoalTrack(seedLikeGoalTrack(rule, 400), rule, 600);
    expect(a.hits).toBe(1);
    const b = advanceLikeGoalTrack(a.track, rule, 5000);
    expect(b.hits).toBe(0);
    expect(likeGoalStateOf(rule, b.track, "", true)).toMatchObject({ reached: true, goal: 500, current: 5000 });
    // A room already past a stop goal seeds as reached, never fires.
    expect(likeGoalStateOf(rule, seedLikeGoalTrack(rule, 900), "", true).reached).toBe(true);
  });

  it("a room total that goes down never advances backwards", () => {
    const rule = add(100);
    const r = advanceLikeGoalTrack(seedLikeGoalTrack(rule, 250), rule, 10);
    expect(r).toEqual({ track: { total: 250, index: 2, start: 200 }, hits: 0 });
  });
});

describe("resolve", () => {
  const overlay = {
    defaultConfig: sanitizeLikeGoalDefaultConfig({ goal: 300, label: "Likes" }),
    games: [
      {
        gameId: "g1",
        config: sanitizeLikeGoalGameConfig({ goal: 2000, label: "Reset", event: { commandCode: "game/reset" } }),
      },
    ],
  };

  it("uses the game's own config, else Other games without an event", () => {
    expect(resolveLikeGoal(overlay, "g1")).toMatchObject({ source: "game", label: "Reset", rule: { goal: 2000 } });
    const other = resolveLikeGoal(overlay, "g2");
    expect(other).toMatchObject({ source: "default", label: "Likes", event: null, rule: { goal: 300 } });
    expect(resolvedLikeGoalKey(resolveLikeGoal(overlay, "g1"))).not.toBe(resolvedLikeGoalKey(other));
  });
});

describe("sanitize", () => {
  it("keeps the like goal's text options and gives old styles today's look (#208)", () => {
    expect(sanitizeLikeGoalStyle({})).toMatchObject({
      width: "normal",
      outline: "normal",
      outlineColor: "#000000",
      textBg: "none",
    });
    expect(
      sanitizeLikeGoalStyle({ width: "fit", outline: "thick", outlineColor: "#ff0000", textBg: "solid" }),
    ).toMatchObject({ width: "fit", outline: "thick", outlineColor: "#FF0000", textBg: "solid" });
    expect(sanitizeLikeGoalStyle({ width: "huge", outline: 3, outlineColor: "red", textBg: "x" })).toMatchObject({
      width: "normal",
      outline: "normal",
      outlineColor: "#000000",
      textBg: "none",
    });
  });

  it("drops unknowns, maps flash to glow and restart to add", () => {
    const style = sanitizeLikeGoalStyle({ design: "nope", celebrate: "flash", font: "luckiest", textColor: "#abcdef" });
    expect(style).toMatchObject({ design: "pill", celebrate: "glow", font: "luckiest", textColor: "#ABCDEF" });
    expect(sanitizeLikeGoalStyle({ template: "   " }).template).toBe(DEFAULT_LIKE_GOAL_STYLE.template);
    expect(sanitizeLikeGoalGameConfig({ onComplete: "restart", addAmount: 5 })).toMatchObject({
      onComplete: "add",
      addAmount: null,
    });
  });

  it("goal-reached sound: silent by default, https only, volume clamped", () => {
    expect(sanitizeLikeGoalStyle({})).toMatchObject({ sound: null, volume: 80 });
    // A style saved before sounds existed reads as silent.
    expect(sanitizeLikeGoalStyle({ design: "card" }).sound).toBeNull();
    expect(sanitizeLikeGoalStyle({ sound: { id: "a", url: "http://x.com/a.mp3" }, volume: 150 })).toMatchObject({
      sound: null,
      volume: 100,
    });
    expect(
      sanitizeLikeGoalStyle({ sound: { id: "a1", url: "https://s.supabase.co/x.mp3", name: "Ding" }, volume: -3 }),
    ).toMatchObject({ sound: { id: "a1", url: "https://s.supabase.co/x.mp3", name: "Ding" }, volume: 0 });
  });

  it("clamps goals, labels and event repeats", () => {
    const config = sanitizeLikeGoalGameConfig({
      goal: 0,
      label: "x".repeat(80),
      event: { commandId: "c1", commandCode: "a/b", commandParams: { n: 3, bad: {} }, times: 99 },
    });
    expect(config.goal).toBe(1);
    expect(config.label).toHaveLength(40);
    expect(config.event).toEqual({ commandId: "c1", commandCode: "a/b", commandParams: { n: "3" }, times: 10 });
  });

  it("refuses a live state without a goal", () => {
    expect(sanitizeLikeGoalLiveState({ current: 5 })).toBeNull();
    expect(sanitizeLikeGoalLiveState({ current: -5, goal: 10, from: 50 })).toMatchObject({ current: 0, from: 9 });
  });
});

describe("words", () => {
  const state = { current: 1240, goal: 2000, from: 0, label: "Reset Game", reached: false, visible: true };
  it("fills every tag with locale numbers", () => {
    expect(renderLikeGoalWords("{current} / {goal} - {label}", state, "en-US")).toBe("1,240 / 2,000 - Reset Game");
    expect(renderLikeGoalWords("{left} left ({percent}) {target} {nope}", state, "en-US")).toBe(
      "760 left (62%) 2,000 {nope}",
    );
  });
  it("splits templates into chips", () => {
    expect(splitLikeGoalTemplate("{current} / {target}")).toEqual([
      { kind: "token", token: "current" },
      { kind: "text", text: " / " },
      { kind: "token", token: "goal" },
    ]);
  });
});

describe("registry", () => {
  it("has a definition for every type, and every ready catalog entry is a type", () => {
    for (const type of STREAM_OVERLAY_TYPES) expect(STREAM_OVERLAY_REGISTRY[type].type).toBe(type);
    for (const entry of STREAM_OVERLAY_CATALOG) {
      if (entry.status === "ready") expect(STREAM_OVERLAY_TYPES as readonly string[]).toContain(entry.id);
    }
  });

  it("recommends TikTok LIVE Studio's default Link size", () => {
    expect(STREAM_OVERLAY_SOURCE_SIZE).toEqual({ width: 800, height: 600 });
  });

  it("loads fonts from fonts.bunny.net, none for system fonts", () => {
    expect(streamOverlayFontHref("luckiest")).toContain("fonts.bunny.net");
    expect(streamOverlayFontHref("system")).toBeNull();
  });
});
