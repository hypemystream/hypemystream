// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildLuckyFixturePlay } from "../fixtures";
import { LUCKY_THEME_TOKENS } from "../themes";
import type { LuckyPlayMessage } from "../types";
import { LuckyStage, type LuckyStageProps } from "./LuckyStage";
import { LUCKY_WHEEL_OVERLAY } from "./stage-css";

/**
 * LuckyStage render smoke test (plan "Testing plan"): jsdom with WAAPI stubbed. Themes map to CSS variables,
 * every shipped design mounts its own renderer with play-long seeked animations, and an unknown design or
 * theme renders FallbackReveal.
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

function fixture(design: "classic" | "reel" | "spotlight" | "topcard", count: number): LuckyPlayMessage {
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

describe.skipIf(!reactDom)("LuckyStage (jsdom)", () => {
  it("maps the theme to --lucky-* CSS variables on the stage root", () => {
    const play = fixture("classic", 8);
    const stage = render({ play, startedAtMs: performance.now() });
    const theme = LUCKY_THEME_TOKENS["neon-arcade"];
    expect(stage.dataset.theme).toBe("neon-arcade");
    expect(stage.dataset.scheme).toBe("dark");
    expect(stage.style.getPropertyValue("--lucky-surface-1")).toBe(theme.surface[0]);
    expect(stage.style.getPropertyValue("--lucky-accent")).toBe(theme.accent);
    expect(stage.style.getPropertyValue("--lucky-segment-7")).toBe(theme.segmentPalette[7]);
  });

  it("applies the style's accent override", () => {
    const play = fixture("classic", 4);
    const stage = render({ play: { ...play, style: { ...play.style, accent: "#12ab34" } } });
    expect(stage.style.getPropertyValue("--lucky-accent")).toBe("#12ab34");
  });

  it.each([
    ["classic", 8],
    ["reel", 12],
    ["spotlight", 9],
    ["topcard", 3],
  ] as const)("mounts the %s renderer with play-long animations seeked for a late mount", (design, count) => {
    const play = fixture(design, count);
    const stage = render({ play, startedAtMs: performance.now() - 2000 });
    expect(stage.dataset.renderer).toBe(design);
    expect(stage.querySelector(".lucky-fallback")).toBeNull();
    expect(animations.length).toBeGreaterThan(3);
    for (const animation of animations) {
      expect(animation.options.duration).toBe(play.timeline.durationMs);
      expect(animation.options.fill).toBe("both");
      expect(animation.currentTime as number).toBeGreaterThanOrEqual(1990);
      for (const keyframe of animation.keyframes) {
        for (const key of Object.keys(keyframe)) expect(["offset", "easing", "transform", "opacity"]).toContain(key);
      }
    }
    // The pre-rendered on-stream chrome: attribution and "Next up" are there from the start.
    expect(stage.textContent).toContain("by nightowl");
    expect(stage.textContent).toContain("Next up");
  });

  it("lands on the winner by id: the plate shows the winner's label", () => {
    const play = fixture("reel", 8);
    const winner = play.items.find((item) => item.id === play.winnerId);
    const stage = render({ play });
    expect(stage.querySelector(".lucky-plate__label")?.textContent).toBe(winner?.label);
  });

  it("renders FallbackReveal for a design or theme this build does not ship", () => {
    const play = fixture("spotlight", 6);
    for (const skewed of [
      { ...play, design: "shell" },
      { ...play, theme: "candy-pop" },
    ]) {
      const stage = render({ play: skewed });
      expect(stage.dataset.renderer).toBe("fallback");
      expect(stage.querySelector(".lucky-fallback")).not.toBeNull();
    }
  });

  it("keeps the Spotlight winner in deal order until a face-up copy takes over at the reveal", () => {
    const play = fixture("spotlight", 9);
    const stage = render({ play, startedAtMs: performance.now() });
    const grid = Array.from(
      stage.querySelectorAll<HTMLElement>(".lucky-design--spotlight > .lucky-card:not(.lucky-card--winner)"),
    );
    expect(grid).toHaveLength(9);
    // No card is raised above the pile order: the next card to leave the pile is always the top one.
    const z = grid.map((card) => Number(card.style.zIndex));
    for (let i = 1; i < z.length; i++) expect(z[i]).toBeLessThan(z[i - 1] as number);

    const copy = stage.querySelector<HTMLElement>(".lucky-card--winner");
    const winner = play.items.find((item) => item.id === play.winnerId);
    expect(copy?.querySelector(".lucky-face__label")?.textContent).toBe(winner?.label);
    expect(Number(copy?.style.zIndex)).toBeGreaterThan(Math.max(...z));

    // The hand-over is one step at one offset: the grid winner goes out exactly as the copy comes in.
    const slot = play.items.findIndex((item) => item.id === play.winnerId);
    const trackOf = (element: Element | null | undefined) =>
      animations.find((animation) => animation.target === element)?.keyframes ?? [];
    const out = trackOf(grid[slot]).filter((frame) => frame.opacity === 0);
    const firstIn = trackOf(copy).find((frame) => frame.opacity === 1);
    expect(out[0]?.offset).toBeGreaterThan(0);
    expect(firstIn?.offset).toBe(out[0]?.offset);
  });

  it("lifts the Spotlight reveal so a two-line plate ends above the pill while 'Next up' shows", () => {
    const base = fixture("spotlight", 9);
    const label = "Spawn Exploding Chickens";
    const play = {
      ...base,
      items: base.items.map((item) => (item.id === base.winnerId ? { ...item, label } : item)),
    };
    const stage = render({ play, startedAtMs: performance.now() });
    const plate = stage.querySelector<HTMLElement>(".lucky-plate");
    const plateTop = Number.parseFloat((plate?.parentElement as HTMLElement).style.top);
    // Two lines at 72 px: 2 × 4 border + 14 + 18 padding + 2 × 72 × 1.1 = 198.4 px tall.
    const plateBottom = plateTop + 8 + 32 + 2 * 72 * 1.1;
    const pill = stage.querySelector<HTMLElement>(".lucky-by");
    const pillBottom = Number.parseFloat((pill?.parentElement as HTMLElement).style.bottom);
    expect(plateBottom).toBeLessThan(1080 - pillBottom - 70);
    expect(plateTop).toBeLessThan(754);
    // The winner glides to the lifted spot, and its frame rides with it.
    const copy = stage.querySelector(".lucky-card--winner");
    const winnerEnd = animations.find((animation) => animation.target === copy)?.keyframes.at(-1)?.transform;
    const slotY = Number.parseFloat((copy as HTMLElement).style.top) + 160;
    const revealY = plateTop - 46 - 208;
    expect(winnerEnd).toContain(`${revealY - slotY}px`);
  });

  it("gives every card face a focal point: framed art when the entry has it, else a medallion", () => {
    const base = fixture("spotlight", 6);
    const art = (index: number) => `https://cdn.example.com/art/${index}.png`;
    const play = {
      ...base,
      items: base.items.map((item, index) => (index % 2 === 0 ? { ...item, imageUrl: art(index) } : item)),
    };
    const stage = render({ play, startedAtMs: performance.now() });
    const faces = Array.from(stage.querySelectorAll(".lucky-design--spotlight > .lucky-card:not(.lucky-card--winner)"));
    expect(faces).toHaveLength(6);
    faces.forEach((card, index) => {
      const face = card.querySelector(".lucky-face");
      expect(face?.querySelectorAll(".lucky-face__pip")).toHaveLength(4);
      if (index % 2 === 0) {
        expect(face?.querySelector(".lucky-face__window img")?.getAttribute("src")).toBe(art(index));
        expect(face?.querySelector(".lucky-medal")).toBeNull();
      } else {
        expect(face?.querySelector(".lucky-face__window")).toBeNull();
        // The label's initial, drawn in the theme's display face (no emoji, no icon font).
        const label = play.items[index]?.label ?? "";
        expect(face?.querySelector(".lucky-medal__mono")?.textContent).toBe(label.charAt(0).toUpperCase());
      }
    });
    expect(stage.textContent ?? "").not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("falls back to the medallion when an entry's art fails to load, so no face shows an empty frame", () => {
    const base = fixture("spotlight", 3);
    const play = { ...base, items: base.items.map((item) => ({ ...item, imageUrl: "https://cdn.example.com/x.png" })) };
    const stage = render({ play, startedAtMs: performance.now() });
    const first = stage.querySelector(".lucky-design--spotlight > .lucky-card .lucky-face");
    const img = first?.querySelector("img");
    expect(img).not.toBeNull();
    expect(first?.querySelector(".lucky-medal")).toBeNull();
    act(() => {
      img?.dispatchEvent(new Event("error"));
    });
    expect(first?.querySelector(".lucky-face__window")).toBeNull();
    expect(first?.querySelector(".lucky-medal__mono")?.textContent).toBe(play.items[0]?.label.charAt(0).toUpperCase());
  });

  it.each([
    ["spotlight", 9],
    ["reel", 12],
  ] as const)("lines up the %s faces: one focal size over one caption block on every face", (design, count) => {
    const play = fixture(design, count);
    const stage = render({ play, startedAtMs: performance.now() });
    const faces = Array.from(stage.querySelectorAll<HTMLElement>(".lucky-face"));
    expect(faces.length).toBeGreaterThanOrEqual(count);
    const captions = new Set(
      faces.map((face) => face.querySelector<HTMLElement>(".lucky-face__caption")?.style.minHeight),
    );
    const medals = new Set(faces.map((face) => face.querySelector<HTMLElement>(".lucky-medal")?.style.width));
    expect(captions.size).toBe(1);
    expect(medals.size).toBe(1);
    expect([...captions][0]).toMatch(/^\d+px$/);
  });

  it("draws the classic wheel's dividers faint with reduced effects (no speed blur covers them)", () => {
    const play = fixture("classic", 12);
    const full = render({ play, startedAtMs: performance.now() });
    expect(full.querySelector(".lucky-wheel__blur")).not.toBeNull();
    const bright = full.querySelector(".lucky-wheel__divider");
    expect(Number(bright?.getAttribute("stroke-opacity"))).toBe(1);
    act(() => root?.unmount());
    root = null;
    const reduced = render({ play, startedAtMs: performance.now(), reducedEffects: true });
    expect(reduced.querySelector(".lucky-wheel__blur")).toBeNull();
    const dividers = Array.from(reduced.querySelectorAll(".lucky-wheel__divider"));
    expect(dividers).toHaveLength(12);
    for (const line of dividers) {
      expect(Number(line.getAttribute("stroke-opacity"))).toBe(LUCKY_WHEEL_OVERLAY.reducedDivider.dark);
    }
  });

  it("draws every face-down back identically, so a cut or deal never changes what the backs show", () => {
    const stage = render({ play: fixture("spotlight", 9), startedAtMs: performance.now() });
    const backs = Array.from(stage.querySelectorAll(".lucky-back")).map((back) => back.outerHTML);
    expect(backs).toHaveLength(9);
    expect(new Set(backs).size).toBe(1);
    expect(backs[0]).toContain('data-pattern="grid"');
  });

  it.each(["reel", "spotlight", "topcard"] as const)(
    "shows the %s winner's odds once: on its face, never again on the plate",
    (design) => {
      const base = fixture(design, design === "reel" ? 8 : 6);
      const play = { ...base, style: { ...base.style, showOdds: true } };
      const stage = render({ play, startedAtMs: performance.now() });
      expect(stage.querySelector(".lucky-plate__odds")).toBeNull();
      const winner = play.items.find((item) => item.id === play.winnerId);
      const faces =
        design === "reel" ? ".lucky-reel__win" : design === "spotlight" ? ".lucky-card--winner" : ".lucky-flip";
      expect(stage.querySelector(`${faces} .lucky-face__odds`)?.textContent).toBe(winner?.oddsLabel);
    },
  );

  it("shows the classic winner's odds on the plate only when its slice has no chip", () => {
    for (const count of [4, 8, 12]) {
      const base = fixture("classic", count);
      const play = { ...base, style: { ...base.style, showOdds: true } };
      const stage = render({ play, startedAtMs: performance.now() });
      const chip = stage.querySelector(`.lucky-wheel__odds[data-slice="${play.winnerId}"]`);
      const plate = stage.querySelector(".lucky-plate__odds");
      expect(Boolean(chip) !== Boolean(plate), `${count} slices`).toBe(true);
      act(() => root?.unmount());
      root = null;
    }
  });

  it("never calls onDone twice when the host re-renders with an equal but new play object", () => {
    vi.useFakeTimers();
    const play = fixture("reel", 4);
    const onDone = vi.fn();
    render({ play, onDone, startedAtMs: performance.now() });
    act(() => vi.advanceTimersByTime(play.timeline.durationMs + 50));
    expect(onDone).toHaveBeenCalledTimes(1);
    render({ play: { ...play }, onDone, startedAtMs: performance.now() - play.timeline.durationMs - 50 });
    act(() => vi.advanceTimersByTime(play.timeline.durationMs + 50));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["topcard", ".lucky-design"],
    ["shell", ".lucky-fallback__card"],
  ] as const)("ends a pre-empted %s play even when no frame ever finishes its fade (hidden page)", (design, faded) => {
    vi.useFakeTimers();
    const base = fixture("topcard", 3);
    const play = { ...base, design };
    const onDone = vi.fn();
    const stage = render({ play, onDone, startedAtMs: performance.now() - base.timeline.landMs });
    // Visible when the pre-empt lands, so the stage really fades instead of finishing at once.
    stage.querySelector<HTMLElement>(faded)?.style.setProperty("opacity", "1");
    render({ play, onDone, startedAtMs: performance.now() - base.timeline.landMs, preempted: true });
    const fade = animations[animations.length - 1];
    expect(fade?.options.duration).toBeLessThanOrEqual(400);
    expect(onDone).not.toHaveBeenCalled();
    // The fake animation never fires onfinish (no frames): the backup timer ends the play.
    act(() => vi.advanceTimersByTime(600));
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(base.timeline.durationMs));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("without WAAPI, a pre-empted FallbackReveal stays hidden", () => {
    vi.useFakeTimers();
    (Element.prototype as { animate?: unknown }).animate = undefined;
    const play = { ...fixture("classic", 4), design: "shell" };
    const onDone = vi.fn();
    const stage = render({ play, onDone, startedAtMs: performance.now() });
    const card = stage.querySelector<HTMLElement>(".lucky-fallback__card");
    expect(card?.style.opacity).toBe("0");
    render({ play, onDone, preempted: true });
    expect(onDone).toHaveBeenCalledTimes(1);
    // The pending "show at landMs" step must not bring the pre-empted card back.
    act(() => vi.advanceTimersByTime(play.timeline.landMs + 100));
    expect(card?.style.opacity).toBe("0");
  });

  it("calls onDone once at the end of the play, and early when pre-empted", () => {
    vi.useFakeTimers();
    const play = fixture("topcard", 3);
    const onDone = vi.fn();
    render({ play, onDone });
    act(() => vi.advanceTimersByTime(play.timeline.durationMs - 50));
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(100));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith(play.playId);

    act(() => root?.unmount());
    root = null;
    const preempted = vi.fn();
    const next = fixture("classic", 8);
    render({ play: next, onDone: preempted });
    render({ play: next, onDone: preempted, preempted: true });
    // jsdom computes no opacity, so the pre-empt fade resolves at once.
    expect(preempted).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(next.timeline.durationMs + 100));
    expect(preempted).toHaveBeenCalledTimes(1);
  });
});
