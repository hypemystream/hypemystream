import { describe, expect, it, vi } from "vitest";
import { LUCKY_COMMAND_ART_PATH, LUCKY_DESIGNS, LUCKY_PLAY_CAPS, LUCKY_THEMES } from "./constants";
import { LUCKY_FIXTURE_SIZES, buildLuckyFixturePlay, composeLuckyFixturePlay, luckyFixturePlays } from "./fixtures";
import {
  LUCKY_ON_STREAM_TEXT,
  LUCKY_UP_NEXT_MAX_NAMES,
  buildPlayMessage,
  composeLuckyPlay,
  fillLuckyTemplate,
  luckyPlayBytes,
  luckyUpNextNames,
  sanitizeLuckyImageUrl,
  sanitizeLuckyPlayLocalize,
} from "./play";
import { DEFAULT_LUCKY_STYLE } from "./sanitize";
import { planTimelineForPlay } from "./timeline";
import type { LuckyPlayMessage } from "./types";

function expectWithinCaps(play: LuckyPlayMessage) {
  const caps = LUCKY_PLAY_CAPS;
  const len = (value: string) => Array.from(value).length;
  expect(play.type).toBe("LUCKY_PLAY");
  expect(play.v).toBe(1);
  expect(play.items.length).toBeGreaterThan(0);
  expect(play.items.length).toBeLessThanOrEqual(caps.items);
  expect(play.items.some((item) => item.id === play.winnerId)).toBe(true);
  expect(new Set(play.items.map((item) => item.id)).size).toBe(play.items.length);
  for (const id of [play.playId, play.profileGameId, play.winnerId, ...play.items.map((item) => item.id)]) {
    expect(len(id)).toBeLessThanOrEqual(caps.id);
  }
  expect(len(play.design)).toBeLessThanOrEqual(caps.token);
  expect(len(play.theme)).toBeLessThanOrEqual(caps.token);
  for (const item of play.items) {
    expect(len(item.label)).toBeLessThanOrEqual(caps.label);
    expect(len(item.oddsLabel)).toBeLessThanOrEqual(caps.oddsLabel);
    if (item.imageUrl !== null) {
      expect(item.imageUrl.length).toBeLessThanOrEqual(caps.url);
      expect(item.imageUrl.startsWith("https://") || LUCKY_COMMAND_ART_PATH.test(item.imageUrl)).toBe(true);
    }
    expect(Number.isInteger(item.weight)).toBe(true);
  }
  for (const value of Object.values(play.strings)) {
    if (value !== null) expect(len(value)).toBeLessThanOrEqual(caps.strings);
  }
  if (play.attribution) {
    expect(len(play.attribution.nickname)).toBeLessThanOrEqual(caps.nickname);
    if (play.attribution.avatarUrl) expect(play.attribution.avatarUrl.length).toBeLessThanOrEqual(caps.url);
    if (play.attribution.giftImageUrl) expect(play.attribution.giftImageUrl.length).toBeLessThanOrEqual(caps.url);
  }
  expect(play.seed).toBe(play.seed >>> 0);
  expect(play.pace).toBeGreaterThanOrEqual(0.45);
  expect(play.pace).toBeLessThanOrEqual(1);
  expect(play.timeline.landMs).toBeLessThanOrEqual(play.timeline.durationMs);
  expect(play.timeline.fireMs).toBeLessThanOrEqual(play.timeline.durationMs);
  expect(luckyPlayBytes(play)).toBeLessThanOrEqual(caps.bodyBytes);
}

