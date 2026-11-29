// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { LuckyDesign } from "../constants";
import { buildLuckyFixturePlay } from "../fixtures";
import type { LuckyPlayMessage } from "../types";
import { LuckyStage, type LuckyStageProps } from "./LuckyStage";

/**
 * Render smoke test for the second wave of designs (vertical reel, orbit, fan, mystery tiles): jsdom with
 * WAAPI stubbed, the same harness as stage-render.test.ts.
 *
 * react-dom is not a dependency of this package; the test loads it at runtime and skips without it (the
 * desktop and API workspaces, which mount the stage, have it).
 */

type ReactDomClient = {
  createRoot(container: Element): { render(node: unknown): void; unmount(): void };
};

// A variable specifier keeps the bundler from resolving it at transform time; a missing module just skips.
const REACT_DOM_CLIENT = "react-dom/client";
const reactDom = (await import(/* @vite-ignore */ REACT_DOM_CLIENT).catch(() => null)) as ReactDomClient | null;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

type FakeAnimation = {
  target: Element;
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  currentTime: number | null;
  onfinish: (() => void) | null;
  cancel: () => void;
  pause: () => void;
  play: () => void;
};

let animations: FakeAnimation[] = [];
let container: HTMLDivElement;
let root: ReturnType<ReactDomClient["createRoot"]> | null = null;

beforeEach(() => {
  animations = [];
  Element.prototype.animate = function animate(
    this: Element,
    keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
    options?: number | KeyframeAnimationOptions,
  ) {
    const animation: FakeAnimation = {
      target: this,
      keyframes: (keyframes ?? []) as Keyframe[],
      options: typeof options === "number" ? { duration: options } : (options ?? {}),
      currentTime: 0,
      onfinish: null,
      cancel: vi.fn(),
      pause: vi.fn(),
      play: vi.fn(),
    };
    animations.push(animation);
    return animation as unknown as Animation;
  };
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
  vi.useRealTimers();
});

function fixture(design: LuckyDesign, count: number): LuckyPlayMessage {
  const play = buildLuckyFixturePlay({ design, theme: "neon-arcade", count, queued: 2 });
  if (!play) throw new Error("fixture");
  return play;
}

function render(props: LuckyStageProps) {
  if (!reactDom) throw new Error("react-dom");
  root ??= reactDom.createRoot(container);
  act(() => root?.render(createElement(LuckyStage, props)));
  const stage = container.querySelector<HTMLElement>(".lucky-stage");
  if (!stage) throw new Error("no stage");
  return stage;
}

const NEW_DESIGNS = [
  ["carousel", 8, ".lucky-row__odds"],
  ["orbit", 8, ".lucky-orbit__odds"],
  ["fan", 5, ".lucky-face__odds"],
  ["tiles", 8, ".lucky-face__odds"],
] as const;

describe.skipIf(!reactDom)("new designs (jsdom)", () => {
  it.each(NEW_DESIGNS)("mounts the %s renderer with play-long seeked animations", (design, count) => {
    const play = fixture(design, count);
    const stage = render({ play, startedAtMs: performance.now() });
    expect(stage.dataset.renderer).toBe(design);
    expect(stage.querySelector(`.lucky-design--${design}`)).not.toBeNull();
    expect(animations.length).toBeGreaterThan(3);
    for (const animation of animations) {
      expect(animation.options.duration).toBe(play.timeline.durationMs);
      expect(animation.options.fill).toBe("both");
      for (const frame of animation.keyframes) {
        for (const key of Object.keys(frame)) expect(["offset", "easing", "transform", "opacity"]).toContain(key);
      }
    }
  });

  it.each(NEW_DESIGNS)("shows the %s percent chips only with the switch on", (design, count, chip) => {
    const base = fixture(design, count);
    const hidden = render({
      play: { ...base, style: { ...base.style, showOdds: false } },
      startedAtMs: performance.now(),
    });
    expect(hidden.querySelector(chip)).toBeNull();
    act(() => root?.unmount());
    root = null;
    const shown = render({
      play: { ...base, style: { ...base.style, showOdds: true } },
      startedAtMs: performance.now(),
    });
    expect(shown.querySelector(chip)).not.toBeNull();
  });

  it("shows the vertical reel's winner in the window and drops the blur layer for reduced motion", () => {
    const play = fixture("carousel", 8);
    const stage = render({ play, startedAtMs: performance.now(), reducedEffects: true });
    const winner = play.items.find((item) => item.id === play.winnerId);
    expect(stage.querySelector(".lucky-carousel__win .lucky-row__text")?.textContent).toBe(winner?.label);
    expect(stage.querySelector(".lucky-carousel__blur")).toBeNull();
    // The column fades in (no scroll): its strip has a single, static transform.
    const strip = stage.querySelector(".lucky-carousel__strip");
    const scroll = animations.find((animation) => animation.target === strip);
    const transforms = new Set(scroll?.keyframes.map((frame) => frame.transform));
    expect(transforms.size).toBe(1);
  });

  it("puts the orbit's result in the hub and the fan / tiles winner on the plate", () => {
    for (const [design, count] of [
      ["orbit", 8],
      ["fan", 5],
      ["tiles", 8],
    ] as const) {
      const play = fixture(design, count);
      const stage = render({ play, startedAtMs: performance.now() });
      const winner = play.items.find((item) => item.id === play.winnerId);
      const selector = design === "orbit" ? ".lucky-orbit__hub-label" : ".lucky-plate__label";
      expect(stage.querySelector(selector)?.textContent, design).toBe(winner?.label);
      act(() => root?.unmount());
      root = null;
    }
  });
});
