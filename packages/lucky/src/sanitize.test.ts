import { describe, expect, it } from "vitest";
import { LUCKY_MAX_ENTRIES, luckyAcceptedTriggerTypes } from "./constants";
import {
  DEFAULT_LUCKY_PLAY_CONFIG,
  DEFAULT_LUCKY_STYLE,
  createLuckyChallengeEntry,
  createLuckyCommandEntry,
  isLuckyDesignFor,
  sanitizeLuckyEntries,
  sanitizeLuckyPlayConfig,
  sanitizeLuckyStyle,
} from "./sanitize";
import type { LuckyCommandEntry } from "./types";

const command = (extra: Record<string, unknown> = {}) => ({ type: "command", commandCode: "tornado", ...extra });

describe("sanitizeLuckyStyle", () => {
  it("turns old {} and junk into the per-kind defaults", () => {
    expect(sanitizeLuckyStyle("wheel", {})).toEqual(DEFAULT_LUCKY_STYLE.wheel);
    expect(sanitizeLuckyStyle("cards", null)).toEqual(DEFAULT_LUCKY_STYLE.cards);
    expect(sanitizeLuckyStyle("cards", "junk")).toEqual(DEFAULT_LUCKY_STYLE.cards);
    expect(DEFAULT_LUCKY_STYLE.wheel.showOdds).toBe(false);
    expect(DEFAULT_LUCKY_STYLE.cards.showOdds).toBe(true);
    expect(DEFAULT_LUCKY_STYLE.wheel.holdMs).toBe(2200);
    expect(DEFAULT_LUCKY_STYLE.cards.holdMs).toBe(1600);
    expect(DEFAULT_LUCKY_STYLE.wheel.title).toBe("");
  });

  it("maps unknown or other-kind designs and unknown themes to the defaults", () => {
    expect(sanitizeLuckyStyle("wheel", { design: "pointer-ring" }).design).toBe("classic");
    expect(sanitizeLuckyStyle("wheel", { design: "spotlight" }).design).toBe("classic");
    expect(sanitizeLuckyStyle("cards", { design: "shell" }).design).toBe("spotlight");
    expect(sanitizeLuckyStyle("cards", { design: "topcard" }).design).toBe("topcard");
    expect(sanitizeLuckyStyle("wheel", { design: "reel" }).design).toBe("reel");
    expect(sanitizeLuckyStyle("wheel", { theme: "spooky" }).theme).toBe("midnight-gold");
    expect(sanitizeLuckyStyle("wheel", { theme: "neon-arcade" }).theme).toBe("neon-arcade");
    expect(isLuckyDesignFor("cards", "classic")).toBe(false);
    // A kind this build does not know (a frame from a newer desktop) is false, never a throw.
    expect(isLuckyDesignFor("dice" as never, "classic")).toBe(false);
  });

  it("clamps and validates every field, dropping unknown keys", () => {
    const style = sanitizeLuckyStyle("wheel", {
      accent: "#ABCDEF",
      title: `   ${"x".repeat(60)}   `,
      showAttribution: "yes",
      showOdds: true,
      holdMs: 99_999,
      sound: { enabled: false, volume: 7 },
      extra: "dropped",
    });
    expect(style.accent).toBe("#abcdef");
    expect(style.title).toHaveLength(40);
    expect(style.showAttribution).toBe(true);
    expect(style.showOdds).toBe(true);
    expect(style.holdMs).toBe(6000);
    expect(style.sound).toEqual({ enabled: false, volume: 1 });
    expect(Object.keys(style).sort()).toEqual(Object.keys(DEFAULT_LUCKY_STYLE.wheel).sort());
    expect(sanitizeLuckyStyle("wheel", { accent: "red" }).accent).toBeNull();
    expect(sanitizeLuckyStyle("wheel", { accent: "#abc" }).accent).toBeNull();
    expect(sanitizeLuckyStyle("wheel", { holdMs: Number.NaN }).holdMs).toBe(2200);
    expect(sanitizeLuckyStyle("wheel", { holdMs: 10 }).holdMs).toBe(1000);
    expect(sanitizeLuckyStyle("wheel", { sound: { volume: -1 } }).sound.volume).toBe(0);
  });
});

