import {
  MUTE_WHEEL_DESIGN_SIZE,
  type MuteWheelLiveFrame,
  type MuteWheelLiveSpin,
  type MuteWheelStyle,
  isMuteWheelLuckyDesign,
} from "@hms/api-contract";
import { getLuckyTheme } from "@hms/lucky";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { MUTE_WHEEL_SHOW_FONT, muteSpinEase, muteWheelFontStack, muteWheelLuckyPalette } from "../index";
import { MUTE_WHEEL_DESIGN_DEFS } from "./designs";
import { type Countdown, luckyVars } from "./kit";
import { playLand, playTick } from "./sound";
import { MUTE_WHEEL_STAGE_CSS } from "./stage-css";
import { EMPTY_ANCHORS, type StageAnchors, anchorFrame } from "./timeline";

export type MuteWheelStageProps = {
  style: MuteWheelStyle;
  /** The frame as received (null = nothing on screen). */
  frame: MuteWheelLiveFrame | null;
  /**
   * `performance.now()` when `frame` was received; the stage ages it locally from there. A value in the future
   * freezes the frame as sent (gallery thumbnails).
   */
  receivedAt: number;
  /** "obs" fills the browser source on a transparent page; "preview" fits its parent box. */
  mode?: "obs" | "preview";
  /** Never play sounds (e.g. a gallery thumbnail). */
  silent?: boolean;
  className?: string;
};

/** How long the "unmuted" box stays after a mute ends (a Full unmute, a demute to zero, or the timer running out). */
export const MUTE_WHEEL_UNMUTED_HOLD_MS = 2300;

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

/** Fits the design's canvas into the root box (ResizeObserver; no layout reads per frame). */
function useFit(ref: React.RefObject<HTMLDivElement | null>, width: number, height: number): number {
  const [fit, setFit] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setFit(Math.min(rect.width / width, rect.height / height));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, width, height]);
  return fit;
}

function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

type Shown = { spin: MuteWheelLiveSpin; progress: number; landed: boolean };

/** What is on screen: the spinner (turning, or landed with its result) or the time box (counting, or unmuted). */
export type MuteWheelStagePhase = "hidden" | "spin" | "reveal" | "timer" | "unmuted";

/**
 * The Mute Wheel widget: one of ten designs on a transparent background. A spin plays in the design's spinner,
 * lands and shows its result for as long as the engine shows the result; then the spinner fades away and only the
 * design's time box stays until the mute ends, followed by a short "unmuted" box. Under reduced motion the result
 * simply appears when the spin time is up and nothing transitions.
 */
