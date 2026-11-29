import { describe, expect, it } from "vitest";
import {
  BASIC_STREAM_OVERLAY_ACCESS,
  FULL_STREAM_OVERLAY_ACCESS,
  STREAM_OVERLAY_BASIC_DESIGN,
  effectiveStreamOverlayStyle,
  isStreamOverlayDesignAllowed,
  lockedStreamOverlayIds,
  startingStreamOverlayStyle,
  withoutLockedStyleKeys,
} from "./access";
import { STREAM_OVERLAY_TYPES } from "./constants";
import { STREAM_OVERLAY_REGISTRY } from "./registry";
import { DEFAULT_LIKE_GOAL_STYLE } from "./sanitize";
import type { LikeGoalStyle } from "./types";

const fancy: LikeGoalStyle = {
  ...DEFAULT_LIKE_GOAL_STYLE,
  design: "glow",
  template: "{current} hearts",
  font: "bangers",
  size: "xl",
  palette: "custom",
  customColors: ["#000000", "#111111"],
  textColor: "#222222",
  celebrate: "confetti",
};

describe("overlay access", () => {
  it("every type's basic design is one of its own designs (its sanitizer keeps it)", () => {
    for (const type of STREAM_OVERLAY_TYPES) {
      const def = STREAM_OVERLAY_REGISTRY[type];
      const basic = STREAM_OVERLAY_BASIC_DESIGN[type];
      expect((def.sanitizeStyle({ ...def.defaultStyle, design: basic }) as { design: string }).design).toBe(basic);
    }
  });

  it("full access draws the saved style as is", () => {
    expect(effectiveStreamOverlayStyle("like_goal", fancy, FULL_STREAM_OVERLAY_ACCESS)).toBe(fancy);
  });

  it("basic access draws the basic design and the default look, keeping the words", () => {
    expect(effectiveStreamOverlayStyle("like_goal", fancy, BASIC_STREAM_OVERLAY_ACCESS)).toEqual({
      ...DEFAULT_LIKE_GOAL_STYLE,
      design: "line",
      template: "{current} hearts",
    });
  });

  it("designs and styling lock separately", () => {
    const designsOnly = { ...BASIC_STREAM_OVERLAY_ACCESS, designs: true };
    expect(effectiveStreamOverlayStyle("like_goal", fancy, designsOnly)).toMatchObject({
      design: "glow",
      font: "inter",
    });
    const stylingOnly = { ...BASIC_STREAM_OVERLAY_ACCESS, styling: true };
    expect(effectiveStreamOverlayStyle("like_goal", fancy, stylingOnly)).toMatchObject({
      design: "line",
      font: "bangers",
    });
    expect(isStreamOverlayDesignAllowed("top_gifter", "text", BASIC_STREAM_OVERLAY_ACCESS)).toBe(true);
    expect(isStreamOverlayDesignAllowed("top_gifter", "card", BASIC_STREAM_OVERLAY_ACCESS)).toBe(false);
  });

  it("a save drops only the locked keys", () => {
    expect(
      withoutLockedStyleKeys(
        { design: "glow", font: "bangers", template: "x", sound: null },
        BASIC_STREAM_OVERLAY_ACCESS,
      ),
    ).toEqual({ template: "x", sound: null });
    const all = { design: "glow", font: "bangers" };
    expect(withoutLockedStyleKeys(all, FULL_STREAM_OVERLAY_ACCESS)).toBe(all);
  });

  it("a new overlay starts on the basic design when designs are locked", () => {
    expect(startingStreamOverlayStyle("follower_alert", BASIC_STREAM_OVERLAY_ACCESS).design).toBe("text");
    expect(startingStreamOverlayStyle("follower_alert", FULL_STREAM_OVERLAY_ACCESS).design).toBe("banner");
  });

  it("locks the overlays past the limit by list order, then age", () => {
    const rows = [
      { id: "c", sortOrder: 2, createdAt: "2026-01-03" },
      { id: "a", sortOrder: 0, createdAt: "2026-01-01" },
      { id: "b", sortOrder: 0, createdAt: "2026-01-02" },
    ];
    expect([...lockedStreamOverlayIds(rows, 1)].sort()).toEqual(["b", "c"]);
    expect(lockedStreamOverlayIds(rows, 3).size).toBe(0);
    expect(lockedStreamOverlayIds(rows, 0).size).toBe(3);
  });
});
