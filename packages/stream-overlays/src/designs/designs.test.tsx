import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FOLLOWER_ALERT_DESIGNS, LEADER_LIST_DESIGNS, LIKE_GOAL_DESIGNS, STREAM_OVERLAY_TYPES } from "../constants";
import { DEFAULT_FOLLOWER_ALERT_STYLE } from "../kinds";
import { STREAM_OVERLAY_REGISTRY } from "../registry";
import { DEFAULT_LIKE_GOAL_STYLE } from "../sanitize";
import type { OverlayLook } from "../types";
import {
  FollowerAlertCard,
  GiftSpot,
  KINDS_CSS,
  LeaderList,
  LikeGoalBar,
  StreamOverlayView,
  hexAlpha,
  lighten,
} from "./index";
import { LIKE_GOAL_CSS } from "./like-goal-css";

const state = { current: 1240, goal: 2000, from: 0, label: "Reset Game", reached: false, visible: true };

describe("like goal designs", () => {
  it("draws every design with the words and the fill", () => {
    for (const design of LIKE_GOAL_DESIGNS) {
      const html = renderToStaticMarkup(
        <LikeGoalBar style={{ ...DEFAULT_LIKE_GOAL_STYLE, design }} state={state} locale="en-US" />,
      );
      expect(html).toContain(`hmslg--${design}`);
      expect(html).toContain("1,240 / 2,000 - Reset Game");
      expect(html).toContain("--hmslg-p:62.0%");
    }
  });

  it("draws the text options: width, outline and the box behind the words (#208)", () => {
    const plain = renderToStaticMarkup(<LikeGoalBar style={DEFAULT_LIKE_GOAL_STYLE} state={state} locale="en-US" />);
    expect(plain).not.toMatch(/is-w-fit|is-o-|is-bg-|hmslg-tb/);
    expect(plain).toContain("--hmslg-wx:1");
    const styled = renderToStaticMarkup(
      <LikeGoalBar
        style={{ ...DEFAULT_LIKE_GOAL_STYLE, width: "fit", outline: "thick", outlineColor: "#112233", textBg: "solid" }}
        state={state}
        locale="en-US"
      />,
    );
    expect(styled).toContain("is-w-fit");
    expect(styled).toContain("is-o-thick");
    expect(styled).toContain("is-bg-solid");
    expect(styled).toContain('<span class="hmslg-tb">1,240 / 2,000 - Reset Game</span>');
    expect(styled).toContain("--hmslg-oc:#112233");
    const wide = renderToStaticMarkup(
      <LikeGoalBar style={{ ...DEFAULT_LIKE_GOAL_STYLE, width: "xwide" }} state={state} locale="en-US" />,
    );
    expect(wide).toContain("--hmslg-wx:1.75");
    // Thumbnails fill their box: no fit.
    const mini = renderToStaticMarkup(
      <LikeGoalBar style={{ ...DEFAULT_LIKE_GOAL_STYLE, width: "fit" }} state={state} variant="mini" />,
    );
    expect(mini).not.toContain("is-w-fit");
  });

  it("renders through the type registry", () => {
    const html = renderToStaticMarkup(
      <StreamOverlayView type="like_goal" style={DEFAULT_LIKE_GOAL_STYLE} state={state} locale="en-US" />,
    );
    expect(html).toContain("hmslg--pill");
  });

  it("never flashes: no brightness filters, and reduced motion stops the motion", () => {
    expect(LIKE_GOAL_CSS).not.toMatch(/brightness\(/);
    expect(LIKE_GOAL_CSS).toContain("prefers-reduced-motion");
    expect(LIKE_GOAL_CSS).not.toContain("color-mix");
  });

  it("mixes colours without color-mix", () => {
    expect(hexAlpha("#FF0000", 0.5)).toBe("rgba(255, 0, 0, 0.5)");
    expect(lighten("#000000", 0.5)).toBe("#808080");
  });
});

describe("the other types' designs", () => {
  const viewer = { name: "Ana", avatar: null };
  const look: OverlayLook = {
    font: "inter",
    size: "m",
    palette: "aqua",
    customColors: ["#000000", "#FFFFFF"],
    textColor: "#FFFFFF",
  };

  it("draws every type through the registry", () => {
    for (const type of STREAM_OVERLAY_TYPES) {
      const def = STREAM_OVERLAY_REGISTRY[type] as unknown as {
        defaultStyle: never;
        defaultConfig: () => unknown;
        initialState: (c: unknown, v: boolean) => never;
      };
      const html = renderToStaticMarkup(
        <StreamOverlayView
          type={type}
          style={def.defaultStyle}
          state={def.initialState(def.defaultConfig(), true)}
          sampleViewer={viewer}
          locale="en-US"
        />,
      );
      expect(html.length).toBeGreaterThan(20);
    }
  });

  it("a follower alert shows the name in bold, with the picture's initial as the fallback", () => {
    for (const design of FOLLOWER_ALERT_DESIGNS) {
      const html = renderToStaticMarkup(
        <FollowerAlertCard style={{ ...DEFAULT_FOLLOWER_ALERT_STYLE, design }} viewer={viewer} />,
      );
      expect(html).toContain("<b>Ana</b>");
      if (design === "banner" || design === "card" || design === "glow") expect(html).toContain("hmso-av");
    }
  });

  it("a top list draws its places (empty ones as a dash) in every design", () => {
    const entries = [{ viewer, value: 1200 }];
    for (const design of LEADER_LIST_DESIGNS) {
      const html = renderToStaticMarkup(
        <LeaderList
          style={{ ...look, design, title: "Top gifters", showValues: true }}
          entries={entries}
          count={3}
          unit="coins"
          locale="en-US"
        />,
      );
      expect(html).toContain("Ana");
      expect(html).toContain("1,200");
      expect(html.split("—").length - 1).toBe(2);
    }
  });

  it("top streak shows the combo, top gift the value", () => {
    const state = { gift: { name: "Rose", image: null, value: 1, count: 40 }, viewer, visible: true };
    const style = { ...look, design: "card" as const, title: "Top streak" };
    expect(renderToStaticMarkup(<GiftSpot style={style} state={state} kind="streak" />)).toContain("x40");
    const top = { gift: { name: "Lion", image: null, value: 29999, count: 1 }, viewer, visible: true };
    expect(renderToStaticMarkup(<GiftSpot style={style} state={top} kind="value" locale="en-US" />)).toContain(
      "29,999",
    );
  });

  it("gentle motion only: no flashing, everything stops for reduced motion", () => {
    expect(KINDS_CSS).not.toMatch(/brightness\(/);
    expect(KINDS_CSS).not.toContain("color-mix");
    expect(KINDS_CSS).toContain("prefers-reduced-motion");
    expect(KINDS_CSS).toContain("is-still");
  });
});
