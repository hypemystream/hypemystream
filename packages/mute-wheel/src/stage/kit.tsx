import {
  type MuteWheelLiveSpin,
  type MuteWheelStageSegment,
  type MuteWheelStyle,
  formatMuteSeconds,
} from "@hms/api-contract";
import { type LuckyTheme, luckyFontStack } from "@hms/lucky";
import { LUCKY_GLYPH_PATHS } from "@hms/lucky/stage";
import type React from "react";
import { mulberry32 } from "../index";
import { formatMuteClock } from "./timeline";

/**
 * Shared pieces for the designs: the props contract, segment wording, seeded randomness, and the Lucky kit
 * (plate, viewer chip, medallion, card back / face, time box) drawn with the `--lk-*` theme variables.
 */

/** The Lucky theme emblem (star / bolt / spark). */
export type LuckyGlyph = LuckyTheme["emblem"]["glyph"];

export type Countdown = { remainingMs: number; totalMs: number } | null;

export type SpinnerProps = {
  style: MuteWheelStyle;
  spin: MuteWheelLiveSpin;
  /** 0 → 1 travel (already eased; 0 or 1 only under reduced motion). */
  progress: number;
  landed: boolean;
  /** Fill per segment index: the Lucky theme palette for the Lucky-look designs, the frame's colours otherwise. */
  colors: readonly string[];
  /** The Lucky theme's emblem (null on the non-Lucky designs). */
  glyph: LuckyGlyph | null;
};

export type TimerProps = {
  style: MuteWheelStyle;
  countdown: Countdown;
  /** The mute just ended (Full unmute, a demute to zero, or the timer ran out). */
  unmuted: boolean;
};

export type MuteWheelDesignDef = {
  Spinner: (props: SpinnerProps) => React.ReactElement;
  Timer: (props: TimerProps) => React.ReactElement;
  /** How many pointer crossings / hops one spin makes (drives the tick sound). */
  ticks: (spin: MuteWheelLiveSpin) => number;
};

// ─── Wording ──────────────────────────────────────────────────────────────────

/** "+45s", "−20s", the streamer's own label, or their "nothing" word for a 0 second segment. */
export function segmentLabel(segment: MuteWheelStageSegment, demute: boolean, nothing: string): string {
  if (segment.label) return segment.label;
  if (segment.seconds <= 0) return nothing;
  return `${demute ? "−" : "+"}${formatMuteSeconds(segment.seconds)}`;
}

export type SpinResult = { kind: "mute" | "demute" | "safe"; big: string; small: string };

/** What the landed spin means, in the streamer's words. */
export function spinResult(spin: MuteWheelLiveSpin, style: MuteWheelStyle): SpinResult {
  const segment = spin.segments[spin.winner];
  const demute = spin.action === "demute";
  const big = segment ? segmentLabel(segment, demute, style.text.nothingLabel) : "";
  if (!segment || segment.seconds <= 0) return { kind: "safe", big, small: "" };
  return demute ? { kind: "demute", big, small: "" } : { kind: "mute", big, small: style.text.mutedLabel };
}

export function spinTitle(spin: MuteWheelLiveSpin, style: MuteWheelStyle): string {
  return spin.action === "demute" ? style.text.demuteTitle : style.text.muteTitle;
}

/** Shrinks a font for long custom labels so they stay on one line (never below half size). */
export function fitFont(label: string, base: number, fits: number): number {
  return label.length <= fits ? base : Math.max(base * 0.5, (base * fits) / label.length);
}

// ─── Seeded randomness (every viewer of one spin sees the same motion) ───────

