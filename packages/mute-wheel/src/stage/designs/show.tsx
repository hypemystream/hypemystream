import type { MuteWheelLiveSpin } from "@hms/api-contract";
import type React from "react";
import { useMemo } from "react";
import { buildMuteTrack, trackWinnerIndex } from "../../index";
import {
  MicIcon,
  type MuteWheelDesignDef,
  type SpinnerProps,
  type TimerProps,
  fitFont,
  seeded,
  segmentLabel,
  spinResult,
  spinTitle,
} from "../kit";
import { formatMuteClock } from "../timeline";

/**
 * The three looks outside the Lucky family: Prime Time (a game-show wheel), Sticker Bomb (a cartoon sticker strip)
 * and Mini Pill (the smallest footprint). Prime Time and Sticker Bomb take the streamer's segment palettes; Mini
 * Pill takes the accent / panel / text colours, the font and the corners.
 */

const TRACK_LENGTH = 40;
const WIN_AT = trackWinnerIndex(TRACK_LENGTH);

function inkOn(hex: string): string {
  const lin = [0, 2, 4].map((o) => {
    const v = Number.parseInt(hex.slice(1 + o, 3 + o), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] > 0.32 ? "#111111" : "#ffffff";
}

function share(countdown: TimerProps["countdown"]): number {
  return countdown && countdown.totalMs > 0 ? Math.min(1, countdown.remainingMs / countdown.totalMs) : 0;
}

// ─── Prime Time ──────────────────────────────────────────────────────────────

const PT_R = 160;

function ptGeometry(spin: MuteWheelLiveSpin) {
  const n = Math.max(1, spin.segments.length);
  const count = n * (n <= 4 ? 3 : n <= 6 ? 2 : 1);
  const slice = 360 / count;
  const rand = seeded(spin, 2);
  const visualWinner = spin.winner + n * Math.floor(rand() * (count / n));
  const final = 5 * 360 + (360 - (visualWinner + 0.5) * slice) + (rand() - 0.5) * slice * 0.6;
  return { n, count, slice, visualWinner, final };
}

function polar(deg: number, r: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

function slicePath(index: number, count: number, r: number): string {
  const a0 = (index / count) * Math.PI * 2 - Math.PI / 2;
  const a1 = ((index + 1) / count) * Math.PI * 2 - Math.PI / 2;
  const p = (a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  return `M 0 0 L ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
}

const BULBS = Array.from({ length: 24 }, (_, i) => polar(i * 15 + 7.5, PT_R + 18));

function PrimeTimeSpinner({ style, spin, progress, landed, colors }: SpinnerProps) {
  const geo = useMemo(() => ptGeometry(spin), [spin]);
  const demute = spin.action === "demute";
  const angle = progress * geo.final;
  const frac = (((angle % geo.slice) + geo.slice) % geo.slice) / geo.slice;
  // The flapper kicks as each peg passes (only while turning).
  const kick =
    !landed && progress > 0 && progress < 1 && frac < 0.35 ? (1 - frac / 0.35) * 26 * (1 - progress * 0.6) : 0;
  const base = geo.count > 12 ? 18 : geo.count > 9 ? 22 : 25;
  const result = spinResult(spin, style);
  return (
    <div className={`pt${landed ? " landed" : ""}`}>
      <div className="pt-wheel">
        <svg className="pt-svg" viewBox="-215 -215 430 430" aria-hidden="true">
          <defs>
            <linearGradient id="pt-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff1b8" />
              <stop offset="0.35" stopColor="#f2b705" />
              <stop offset="0.7" stopColor="#a86b00" />
              <stop offset="1" stopColor="#ffd966" />
            </linearGradient>
            <radialGradient id="pt-shine" cx="0.35" cy="0.25" r="0.85">
              <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
              <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.38" />
            </radialGradient>
          </defs>
          <circle r={PT_R + 18} fill="none" stroke="url(#pt-gold)" strokeWidth={28} />
          <circle r={PT_R + 3} fill="#2b1600" />
          <g transform={`rotate(${angle})`}>
            {Array.from({ length: geo.count }, (_, i) => {
              const segment = spin.segments[i % geo.n];
              const label = segmentLabel(segment, demute, style.text.nothingLabel);
              return (
                <g key={`${spin.id}:${i}`}>
                  <path
                    d={slicePath(i, geo.count, PT_R)}
                    fill={colors[(i % geo.n) % colors.length] ?? segment.color}
                    stroke="#2b1600"
                    strokeWidth={2.5}
                  />
                  <text
                    transform={`rotate(${(i + 0.5) * geo.slice - 90}) translate(${PT_R * 0.68} 0) rotate(90)`}
                    className="pt-label"
                    fontSize={fitFont(label, base, 4)}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {label}
                  </text>
                </g>
              );
            })}
            {Array.from({ length: geo.count }, (_, i) => {
              const [x, y] = polar(i * geo.slice, PT_R - 5);
              return <circle key={`peg-${spin.id}:${i}`} cx={x} cy={y} r={4.5} className="pt-peg" />;
            })}
            <path d={slicePath(geo.visualWinner, geo.count, PT_R)} className="pt-win" />
          </g>
          <circle r={PT_R} fill="url(#pt-shine)" />
          {BULBS.map(([x, y], i) => (
            <circle
              key={`bulb-${x.toFixed(1)}-${y.toFixed(1)}`}
              cx={x}
              cy={y}
              r={5}
              className={`pt-bulb ${i % 2 ? "odd" : "even"}`}
            />
          ))}
          <circle r={50} fill="#1d1235" stroke="url(#pt-gold)" strokeWidth={7} />
          <g transform="translate(-17 -17) scale(1.42)" className="pt-hubicon">
            <path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.7M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 11.3 5.5M12 18v3M3 3l18 18" />
          </g>
          <g transform={`rotate(${-kick} 0 -206)`}>
            <path
              d="M-18 -210 Q0 -219 18 -210 L0 -158 Z"
              fill="#e5383b"
              stroke="url(#pt-gold)"
              strokeWidth={4}
              strokeLinejoin="round"
            />
            <circle cy={-206} r={5} fill="url(#pt-gold)" />
          </g>
        </svg>
        <div className={`pt-burst${landed ? " on" : ""}${result.kind === "mute" ? "" : " cool"}`}>
          <div className="pt-rays" />
          <div className="pt-res">
            <b style={{ fontSize: fitFont(result.big, 80, 5) }}>{result.big}</b>
            {result.small ? <span>{result.small}</span> : null}
          </div>
        </div>
      </div>
      <div className={`pt-ribbon${demute ? " demute" : ""}`}>{spinTitle(spin, style)}</div>
      <div className="pt-viewer">{spin.viewer ?? ""}</div>
    </div>
  );
}

function PrimeTimeTimer({ style, countdown, unmuted }: TimerProps) {
  return (
    <div className={`pt-tbox${unmuted ? " ok" : ""}`}>
      <span className="pt-tlb">{unmuted ? "" : style.text.mutedLabel}</span>
      <span className="pt-ttm" style={unmuted ? { fontSize: fitFont(style.text.unmutedLabel, 64, 8) } : undefined}>
        {unmuted ? style.text.unmutedLabel : formatMuteClock(countdown?.remainingMs ?? 0)}
      </span>
      {!unmuted && (
        <span className="pt-tbar">
          <i style={{ transform: `scaleX(${share(countdown)})` }} />
        </span>
      )}
    </div>
  );
}

export const primeTime: MuteWheelDesignDef = {
  Spinner: PrimeTimeSpinner,
  Timer: PrimeTimeTimer,
  ticks: (spin) => {
    const geo = ptGeometry(spin);
    return Math.round(geo.final / geo.slice);
  },
};

// ─── Sticker Bomb ────────────────────────────────────────────────────────────

const STICKER = { card: 106, gap: 16, width: 500 };

function StickerBombSpinner({ style, spin, progress, landed, colors }: SpinnerProps) {
  const track = useMemo(() => buildMuteTrack(spin.segments, spin.winner, spin.seed, TRACK_LENGTH), [spin]);
  const demute = spin.action === "demute";
  const pitch = STICKER.card + STICKER.gap;
  const x = STICKER.width / 2 - STICKER.card / 2 - progress * WIN_AT * pitch;
  const result = spinResult(spin, style);
  const stamp = result.kind === "mute" ? `${style.text.mutedLabel}!` : result.big;
  return (
    <div className={`sb${landed ? " landed" : ""}`}>
      <div className="sb-head">
        <div className={`sb-stk sb-title${demute ? " demute" : ""}`}>{spinTitle(spin, style)}</div>
        {spin.viewer ? <div className="sb-stk sb-who">{spin.viewer}</div> : null}
      </div>
      <div className="sb-rail">
        <svg className="sb-arrow" viewBox="0 0 40 36" aria-hidden="true">
          <path d="M3 3h34L20 33z" fill="#ffd23f" stroke="#111" strokeWidth={4} strokeLinejoin="round" />
        </svg>
        <div className="sb-win">
          <div className="sb-strip" style={{ transform: `translate3d(${x}px,0,0)` }}>
            {track.map((k, i) => {
              const segment = spin.segments[k];
              const label = segmentLabel(segment, demute, style.text.nothingLabel);
              const fill = colors[k % Math.max(1, colors.length)] ?? segment.color;
              return (
                <div
                  key={`${spin.id}:${i}`}
                  className={`sb-stk sb-card${landed && i === WIN_AT ? " win" : ""}`}
                  style={{ background: fill, color: inkOn(fill), fontSize: fitFont(label, 38, 4) }}
                >
                  {label}
                </div>
              );
            })}
          </div>
        </div>
        <div
          className={`sb-stamp${landed ? " on" : ""}${result.kind === "mute" ? "" : result.kind === "safe" ? " safe" : " ok"}`}
          style={{ fontSize: fitFont(stamp, 56, 7) }}
        >
          {stamp}
        </div>
      </div>
    </div>
  );
}

function StickerBombTimer({ style, countdown, unmuted }: TimerProps) {
  return (
    <div className={`sb-stk sb-count${unmuted ? " ok" : ""}`}>
      <span className="sb-ic">
        <MicIcon on={unmuted} />
      </span>
      <span className="sb-tm">{unmuted ? style.text.unmutedLabel : formatMuteClock(countdown?.remainingMs ?? 0)}</span>
      {!unmuted && (
        <span className="sb-bar">
          <i style={{ transform: `scaleX(${share(countdown)})` }} />
        </span>
      )}
    </div>
  );
}

export const stickerBomb: MuteWheelDesignDef = {
  Spinner: StickerBombSpinner,
  Timer: StickerBombTimer,
  ticks: () => WIN_AT,
};

// ─── Mini Pill ───────────────────────────────────────────────────────────────

const PILL_ROW = 40;

function MiniPillSpinner({ style, spin, progress, landed }: SpinnerProps) {
  const track = useMemo(() => buildMuteTrack(spin.segments, spin.winner, spin.seed, TRACK_LENGTH), [spin]);
  const demute = spin.action === "demute";
  const result = spinResult(spin, style);
  const label = landed
    ? result.kind === "mute"
      ? style.text.mutedLabel
      : result.kind === "safe"
        ? style.text.nothingLabel
        : style.text.demuteTitle
    : spinTitle(spin, style);
  return (
    <div className={`mp${demute ? " demute" : ""}`} style={{ "--mp-p": 1 } as React.CSSProperties}>
      <span className="mp-ic">
        <MicIcon on={false} />
      </span>
      <span className="mp-mid">
        <span className="mp-lb">{label}</span>
        <span className="mp-tk">
          <span className="mp-strip" style={{ transform: `translate3d(0,${-progress * WIN_AT * PILL_ROW}px,0)` }}>
            {track.map((k, i) => (
              <span key={`${spin.id}:${i}`} className="mp-row">
                {segmentLabel(spin.segments[k], demute, style.text.nothingLabel)}
              </span>
            ))}
          </span>
        </span>
      </span>
      {spin.viewer ? <span className="mp-who">{spin.viewer}</span> : null}
    </div>
  );
}

function MiniPillTimer({ style, countdown, unmuted }: TimerProps) {
  return (
    <div
      className={`mp${unmuted ? " ok" : ""}`}
      style={{ "--mp-p": unmuted ? 1 : share(countdown) } as React.CSSProperties}
    >
      <span className="mp-ic">
        <MicIcon on={unmuted} />
      </span>
      <span className="mp-mid">
        <span className="mp-lb">{unmuted ? "" : style.text.mutedLabel}</span>
        <span className="mp-tk">
          <span className="mp-row">
            {unmuted ? style.text.unmutedLabel : formatMuteClock(countdown?.remainingMs ?? 0)}
          </span>
        </span>
      </span>
    </div>
  );
}

export const miniPill: MuteWheelDesignDef = { Spinner: MiniPillSpinner, Timer: MiniPillTimer, ticks: () => WIN_AT };