describe("sanitizeLuckyPlayConfig", () => {
  it("defaults to the owner's queue sizes", () => {
    expect(sanitizeLuckyPlayConfig({})).toEqual(DEFAULT_LUCKY_PLAY_CONFIG);
    expect(DEFAULT_LUCKY_PLAY_CONFIG).toEqual({
      maxQueue: 100,
      overflow: "instant",
      maxInstantBacklog: 50,
      gapMs: 1500,
      fireOn: "land",
      fastMode: true,
    });
  });

  it("clamps to the documented ranges (gapMs ≥ 800, maxQueue 1-500, backlog 0-200)", () => {
    expect(sanitizeLuckyPlayConfig({ gapMs: 0 }).gapMs).toBe(800);
    expect(sanitizeLuckyPlayConfig({ gapMs: 60_000 }).gapMs).toBe(10_000);
    expect(sanitizeLuckyPlayConfig({ maxQueue: 0 }).maxQueue).toBe(1);
    expect(sanitizeLuckyPlayConfig({ maxQueue: 9999 }).maxQueue).toBe(500);
    expect(sanitizeLuckyPlayConfig({ maxInstantBacklog: -3 }).maxInstantBacklog).toBe(0);
    expect(sanitizeLuckyPlayConfig({ maxInstantBacklog: 1000 }).maxInstantBacklog).toBe(200);
    expect(sanitizeLuckyPlayConfig({ maxQueue: Number.NaN }).maxQueue).toBe(100);
    expect(sanitizeLuckyPlayConfig({ maxQueue: 12.6 }).maxQueue).toBe(13);
    expect(sanitizeLuckyPlayConfig({ overflow: "drop", fireOn: "start", fastMode: false })).toMatchObject({
      overflow: "drop",
      fireOn: "start",
      fastMode: false,
    });
    expect(sanitizeLuckyPlayConfig({ overflow: "explode", fireOn: "later" })).toMatchObject({
      overflow: "instant",
      fireOn: "land",
    });
  });
});