export function MuteWheelStage({
  style,
  frame,
  receivedAt,
  mode = "obs",
  silent = false,
  className,
}: MuteWheelStageProps): React.ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const size = MUTE_WHEEL_DESIGN_SIZE[style.design];
  const fit = useFit(rootRef, size.width, size.height);
  const def = MUTE_WHEEL_DESIGN_DEFS[style.design];
  const lucky = isMuteWheelLuckyDesign(style.design);
  const theme = lucky ? getLuckyTheme(style.theme) : null;

  // Anchors persist across frames (polls repeat the same spin); recomputed only when a frame arrives.
  const anchorsRef = useRef<StageAnchors>(EMPTY_ANCHORS);
  const anchors = useMemo(() => {
    anchorsRef.current = anchorFrame(anchorsRef.current, frame, receivedAt);
    return anchorsRef.current;
  }, [frame, receivedAt]);

  const frozen = receivedAt > now() + 1000;
  const [clock, setClock] = useState(now);
  const animating = !frozen && (anchors.spin !== null || anchors.mute !== null || anchors.result !== null);
  useEffect(() => {
    if (!animating) return;
    let raf = 0;
    const loop = () => {
      setClock(now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animating]);
  const t = frozen ? receivedAt : Math.max(clock, receivedAt);

  // The spin on screen (turning, or landed while its result shows).
  let spinning: Shown | null = null;
  if (anchors.spin) {
    const elapsed = Math.max(0, t - anchors.spin.startAt);
    const raw = Math.min(1, elapsed / Math.max(1, anchors.spin.spin.durationMs));
    const landed = raw >= 1;
    spinning = { spin: anchors.spin.spin, progress: reduced ? (landed ? 1 : 0) : muteSpinEase(raw), landed };
  } else if (anchors.result && anchors.result.result.action !== "unmute" && anchors.lastSpin) {
    spinning = { spin: anchors.lastSpin, progress: 1, landed: true };
  }
  const countdown: Countdown =
    anchors.mute && anchors.mute.endAt - t > 0
      ? { remainingMs: anchors.mute.endAt - t, totalMs: Math.max(anchors.mute.totalMs, anchors.mute.endAt - t) }
      : null;
  const fullUnmute = anchors.result?.result.action === "unmute";

  // The short "unmuted" box after a mute ends. It waits for any reveal to finish, then holds for a moment.
  const hold = useRef<{ wasMuted: boolean; pending: boolean; from: number }>({
    wasMuted: false,
    pending: false,
    from: 0,
  });
  const h = hold.current;
  if (!frozen) {
    if (h.wasMuted && !countdown) {
      h.pending = true;
      h.from = t;
    }
    if (countdown) h.pending = false;
    h.wasMuted = countdown !== null;
    if (h.pending && (spinning || fullUnmute)) h.from = t;
    if (h.pending && !spinning && !fullUnmute && t - h.from >= MUTE_WHEEL_UNMUTED_HOLD_MS) h.pending = false;
  }
  const holding = h.pending && t - h.from < MUTE_WHEEL_UNMUTED_HOLD_MS;
  useEffect(() => {
    if (!hold.current.pending || animating) return;
    const timer = setTimeout(
      () => setClock(now()),
      Math.max(0, hold.current.from + MUTE_WHEEL_UNMUTED_HOLD_MS - now()) + 30,
    );
    return () => clearTimeout(timer);
  });

  const phase: MuteWheelStagePhase = spinning
    ? spinning.landed
      ? "reveal"
      : "spin"
    : countdown
      ? "timer"
      : fullUnmute || holding
        ? "unmuted"
        : "hidden";
  // Keep the last spin drawn (fading out) behind the time box.
  const shown: Shown | null =
    spinning ?? (anchors.lastSpin ? { spin: anchors.lastSpin, progress: 1, landed: true } : null);

  // Sounds: a tick per item passing the pointer, a chime on landing.
  const soundOn = !silent && !frozen && (frame?.sound.enabled ?? false);
  const volume = frame?.sound.volume ?? 0;
  const lastTickRef = useRef<{ id: string; index: number; landed: boolean } | null>(null);
  const tickIndex = spinning ? Math.floor(spinning.progress * def.ticks(spinning.spin)) : 0;
  useEffect(() => {
    if (!spinning) {
      lastTickRef.current = null;
      return;
    }
    const prev = lastTickRef.current;
    const id = spinning.spin.id;
    if (prev && prev.id === id) {
      if (soundOn && !reduced && tickIndex > prev.index && !spinning.landed) playTick(volume);
      if (soundOn && spinning.landed && !prev.landed) playLand(volume, spinning.spin.action === "mute");
    }
    lastTickRef.current = { id, index: tickIndex, landed: spinning.landed };
  });

  const shownSpin = shown?.spin ?? null;
  const colors = useMemo(() => {
    if (!shownSpin) return [];
    if (lucky) return muteWheelLuckyPalette(style.theme, shownSpin.action === "demute");
    return shownSpin.segments.map((segment) => segment.color);
  }, [shownSpin, lucky, style.theme]);

  const cssVars = (
    theme
      ? luckyVars(theme, style.themeAccent)
      : {
          "--mws-accent": style.colors.accent,
          "--mws-panel": rgba(style.colors.panel, style.panelOpacity),
          "--mws-panel-edge": rgba(style.colors.text, style.panelOpacity > 0 ? 0.12 : 0),
          "--mws-text": style.colors.text,
          "--mws-text-dim": rgba(style.colors.text, 0.7),
          "--mws-track": rgba(style.colors.text, 0.14),
          "--mws-font": muteWheelFontStack(style.font),
          "--mws-show": muteWheelFontStack(MUTE_WHEEL_SHOW_FONT),
          "--mws-radius": style.corners === "sharp" ? "18px" : "999px",
        }
  ) as React.CSSProperties;

  const k = fit * style.scale;
  const { Spinner, Timer } = def;
  return (
    <div
      ref={rootRef}
      className={`mws-root mws-${mode}${reduced ? " mws-reduced" : ""}${className ? ` ${className}` : ""}`}
      style={cssVars}
      data-design={style.design}
      data-finish={theme?.finish.kind}
      data-pattern={theme?.cardBack.pattern}
      data-phase={phase}
      aria-hidden={mode === "obs" ? undefined : true}
    >
      <style>{MUTE_WHEEL_STAGE_CSS}</style>
      <div
        className={`mws-canvas${phase !== "hidden" ? " is-visible" : ""}${reduced && spinning && !spinning.landed ? " is-choosing" : ""}`}
        style={{ width: size.width, height: size.height, transform: `translate(-50%, -50%) scale(${k})` }}
      >
        <div className={`mws-layer mws-spin-layer${phase === "spin" || phase === "reveal" ? " is-on" : ""}`}>
          {shown ? (
            <Spinner
              style={style}
              spin={shown.spin}
              progress={shown.progress}
              landed={shown.landed}
              colors={colors}
              glyph={theme?.emblem.glyph ?? null}
            />
          ) : null}
        </div>
        <div className={`mws-layer mws-timer-layer${phase === "timer" || phase === "unmuted" ? " is-on" : ""}`}>
          <Timer style={style} countdown={countdown} unmuted={phase === "unmuted"} />
        </div>
      </div>
    </div>
  );
}
