"use client";

import { type CSSProperties, type ComponentType, useMemo, useState } from "react";
import { relativeLuminance } from "../color";
import { LUCKY_STAGE_SIZE, LUCKY_THEMES, type LuckyDesign } from "../constants";
import { type LuckyTheme, getLuckyTheme, luckyFontHref, luckyThemeCssVars } from "../themes";
import type { LuckyTimelinePlan } from "../timeline";
import type { LuckyPlayMessage } from "../types";
import { FallbackReveal } from "./FallbackReveal";
import { CardsFan } from "./cards/CardsFan";
import { CardsSpotlight } from "./cards/CardsSpotlight";
import { CardsTiles } from "./cards/CardsTiles";
import { CardsTopCard } from "./cards/CardsTopCard";
import { luckyNow, luckyStagePlan, luckyStagePlay } from "./clock";
import { LUCKY_STAGE_CSS } from "./stage-css";
import { WheelCarousel } from "./wheel/WheelCarousel";
import { WheelClassic } from "./wheel/WheelClassic";
import { WheelOrbit } from "./wheel/WheelOrbit";
import { WheelReel } from "./wheel/WheelReel";

/**
 * The stage contract shared by the OBS page (`apps/api/app/overlay/[overlayId]/lucky-overlay.tsx`) and the
 * desktop preview (`LuckyPreview.tsx`).
 *
 * - The stage always lays out at LUCKY_STAGE_SIZE × LUCKY_STAGE_SIZE (1080) stage px. The host scales it
 *   (`transform: scale(luckyStageScale(w, h))`, origin top left) to contain-fit its box.
 * - One stage renders ONE play. Key it by `play.playId`; a new play is a new stage.
 * - It is a stateless renderer: it never decides an outcome, never fires anything, and renders no connection
 *   chrome. It is fully transparent outside the play's own fade in / out.
 * - It never imports @hms/i18n: every on-stream string arrives pre-rendered in `play.strings` / labels.
 * - Timing is authoritative from `play.timeline`; `startedAtMs` lets a late mount seek instead of restart.
 * - A design or theme this build does not ship (version skew) renders FallbackReveal: `data-renderer` says
 *   which renderer ran ("fallback" or the design id).
 * - Pre-empt: the host keeps the old stage mounted with `preempted` (it fades out in ≤ 400 ms, then calls
 *   onDone) while the new stage starts; stack both absolutely in the same box (each is 1080 × 1080). A host
 *   that only pre-empts a play's hold / exit waits until `luckyHoldStartMs(play)` on that play's clock.
 * - Without WAAPI (jsdom, a CEF without it) designs show the frame for "now" and hold it: no motion, no flash.
 */
export type LuckyStageProps = {
  /** The play to render: a LUCKY_PLAY frame, or a preview/fixture play from composeLuckyPlay. */
  play: LuckyPlayMessage;
  /**
   * `performance.now()` at the play's t = 0 (the OBS page: when the frame arrived; the preview: when the
   * Preview click started it). A stage mounted later seeks to `performance.now() − startedAtMs`.
   * Default: the stage's mount time.
   */
  startedAtMs?: number;
  /** Silence every cue regardless of `play.style.sound`. The preview stays muted until a user gesture. */
  muted?: boolean;
  /** 0..1, overrides `play.style.sound.volume`. */
  volume?: number;
  /**
   * No speed-blur layers or glows (small previews, prefers-reduced-motion). Designs re-plan with lower motion
   * caps (fewer wheel laps); no phase time moves, so the plan still maps onto `play.timeline` 1:1.
   */
  reducedEffects?: boolean;
  /**
   * Rendered inside the desktop editor rather than an OBS page: no theme font `<link>`s (the theme stacks
   * fall back to "Arial Black" / system-ui). OBS pages load the theme fonts from bunny fonts.
   */
  preview?: boolean;
  /** A newer play pre-empts this one: cut its hold / exit short with a ≤ 400 ms fade, then call onDone. */
  preempted?: boolean;
  /** Called once with the play id when the play has fully exited (durationMs reached or pre-empt finished). */
  onDone?: (playId: string) => void;
  /** Render LUCKY_STAGE_CSS inside the stage (default true). Pass false when the host renders LuckyStageStyles once. */
  withStyles?: boolean;
  className?: string;
};