describe("sanitizeLuckyEntries", () => {
  it("returns [] for non-arrays and drops non-objects and unknown types", () => {
    expect(sanitizeLuckyEntries("wheel", {})).toEqual([]);
    expect(sanitizeLuckyEntries("wheel", null)).toEqual([]);
    expect(sanitizeLuckyEntries("wheel", [1, "x", null, { type: "bundle", commandCode: "a" }])).toEqual([]);
  });

  it("reads a missing type as a command and fills every default", () => {
    const [entry] = sanitizeLuckyEntries("wheel", [{ id: "a", commandCode: " tornado " }]);
    expect(entry).toEqual({
      type: "command",
      id: "a",
      weight: 10,
      label: null,
      enabled: true,
      commandId: null,
      commandCode: "tornado",
      commandParams: {},
      keyboardKeys: null,
      keyboardDurationMs: null,
      recurrence: 1,
      delayMs: 0,
    });
  });

  it("drops commands without a code (or with an over-long one) and challenges without a label", () => {
    const entries = sanitizeLuckyEntries("cards", [
      command({ commandCode: "" }),
      command({ commandCode: "x".repeat(101) }),
      { type: "challenge", label: "   " },
      { type: "challenge" },
      { type: "challenge", label: " 10 star jumps " },
    ]);
    expect(entries).toEqual([{ type: "challenge", id: "e4", weight: 10, label: "10 star jumps", enabled: true }]);
  });

  it("clamps weight, recurrence, delay and the label", () => {
    const [entry] = sanitizeLuckyEntries("wheel", [
      command({ weight: 250, recurrence: 99, delayMs: -10, label: `  ${"L".repeat(40)} `, enabled: "no" }),
    ]) as LuckyCommandEntry[];
    expect(entry?.weight).toBe(100);
    expect(entry?.recurrence).toBe(10);
    expect(entry?.delayMs).toBe(0);
    expect(entry?.label).toHaveLength(32);
    expect(entry?.enabled).toBe(true);
    const [zero] = sanitizeLuckyEntries("wheel", [command({ weight: 0, label: "   ", delayMs: 70_000 })]);
    expect(zero?.weight).toBe(0);
    expect(zero?.label).toBeNull();
    expect((zero as LuckyCommandEntry).delayMs).toBe(60_000);
    expect(sanitizeLuckyEntries("wheel", [command({ weight: Number.NaN })])[0]?.weight).toBe(10);
  });

  it("gives missing ids e<index> and duplicates a deterministic suffix", () => {
    const entries = sanitizeLuckyEntries("wheel", [
      command({ id: "a" }),
      command({ id: "a" }),
      command(),
      command({ id: "a-2" }),
      command({ id: "x".repeat(80) }),
      command({ id: "x".repeat(70) }),
    ]);
    expect(entries.map((e) => e.id)).toEqual(["a", "a-2", "e2", "a-2-2", "x".repeat(64), `${"x".repeat(62)}-2`]);
    expect(sanitizeLuckyEntries("wheel", [command({ id: "a" }), command({ id: "a" })])).toEqual(
      sanitizeLuckyEntries("wheel", [command({ id: "a" }), command({ id: "a" })]),
    );
  });

  it("coerces params to strings within the caps (and parses the mapping rows' JSON string shape)", () => {
    const params: Record<string, unknown> = {
      count: 3,
      loud: true,
      name: "x".repeat(300),
      nested: { a: 1 },
      nan: Number.NaN,
    };
    params["k".repeat(65)] = "too long a key";
    for (let i = 0; i < 30; i++) params[`p${i}`] = String(i);
    const [entry] = sanitizeLuckyEntries("wheel", [command({ commandParams: params })]) as LuckyCommandEntry[];
    const out = entry?.commandParams ?? {};
    expect(out.count).toBe("3");
    expect(out.loud).toBe("true");
    expect(out.name).toHaveLength(200);
    expect(out.nested).toBeUndefined();
    expect(out.nan).toBeUndefined();
    expect(Object.keys(out)).toHaveLength(20);
    const [fromJson] = sanitizeLuckyEntries("wheel", [
      command({ commandParams: '{"amount":5}' }),
    ]) as LuckyCommandEntry[];
    expect(fromJson?.commandParams).toEqual({ amount: "5" });
    const [broken] = sanitizeLuckyEntries("wheel", [command({ commandParams: "{nope" })]) as LuckyCommandEntry[];
    expect(broken?.commandParams).toEqual({});
  });

  it("limits keyboard keys to 4 of ≤ 32 chars", () => {
    const [entry] = sanitizeLuckyEntries("wheel", [
      command({ keyboardKeys: ["W", " ", 5, "x".repeat(33), "A", "S", "D", "Q"], keyboardDurationMs: 99_999 }),
    ]) as LuckyCommandEntry[];
    expect(entry?.keyboardKeys).toEqual(["W", "A", "S", "D"]);
    expect(entry?.keyboardDurationMs).toBe(60_000);
  });

  it("truncates at the per-kind entry cap (12 wheel / 24 cards)", () => {
    const many = Array.from({ length: 40 }, (_, i) => command({ id: `id${i}` }));
    expect(sanitizeLuckyEntries("wheel", many)).toHaveLength(LUCKY_MAX_ENTRIES.wheel);
    expect(sanitizeLuckyEntries("cards", many)).toHaveLength(LUCKY_MAX_ENTRIES.cards);
    expect(LUCKY_MAX_ENTRIES).toEqual({ wheel: 12, cards: 24 });
  });

  it("round-trips its own output unchanged", () => {
    const once = sanitizeLuckyEntries("cards", [
      command({ id: "a", commandId: "cmd-1", commandParams: { n: "1" }, recurrence: 3, delayMs: 2000, weight: 7 }),
      { type: "challenge", id: "b", label: "Sing", weight: 0, enabled: false },
    ]);
    expect(sanitizeLuckyEntries("cards", once)).toEqual(once);
  });
});

describe("entry factories and trigger types", () => {
  it("creates entries with the shared defaults", () => {
    expect(createLuckyCommandEntry({ id: "a", commandId: "c1", commandCode: "boom" })).toMatchObject({
      weight: 10,
      recurrence: 1,
      delayMs: 0,
      enabled: true,
      label: null,
    });
    expect(createLuckyChallengeEntry({ id: "b", label: ` ${"y".repeat(50)}` }).label).toHaveLength(32);
  });

  it("accepts all six trigger types (no engagement gating)", () => {
    expect(luckyAcceptedTriggerTypes()).toEqual(["gift", "follower", "share", "like", "subscribe", "chat_command"]);
  });
});