export function seeded(spin: MuteWheelLiveSpin, salt: number): () => number {
  return mulberry32((spin.seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
}

/** A hop path over `count` spots ending on `end`, never landing on the same spot twice in a row. */
export function hopPath(rand: () => number, count: number, end: number, steps: number): number[] {
  const out = new Array<number>(steps + 1);
  out[steps] = end;
  for (let i = steps - 1; i >= 0; i--) {
    let k = Math.floor(rand() * count);
    if (count > 1) {
      let guard = 0;
      while ((k === out[i + 1] || (count > 2 && i < steps - 1 && k === out[i + 2])) && guard++ < 20) {
        k = Math.floor(rand() * count);
      }
      if (k === out[i + 1]) k = (k + 1) % count;
    }
    out[i] = k;
  }
  return out;
}

export function shuffled<T>(rand: () => number, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Which step of a hop path is lit at `progress`. */
export function stepAt(path: readonly number[], progress: number): number {
  return path[Math.min(path.length - 1, Math.max(0, Math.floor(progress * (path.length - 1))))] ?? 0;
}

// ─── Lucky theme → CSS variables ─────────────────────────────────────────────

function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function glowAlpha(rgbaColor: string): number {
  const match = /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(rgbaColor);
  return match ? Number(match[1]) : 0.45;
}

/** The theme as the `--lk-*` variables the Lucky kit reads; `accent` overrides the theme accent and its glow. */
export function luckyVars(theme: LuckyTheme, accent: string | null): Record<string, string> {
  return {
    "--lk-s1": theme.surface[0],
    "--lk-s2": theme.surface[1],
    "--lk-text": theme.text,
    "--lk-muted": theme.textMuted,
    "--lk-accent": accent ?? theme.accent,
    "--lk-glow": accent ? rgba(accent, glowAlpha(theme.accentGlow)) : theme.accentGlow,
    "--lk-win": theme.win,
    "--lk-winglow": theme.winGlow,
    "--lk-segtext": theme.segmentText,
    "--lk-segout": theme.segmentTextOutline,
    "--lk-fs": theme.finish.shadow,
    "--lk-fh": theme.finish.highlight,
    "--lk-fb": theme.finish.base,
    "--lk-ink": theme.finish.ink,
    "--lk-eink": theme.emblem.ink,
    "--lk-d0": theme.emblem.disc[0],
    "--lk-d1": theme.emblem.disc[1],
    "--lk-pip": theme.emblem.pip,
    "--lk-bink": theme.cardBack.ink,
    "--lk-b0": theme.cardBack.base[0],
    "--lk-b1": theme.cardBack.base[1],
    "--lk-rim": theme.wheel.rim,
    "--lk-hub": theme.wheel.hub,
    "--lk-r": `${theme.radius}px`,
    "--lk-display": luckyFontStack(theme.font.display),
    "--lk-body": luckyFontStack(theme.font.body),
  };
}

// ─── Icons ────────────────────────────────────────────────────────────────────

export function MicIcon({ on }: { on: boolean }) {
  return on ? (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M19 11a7 7 0 0 1-14 0M12 18v3" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.7" />
      <path d="M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 11.3 5.5M12 18v3" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

export function GlyphIcon({ glyph }: { glyph: LuckyGlyph }) {
  return (
    <svg viewBox="0 0 100 100">
      <path d={LUCKY_GLYPH_PATHS[glyph]} fill="currentColor" />
    </svg>
  );
}

// ─── Lucky kit ────────────────────────────────────────────────────────────────

export function Medallion({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={className ? `lk-med ${className}` : "lk-med"}>{children}</span>;
}

/** The "• Mute wheel •" / "• +45s MUTED •" plate under (or over) a Lucky design. */
export function Plate({ spin, style, landed }: { spin: MuteWheelLiveSpin; style: MuteWheelStyle; landed: boolean }) {
  if (!landed) {
    const title = spinTitle(spin, style);
    return (
      <div className="lk-plate lk-frame" style={{ fontSize: fitFont(title, 34, 16) }}>
        {title}
      </div>
    );
  }
  const result = spinResult(spin, style);
  return (
    <div key={`res-${spin.id}`} className="lk-plate lk-frame lk-pop" style={{ fontSize: fitFont(result.big, 34, 12) }}>
      {result.big}
      {result.small ? <small>{result.small}</small> : null}
    </div>
  );
}

/** The viewer chip (initial badge + name), like Lucky's "Spun by" chip without the verb. */
export function ViewerChip({ viewer }: { viewer: string | null }) {
  if (!viewer) return null;
  const name = viewer.replace(/^@/, "");
  return (
    <span className="lk-chip">
      <i>{name.charAt(0).toUpperCase() || "?"}</i>
      {name}
    </span>
  );
}

export function CardBack({ glyph }: { glyph: LuckyGlyph | null }) {
  return (
    <div className="lk-cardback">
      <Medallion>{glyph ? <GlyphIcon glyph={glyph} /> : null}</Medallion>
    </div>
  );
}

export function CardFace({
  segment,
  demute,
  style,
  className,
}: {
  segment: MuteWheelStageSegment;
  demute: boolean;
  style: MuteWheelStyle;
  className?: string;
}) {
  const label = segmentLabel(segment, demute, style.text.nothingLabel);
  return (
    <div className={`lk-face lk-frame lk-pips${className ? ` ${className}` : ""}`}>
      <Medallion>
        <MicIcon on={demute} />
      </Medallion>
      <b style={{ fontSize: `${fitFont(label, 1, 6)}em` }}>{label}</b>
      {!demute && segment.seconds > 0 ? <em>{style.text.mutedLabel}</em> : null}
    </div>
  );
}

/** A flippable card: the back shows until `flipped`. */
export function FlipCard({
  segment,
  demute,
  style,
  glyph,
  flipped,
  className,
  cardStyle,
  hot,
  faceHot,
}: {
  segment: MuteWheelStageSegment;
  demute: boolean;
  style: MuteWheelStyle;
  glyph: LuckyGlyph | null;
  flipped: boolean;
  className?: string;
  cardStyle?: React.CSSProperties;
  hot?: boolean;
  faceHot?: boolean;
}) {
  return (
    <div className={`lk-card${flipped ? " flip" : ""}${className ? ` ${className}` : ""}`} style={cardStyle}>
      <div className="lk-card-in">
        <div className={`lk-cardback${hot ? " lk-hot" : ""}`}>
          <Medallion>{glyph ? <GlyphIcon glyph={glyph} /> : null}</Medallion>
        </div>
        <CardFace segment={segment} demute={demute} style={style} className={faceHot ? "lk-hot" : undefined} />
      </div>
    </div>
  );
}

/** The themed box that stays on screen after a Lucky-look spin, until the mute ends. */
export function LuckyTimer({ style, countdown, unmuted }: TimerProps) {
  const share = countdown && countdown.totalMs > 0 ? Math.min(1, countdown.remainingMs / countdown.totalMs) : 0;
  return (
    <div className={`lk-timer lk-frame lk-pips${unmuted ? " is-back" : ""}`}>
      <Medallion>
        <MicIcon on={unmuted} />
      </Medallion>
      <span className="lk-tx">
        {unmuted ? (
          <span className="lk-ttm is-word" style={{ fontSize: fitFont(style.text.unmutedLabel, 46, 9) }}>
            {style.text.unmutedLabel}
          </span>
        ) : (
          <>
            <span className="lk-tlb">{style.text.mutedLabel}</span>
            <span className="lk-ttm">{formatMuteClock(countdown?.remainingMs ?? 0)}</span>
          </>
        )}
      </span>
      {!unmuted && (
        <span className="lk-tbar">
          <i style={{ transform: `scaleX(${share})` }} />
        </span>
      )}
    </div>
  );
}
