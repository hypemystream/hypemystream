import { describe, expect, it } from "vitest";
import {
  FOLLOWER_ALERT_DESIGNS,
  GIFT_SPOT_DESIGNS,
  LAST_VIEWER_DESIGNS,
  LEADER_DESIGNS,
  LEADER_LIST_DESIGNS,
  renderFollowerAlertWords,
  STREAM_OVERLAY_CATALOG,
  STREAM_OVERLAY_REGISTRY,
  STREAM_OVERLAY_TYPES,
  safeMediaUrl,
  sanitizeFollowerAlertLiveState,
  sanitizeFollowerAlertStyle,
  sanitizeGiftSpotLiveState,
  sanitizeLeaderConfig,
  sanitizeLeaderLiveState,
  viewerInitial,
} from "./index";

describe("the type catalog", () => {
  it("every catalog entry is a shipped type, and every type is ready", () => {
    for (const entry of STREAM_OVERLAY_CATALOG) {
      expect(STREAM_OVERLAY_TYPES).toContain(entry.id);
      expect(entry.status).toBe("ready");
    }
    expect(new Set(STREAM_OVERLAY_CATALOG.map((e) => e.id)).size).toBe(STREAM_OVERLAY_TYPES.length);
  });

  it("every type's defaults survive its own sanitizers", () => {
    for (const type of STREAM_OVERLAY_TYPES) {
      const def = STREAM_OVERLAY_REGISTRY[type] as unknown as {
        defaultStyle: unknown;
        defaultConfig: () => unknown;
        sanitizeStyle: (raw: unknown) => unknown;
        sanitizeDefaultConfig: (raw: unknown) => unknown;
        sanitizeLiveState: (raw: unknown) => unknown;
        initialState: (config: unknown, visible: boolean) => unknown;
        perGame: boolean;
      };
      expect(def.sanitizeStyle(def.defaultStyle)).toEqual(def.defaultStyle);
      expect(def.sanitizeDefaultConfig(def.defaultConfig())).toEqual(def.defaultConfig());
      const initial = def.initialState(def.defaultConfig(), true);
      expect(def.sanitizeLiveState(initial)).toEqual(initial);
      expect(def.perGame).toBe(type.endsWith("_goal"));
    }
  });

  it("goal types default to their own words", () => {
    expect(STREAM_OVERLAY_REGISTRY.share_goal.defaultConfig().label).toBe("Share goal");
    expect(STREAM_OVERLAY_REGISTRY.coin_goal.defaultConfig("Münzen").label).toBe("Münzen");
    expect(STREAM_OVERLAY_REGISTRY.follower_goal.sanitizeDefaultConfig({ goal: 20 }).label).toBe("Follower goal");
  });

  it("every family has several designs", () => {
    for (const designs of [
      FOLLOWER_ALERT_DESIGNS,
      LEADER_DESIGNS,
      LEADER_LIST_DESIGNS,
      GIFT_SPOT_DESIGNS,
      LAST_VIEWER_DESIGNS,
    ]) {
      expect(designs.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("sanitizers", () => {
  it("allows https media and local audio data URLs, never unsafe schemes", () => {
    expect(safeMediaUrl("https://p16.tiktokcdn.com/a.webp")).toBe("https://p16.tiktokcdn.com/a.webp");
    expect(safeMediaUrl("data:audio/wav;base64,UklGRg==")).toBe("data:audio/wav;base64,UklGRg==");
    expect(safeMediaUrl("data:audio/wav;base64,UklGRgA")).toBeNull();
    expect(safeMediaUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeNull();
    expect(safeMediaUrl("http://x.com/a.png")).toBeNull();
    expect(safeMediaUrl("javascript:alert(1)")).toBeNull();
    expect(safeMediaUrl('https://x.com/"a')).toBeNull();
  });

  it("follower alert style clamps time and volume and drops a bad sound", () => {
    const style = sanitizeFollowerAlertStyle({ displaySeconds: 99, volume: -5, sound: { id: "a", url: "ftp://x" } });
    expect(style.displaySeconds).toBe(15);
    expect(style.volume).toBe(0);
    expect(style.sound).toBeNull();
    const ok = sanitizeFollowerAlertStyle({ sound: { id: "a1", url: "https://s.supabase.co/x.mp3", name: "Ding" } });
    expect(ok.sound).toEqual({ id: "a1", url: "https://s.supabase.co/x.mp3", name: "Ding" });
  });

  it("follower alert state keeps the last few alerts in order", () => {
    const recent = Array.from({ length: 8 }, (_, i) => ({ seq: 8 - i, viewer: { name: `v${8 - i}`, avatar: null } }));
    const state = sanitizeFollowerAlertLiveState({ seq: 8, recent });
    expect(state?.recent.map((r) => r.seq)).toEqual([4, 5, 6, 7, 8]);
    expect(state?.seq).toBe(8);
  });

  it("leader config: lists are 1-10 (default 3), singles are 1, keep for the day is off by default", () => {
    expect(sanitizeLeaderConfig({}, true)).toEqual({ count: 3, keepForDay: false });
    expect(sanitizeLeaderConfig({ count: 50, keepForDay: true }, true)).toEqual({ count: 10, keepForDay: true });
    expect(sanitizeLeaderConfig({ count: 5 }, false)).toEqual({ count: 1, keepForDay: false });
  });

  it("leader state is capped at its slots", () => {
    const entries = Array.from({ length: 6 }, (_, i) => ({ viewer: { name: `v${i}`, avatar: null }, value: 10 - i }));
    expect(sanitizeLeaderLiveState({ entries, slots: 3 })?.entries).toHaveLength(3);
  });

  it("a gift spot without a gift has no viewer", () => {
    expect(sanitizeGiftSpotLiveState({ gift: null, viewer: { name: "a" } })).toEqual({
      gift: null,
      viewer: null,
      visible: true,
    });
  });

  it("words and initials", () => {
    expect(renderFollowerAlertWords("{name} just followed!", "Ana")).toBe("Ana just followed!");
    expect(viewerInitial("@zoë")).toBe("Z");
    expect(viewerInitial("")).toBe("?");
  });
});