/** What a design renderer receives (WheelClassic, WheelReel, WheelCarousel, WheelOrbit, CardsSpotlight, …). */
export type LuckyDesignProps = {
  play: LuckyPlayMessage;
  /** The local plan for this play (same inputs as main's); map times onto `play.timeline` with mapPlanTime. */
  plan: LuckyTimelinePlan;
  theme: LuckyTheme;
  startedAtMs: number;
  reducedEffects: boolean;
  preview: boolean;
  preempted: boolean;
  sound: { enabled: boolean; volume: number };
  onDone: () => void;
};

/** Design renderers by id. A design missing here (a newer desktop's) renders FallbackReveal. */
const DESIGN_RENDERERS: Partial<Record<LuckyDesign, ComponentType<LuckyDesignProps>>> = {
  classic: WheelClassic,
  reel: WheelReel,
  carousel: WheelCarousel,
  orbit: WheelOrbit,
  spotlight: CardsSpotlight,
  topcard: CardsTopCard,
  fan: CardsFan,
  tiles: CardsTiles,
};

/** The scale that contain-fits the 1080 stage into a `width × height` box. */
export function luckyStageScale(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 0;
  return Math.min(width, height) / LUCKY_STAGE_SIZE;
}

/** The stage stylesheet as an inline `<style>`. */
export function LuckyStageStyles() {
  return <style>{LUCKY_STAGE_CSS}</style>;
}

export function LuckyStage({
  play: raw,
  startedAtMs,
  muted = false,
  volume,
  reducedEffects = false,
  preview = false,
  preempted = false,
  onDone,
  withStyles = true,
  className,
}: LuckyStageProps) {
  const [mountedAtMs] = useState(luckyNow);
  const startMs = startedAtMs ?? mountedAtMs;
  const play = useMemo(() => luckyStagePlay(raw), [raw]);
  const theme = getLuckyTheme(play.theme);
  const plan = useMemo(() => luckyStagePlan(play, { reducedEffects }), [play, reducedEffects]);
  const Design = plan ? DESIGN_RENDERERS[plan.design] : undefined;
  const vars = luckyThemeCssVars(theme, play.style.accent) as CSSProperties;
  const fonts = preview || !Design ? [] : luckyThemeFontHrefs(theme);
  const sound = {
    enabled: play.style.sound.enabled && !muted,
    volume: Math.max(0, Math.min(1, Number.isFinite(volume) ? (volume as number) : play.style.sound.volume)),
  };

  return (
    <div
      className={className ? `lucky-stage ${className}` : "lucky-stage"}
      style={vars}
      data-kind={play.kind}
      data-design={play.design}
      data-theme={theme.id}
      data-scheme={relativeLuminance(theme.surface[0]) > 0.5 ? "light" : "dark"}
      data-reduced={reducedEffects ? "true" : undefined}
      data-renderer={Design && plan ? plan.design : "fallback"}
    >
      {withStyles ? <LuckyStageStyles /> : null}
      {fonts.map((href) => (
        <link key={href} rel="stylesheet" href={href} />
      ))}
      {Design && plan ? (
        <Design
          play={play}
          plan={plan}
          theme={theme}
          startedAtMs={startMs}
          reducedEffects={reducedEffects}
          preview={preview}
          preempted={preempted}
          sound={sound}
          onDone={() => onDone?.(play.playId)}
        />
      ) : (
        <FallbackReveal play={play} startedAtMs={startMs} preempted={preempted} onDone={onDone} />
      )}
    </div>
  );
}

/**
 * The theme's display and body font stylesheets (deduped; none for system fonts), with `display=swap`: the
 * default would hide text for up to 3 s while a font loads, which is most of a play.
 */
export function luckyThemeFontHrefs(theme: LuckyTheme): string[] {
  const hrefs = [luckyFontHref(theme.font.display), luckyFontHref(theme.font.body)]
    .filter((href): href is string => href !== null)
    .map((href) => `${href}&display=swap`);
  return [...new Set(hrefs)];
}

/**
 * Every theme's font stylesheets, for a host page to render once at load (the OBS page) so the first play
 * does not start on fallback fonts. Not for the desktop preview (its CSP and the `preview` rule).
 */
export function LuckyFontLinks() {
  const hrefs = [...new Set(LUCKY_THEMES.flatMap((id) => luckyThemeFontHrefs(getLuckyTheme(id))))];
  return (
    <>
      {hrefs.map((href) => (
        <link key={href} rel="stylesheet" href={href} />
      ))}
    </>
  );
}
