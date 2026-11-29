import { describe, expect, it } from "vitest";
import {
  BASIC_STREAM_OVERLAY_ACCESS,
  FULL_STREAM_OVERLAY_ACCESS,
  isStreamOverlayTypeIncluded,
  lockedStreamOverlayIds,
  lockedStreamOverlayTypes,
} from "./access";
import { PLAN_GATED_OVERLAY_TYPES, bigGiftScale } from "./constants";
import {
  balloonAirOf,
  isStaleSeqState,
  sanitizeBalloonPopConfig,
  sanitizeBalloonPopLiveState,
  sanitizeGiftRainLiveState,
  sanitizeGiftRainStyle,
  sanitizeKingOfTheHillLiveState,
  sanitizeKingOfTheHillStyle,
} from "./kinds";

describe("plan-gated overlay types (coin jar, gift rain, balloon pop, king of the hill)", () => {
  it("each is locked by its own flag only; absent (an older API) means allowed", () => {
    expect(lockedStreamOverlayTypes(BASIC_STREAM_OVERLAY_ACCESS)).toEqual([...PLAN_GATED_OVERLAY_TYPES]);
    expect(lockedStreamOverlayTypes(FULL_STREAM_OVERLAY_ACCESS)).toEqual([]);
    expect(lockedStreamOverlayTypes({ ...FULL_STREAM_OVERLAY_ACCESS, balloonPop: false })).toEqual(["balloon_pop"]);
    expect(lockedStreamOverlayTypes({ coinJar: false })).toEqual(["coin_jar"]);
    expect(
      isStreamOverlayTypeIncluded("king_of_the_hill", { ...BASIC_STREAM_OVERLAY_ACCESS, kingOfTheHill: true }),
    ).toBe(true);
    expect(isStreamOverlayTypeIncluded("gift_rain", BASIC_STREAM_OVERLAY_ACCESS)).toBe(false);
    expect(isStreamOverlayTypeIncluded("like_goal", BASIC_STREAM_OVERLAY_ACCESS)).toBe(true);
  });

  it("an overlay of a type the plan doesn't include is locked, through the same funnel as the count", () => {
    const at = "2026-11-08T00:00:00.000Z";
    const overlays = [
      { id: "a", sortOrder: 0, createdAt: at, type: "like_goal" },
      { id: "b", sortOrder: 1, createdAt: at, type: "king_of_the_hill" },
      { id: "c", sortOrder: 2, createdAt: at, type: "gift_rain" },
    ];
    const locked = lockedStreamOverlayIds(
      overlays,
      20,
      lockedStreamOverlayTypes({ giftRain: true, kingOfTheHill: false }),
    );
    expect([...locked]).toEqual(["b"]);
  });
});

describe("gift sizes and balloon air", () => {
  it("keeps gifts under 199 coins at their size, 20% bigger at 199, the full boost at a Lion", () => {
    expect(bigGiftScale(1)).toBe(1);
    expect(bigGiftScale(198)).toBe(1);
    expect(bigGiftScale(199)).toBeCloseTo(1.2);
    expect(bigGiftScale(29_999)).toBeCloseTo(2);
    expect(bigGiftScale(29_999, 1)).toBe(1);
  });

  it("a Rose adds one Rose of air; a Lion about 87", () => {
    expect(balloonAirOf(1)).toBe(1);
    expect(balloonAirOf(29_999)).toBeCloseTo(87.1, 1);
  });
});

describe("the new types' sanitizers", () => {
  it("gift rain clamps its sizes and speed, and its drops point into its gift table", () => {
    expect(sanitizeGiftRainStyle({ giftSize: 999, speed: 1 })).toMatchObject({
      giftSize: 130,
      speed: 50,
      design: "drift",
    });
    const state = sanitizeGiftRainLiveState({
      stream: "s",
      seq: 3,
      gifts: [{ image: "http://not-https/x.png", value: 5 }],
      drops: [
        [1, 0],
        [2, 4],
        [3, 0],
      ],
    });
    // Like the coin jar: an index past the table is clamped onto it (never a hole).
    expect(state).toMatchObject({
      seq: 3,
      gifts: [{ image: null, value: 5 }],
      drops: [
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    });
  });

  it("balloon pop keeps like drops (-1), clamps levels and its size", () => {
    expect(sanitizeBalloonPopConfig({ popRoses: 0, likes: false })).toEqual({ popRoses: 1, likes: false });
    expect(sanitizeBalloonPopConfig({})).toEqual({ popRoses: 30, likes: true });
    const state = sanitizeBalloonPopLiveState({
      stream: "s",
      pops: 2,
      level: 4000,
      gifts: [{ image: null, value: 1 }],
      drops: [
        [2, -1, 300, 0],
        [1, 0, 200, 0],
        [3, 7, 100, 0],
        [4, 0, 5000, 1],
      ],
    });
    expect(state).toMatchObject({
      seq: 4,
      pops: 2,
      level: 1000,
      drops: [
        [1, 0, 200, 0],
        [2, -1, 300, 0],
        [4, 0, 1000, 1],
      ],
    });
  });

  it("king of the hill keeps an empty title, sorts challengers and caps them at three", () => {
    expect(sanitizeKingOfTheHillStyle({ title: "", design: "nope" })).toMatchObject({ title: "", design: "royal" });
    expect(sanitizeKingOfTheHillStyle({})).toMatchObject({ title: "King of the hill", showChallenger: true });
    const v = (name: string) => ({ name, avatar: null });
    const state = sanitizeKingOfTheHillLiveState({
      stream: "s",
      seq: 1,
      reign: 2,
      king: { viewer: v("Ana"), score: 500 },
      challengers: [
        { viewer: v("Bo"), score: 10 },
        { viewer: v("Cy"), score: 300 },
        { viewer: v("Di"), score: 40 },
        { viewer: v("Ed"), score: 400 },
      ],
      recent: [{ seq: 9, image: null, amount: 30 }],
    });
    expect(state?.seq).toBe(9);
    expect(state?.challengers.map((c) => c.viewer.name)).toEqual(["Cy", "Di", "Bo"]);
  });

  it("an older push for the same LIVE is stale; a new LIVE never is", () => {
    expect(isStaleSeqState({ stream: "a", seq: 5 }, { stream: "a", seq: 4 })).toBe(true);
    expect(isStaleSeqState({ stream: "a", seq: 5 }, { stream: "a", seq: 5 })).toBe(false);
    expect(isStaleSeqState({ stream: "a", seq: 5 }, { stream: "b", seq: 1 })).toBe(false);
    expect(isStaleSeqState(null, { stream: "a", seq: 1 })).toBe(false);
  });
});