describe("fixtures", () => {
  it("cover every shipped design × theme × gallery size, within the caps", () => {
    const plays = luckyFixturePlays();
    const expected = [...LUCKY_DESIGNS.wheel, ...LUCKY_DESIGNS.cards].reduce(
      (sum, design) => sum + LUCKY_FIXTURE_SIZES[design].length * LUCKY_THEMES.length,
      0,
    );
    expect(plays).toHaveLength(expected);
    for (const play of plays) {
      expectWithinCaps(play);
      // The page re-plans the same play and lands on the same timeline.
      expect(planTimelineForPlay(play)?.durationMs).toBe(play.timeline.durationMs);
      expect(planTimelineForPlay(play)?.landMs).toBe(play.timeline.landMs);
    }
    expect(luckyFixturePlays()).toEqual(plays);
  });

  it("deal the right number of cards and show true profile odds", () => {
    const spotlight = buildLuckyFixturePlay({ design: "spotlight", count: 12 });
    expect(spotlight?.items).toHaveLength(9);
    const topcard = buildLuckyFixturePlay({ design: "topcard", count: 9 });
    expect(topcard?.items).toHaveLength(1);
    // fx-6 has weight 30 of a 169 total over 12 entries: 18%, whatever the deck shows.
    const forced = buildLuckyFixturePlay({ design: "topcard", count: 12, winnerId: "fx-6" });
    expect(forced?.items[0]).toMatchObject({ id: "fx-6", oddsLabel: "18%" });
    expect(forced?.style.showOdds).toBe(true);
  });

  it("clamp 1 000-char nicknames, labels, ids and URLs instead of failing", () => {
    for (const design of [...LUCKY_DESIGNS.wheel, ...LUCKY_DESIGNS.cards]) {
      const play = buildLuckyFixturePlay({ design, count: 12, long: true, queued: 40 });
      if (!play) throw new Error("no play");
      expectWithinCaps(play);
      expect(play.attribution?.avatarUrl).toBeNull();
      expect(play.items.every((item) => item.imageUrl === null)).toBe(true);
      expect(play.items[0]?.label.endsWith("…")).toBe(true);
    }
  });

  it("render the Next up line from the queue depth", () => {
    expect(buildLuckyFixturePlay({ design: "classic", count: 4 })?.strings.upNext).toBeNull();
    expect(buildLuckyFixturePlay({ design: "classic", count: 4, queued: 1 })?.strings.upNext).toBe("Next up: maple");
    expect(buildLuckyFixturePlay({ design: "classic", count: 4, queued: 6 })?.strings.upNext).toBe(
      "Next up: maple, rook +4",
    );
  });
});

describe("buildPlayMessage", () => {
  const base = {
    playId: "p1",
    kind: "wheel" as const,
    profileGameId: "game-1",
    style: DEFAULT_LUCKY_STYLE.wheel,
    items: [
      { id: "a", label: "Alpha", weight: 1 },
      { id: "b", label: "Beta", weight: 3 },
    ],
    winnerId: "b",
    seed: 5,
    pace: 1,
    timeline: { durationMs: 8600, landMs: 5500, fireMs: 5900 },
  };

  it("fills defaults: computed odds, null strings, no attribution, not manual", () => {
    const play = buildPlayMessage(base);
    expect(play.items.map((item) => item.oddsLabel)).toEqual(["25%", "75%"]);
    expect(play.strings).toEqual({ attribution: null, plateTitle: null, upNext: null });
    expect(play.attribution).toBeNull();
    expect(play.manual).toBe(false);
    expect(play.replacesPlayId).toBeNull();
    expect(play.design).toBe("classic");
    expect(play.theme).toBe("midnight-gold");
    expect("localize" in play).toBe(false);
  });

  it("keeps the winner when more than 12 items arrive", () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}`, weight: 1 }));
    const play = buildPlayMessage({ ...base, items, winnerId: "i19" });
    expect(play.items).toHaveLength(12);
    expect(play.items.map((item) => item.id)).toContain("i19");
    expect(play.items[0]?.id).toBe("i0");
  });

  it("accepts https and same-origin command art, nulls everything else", () => {
    expect(sanitizeLuckyImageUrl("/banner-overlays/commands/peak/tornado.png")).toBe(
      "/banner-overlays/commands/peak/tornado.png",
    );
    expect(sanitizeLuckyImageUrl("https://cdn.example.com/a.webp")).toBe("https://cdn.example.com/a.webp");
    expect(sanitizeLuckyImageUrl("http://insecure.example.com/a.png")).toBeNull();
    expect(sanitizeLuckyImageUrl("/etc/passwd")).toBeNull();
    expect(sanitizeLuckyImageUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeLuckyImageUrl(`https://example.com/${"a".repeat(600)}`)).toBeNull();
    expect(sanitizeLuckyImageUrl("https://example.com/a\u0000.png")).toBeNull();
    expect(sanitizeLuckyImageUrl("https://example.com/a\u007f.png")).toBeNull();
    expect(sanitizeLuckyImageUrl("https://example.com/a b.png")).toBeNull();
    expect(sanitizeLuckyImageUrl("https://cdn.example.com/café.png")).toBe("https://cdn.example.com/café.png");
    expect(sanitizeLuckyImageUrl("/banner-overlays/commands/x/../../api/me.png")).toBeNull();
    expect(LUCKY_COMMAND_ART_PATH.test("/banner-overlays/commands/peak/v1.2/tornado.webp")).toBe(true);
    const play = buildPlayMessage({
      ...base,
      items: [{ id: "a", label: "Alpha", weight: 1, imageUrl: "/banner-overlays/commands/x/y.png" }],
      winnerId: "a",
      attribution: {
        nickname: "nick",
        avatarUrl: "http://nope",
        source: "gift",
        giftName: "Rose",
        giftImageUrl: "/banner-overlays/commands/x/y.png",
      },
    });
    expect(play.items[0]?.imageUrl).toBe("/banner-overlays/commands/x/y.png");
    expect(play.attribution).toEqual({
      nickname: "nick",
      avatarUrl: null,
      source: "gift",
      giftName: "Rose",
      giftImageUrl: null,
    });
  });

  it("sanitizes the style snapshot, seed, pace and timeline", () => {
    const play = buildPlayMessage({
      ...base,
      style: { ...DEFAULT_LUCKY_STYLE.wheel, design: "spotlight" as never, holdMs: 1 },
      seed: -1,
      pace: 9,
      timeline: { durationMs: 1000, landMs: 5000, fireMs: Number.NaN },
    });
    expect(play.design).toBe("classic");
    expect(play.style.holdMs).toBe(1000);
    expect(play.seed).toBe(4294967295);
    expect(play.pace).toBe(1);
    expect(play.timeline).toEqual({ durationMs: 1000, landMs: 1000, fireMs: 0 });
  });
});

describe("composeLuckyPlay", () => {
  it("returns null without calling randomInt when nothing is pickable", () => {
    const randomInt = vi.fn(() => 0);
    const result = composeLuckyPlay({
      playId: "p",
      kind: "cards",
      profileGameId: "g",
      style: DEFAULT_LUCKY_STYLE.cards,
      entries: [{ id: "a", label: "A", weight: 0 }],
      randomInt,
      seed: 1,
    });
    expect(result).toBeNull();
    expect(randomInt).not.toHaveBeenCalled();
  });

  it("counts a duplicated entry id once, so the pick odds match the single slice the frame shows", () => {
    const randomInt = vi.fn((max: number) => max - 1);
    const composed = composeLuckyPlay({
      playId: "p",
      kind: "wheel",
      profileGameId: "g",
      style: DEFAULT_LUCKY_STYLE.wheel,
      entries: [
        { id: "a", label: "A", weight: 1 },
        { id: "b", label: "B", weight: 1 },
        { id: "a", label: "A again", weight: 98 },
      ],
      randomInt,
      seed: 1,
    });
    expect(randomInt).toHaveBeenCalledWith(2);
    expect(composed?.winner).toMatchObject({ id: "b" });
    expect(composed?.message.items.map((item) => [item.id, item.label, item.oddsLabel])).toEqual([
      ["a", "A", "50%"],
      ["b", "B", "50%"],
    ]);
  });

  it("picks over every eligible entry and returns the plan the page will rebuild", () => {
    const composed = composeLuckyFixturePlay({ design: "spotlight", count: 12, seed: 99, pace: 0.45 });
    if (!composed) throw new Error("no play");
    expect(composed.message.items.map((item) => item.id)).toContain(composed.winner.id);
    expect(composed.plan.design).toBe("spotlight");
    expect(composed.message.pace).toBe(0.45);
    expect(planTimelineForPlay(composed.message)).toEqual(composed.plan);
  });
});

describe("localize (the inputs the API re-renders the on-stream text from)", () => {
  const base = {
    playId: "p1",
    kind: "wheel" as const,
    profileGameId: "game-1",
    style: DEFAULT_LUCKY_STYLE.wheel,
    items: [
      { id: "a", label: "Heal", weight: 1 },
      { id: "b", label: "10 star jumps", weight: 3 },
    ],
    winnerId: "b",
    seed: 5,
    pace: 1,
    timeline: { durationMs: 8600, landMs: 5500, fireMs: 5900 },
  };

  it("renders the English chrome and the Next up names", () => {
    expect(fillLuckyTemplate(LUCKY_ON_STREAM_TEXT.spunBy, { name: "Ann" })).toBe("Spun by Ann");
    expect(fillLuckyTemplate(LUCKY_ON_STREAM_TEXT.drawnBy, { name: "Ann" })).toBe("Drawn by Ann");
    expect(fillLuckyTemplate(LUCKY_ON_STREAM_TEXT.nextUp, { other: "x" })).toBe("Next up: {names}");
    expect(fillLuckyTemplate("{name} {name}", { name: "$&" })).toBe("$& $&");
    expect(luckyUpNextNames({ upNextNames: [], upNextMore: 4 })).toBe("");
    expect(luckyUpNextNames({ upNextNames: ["Ann"], upNextMore: 0 })).toBe("Ann");
    expect(luckyUpNextNames({ upNextNames: ["Ann", "Bob"], upNextMore: 4 })).toBe("Ann, Bob +4");
    // A blank name still waits: counted, never printed as ", Bob".
    expect(luckyUpNextNames({ upNextNames: [" ", "Bob"], upNextMore: 1 })).toBe("Bob +2");
    expect(luckyUpNextNames({ upNextNames: [" "], upNextMore: 3 })).toBe("");
    // The desktop's English line and the API's localized one agree after the frame is clamped.
    const raw = { upNextNames: ["", "Bob"], upNextMore: 1, catalogItemIds: [] };
    expect(luckyUpNextNames(sanitizeLuckyPlayLocalize(raw) ?? raw)).toBe(luckyUpNextNames(raw));
  });

  it("keeps compliance copy off the stream", () => {
    for (const text of Object.values(LUCKY_ON_STREAM_TEXT)) expect(text).not.toMatch(/lucky|win|prize|jackpot/i);
  });

  it("is omitted unless an object is given (an older desktop's frame is unchanged)", () => {
    for (const localize of [undefined, null, "x", 3, ["a"]]) {
      expect("localize" in buildPlayMessage({ ...base, localize: localize as never })).toBe(false);
    }
  });

  it("is clamped like the rest of the frame: names, the count and the catalog ids", () => {
    const play = buildPlayMessage({
      ...base,
      localize: {
        upNextNames: ["  Ann   Lee ", "", "x".repeat(500), "Cy", 7 as never],
        upNextMore: 4.7,
        catalogItemIds: ["a", "a", "ghost", 5 as never, ` ${"z".repeat(100)}`],
      },
    });
    expect(play.localize).toEqual({
      upNextNames: ["Ann Lee", `${"x".repeat(LUCKY_PLAY_CAPS.nickname - 1)}…`],
      // Viewers past the second ("Cy") and blank names ("") are counted into the 4; the non-string is junk.
      upNextMore: 6,
      catalogItemIds: ["a"],
    });
    expect(play.localize?.upNextNames).toHaveLength(LUCKY_UP_NEXT_MAX_NAMES);
    expect(sanitizeLuckyPlayLocalize({ upNextMore: -3 })).toEqual({
      upNextNames: [],
      upNextMore: 0,
      catalogItemIds: [],
    });
    expect(sanitizeLuckyPlayLocalize({ upNextMore: Number.POSITIVE_INFINITY })?.upNextMore).toBe(0);
    expect(sanitizeLuckyPlayLocalize({ upNextMore: 1e12 })?.upNextMore).toBe(99_999);
    // Without an item set every (clamped) id is kept, at most one per possible item.
    const ids = Array.from({ length: 40 }, (_, i) => `i${i}`);
    expect(sanitizeLuckyPlayLocalize({ catalogItemIds: ids })?.catalogItemIds).toEqual(
      ids.slice(0, LUCKY_PLAY_CAPS.items),
    );
  });

  it("keeps only the catalog ids of the cards that made the deck", () => {
    const entries = Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, label: `Event ${i}`, weight: 5 }));
    const composed = composeLuckyPlay({
      playId: "p",
      kind: "cards",
      profileGameId: "g",
      style: DEFAULT_LUCKY_STYLE.cards,
      entries,
      randomInt: (max) => max - 1,
      seed: 3,
      localize: { upNextNames: [], upNextMore: 0, catalogItemIds: entries.map((entry) => entry.id) },
    });
    if (!composed) throw new Error("no play");
    const dealt = composed.message.items.map((item) => item.id);
    expect(dealt).toHaveLength(9);
    expect([...(composed.message.localize?.catalogItemIds ?? [])].sort()).toEqual([...dealt].sort());
  });

  it("fixtures carry it: the queued names and every label but the challenge", () => {
    expect(buildLuckyFixturePlay({ design: "classic", count: 4 })?.localize).toEqual({
      upNextNames: [],
      upNextMore: 0,
      catalogItemIds: ["fx-1", "fx-2", "fx-3", "fx-4"],
    });
    const queued = buildLuckyFixturePlay({ design: "classic", count: 12, queued: 6 });
    expect(queued?.localize).toMatchObject({ upNextNames: ["maple", "rook"], upNextMore: 4 });
    expect(queued?.localize?.catalogItemIds).not.toContain("fx-10");
    expect(queued?.localize?.catalogItemIds).toHaveLength(11);
    for (const play of luckyFixturePlays()) {
      expect(
        sanitizeLuckyPlayLocalize(
          play.localize,
          play.items.map((item) => item.id),
        ),
      ).toEqual(play.localize);
    }
  });
});
