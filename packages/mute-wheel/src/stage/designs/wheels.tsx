import type { MuteWheelLiveSpin } from "@hms/api-contract";
import { LUCKY_GLYPH_PATHS } from "@hms/lucky/stage";
import { useId, useMemo } from "react";
import { buildMuteTrack, trackWinnerIndex } from "../../index";
import {
  LuckyTimer,
  Medallion,
  MicIcon,
  type MuteWheelDesignDef,
  Plate,
  type SpinnerProps,
  ViewerChip,
  fitFont,
  seeded,
  segmentLabel,
  spinResult,
  spinTitle,
} from "../kit";

/**
 * The Lucky-look spinners: Classic Wheel (Lucky's classic wheel), Time Reel (Lucky's event reel), Time Stack
 * (Lucky's vertical reel) and Orbit (Lucky's orbit). After the reveal the stage swaps each for the Lucky time box.
 */

const TRACK_LENGTH = 40;
const WIN_AT = trackWinnerIndex(TRACK_LENGTH);

// ─── Classic Wheel ──────────────────────────────────────────────────────────

const WHEEL_R = 200;

function wheelGeometry(spin: MuteWheelLiveSpin) {
  const n = Math.max(1, spin.segments.length);
  const count = n <= 3 ? n * 2 : n;
  const slice = 360 / count;
  const rand = seeded(spin, 1);
  const visualWinner = spin.winner + n * Math.floor(rand() * (count / n));
  const jitter = (rand() - 0.5) * slice * 0.6;
  const final = 5 * 360 + (360 - (visualWinner + 0.5) * slice) + jitter;
  return { n, count, slice, visualWinner, final };
}

function slicePath(index: number, count: number, r: number): string {
  const a0 = (index / count) * Math.PI * 2 - Math.PI / 2;
  const a1 = ((index + 1) / count) * Math.PI * 2 - Math.PI / 2;
  const p = (a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  return `M 0 0 L ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
}

function polar(deg: number, r: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

function ClassicWheelSpinner({ style, spin, progress, landed, colors, glyph }: SpinnerProps) {
  const foil = `mws-foil-${useId().replace(/:/g, "")}`;
  const geo = useMemo(() => wheelGeometry(spin), [spin]);
  const demute = spin.action === "demute";
  const base = geo.count > 10 ? 22 : geo.count > 8 ? 25 : 30;
  const slices = useMemo(
    () =>
      Array.from({ length: geo.count }, (_, i) => {
        const segment = spin.segments[i % geo.n];
        const label = segmentLabel(segment, demute, style.text.nothingLabel);
        return { key: `${spin.id}:${i}`, i, label, color: colors[(i % geo.n) % colors.length] ?? segment.color };
      }),
    [spin, geo, demute, style.text.nothingLabel, colors],
  );
  return (
    <div className={`cw${landed ? " landed" : ""}`}>
      <div className="cw-wheel">
        <svg className="cw-svg" viewBox="-230 -230 460 460" aria-hidden="true">
          <defs>
            <linearGradient id={foil} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: "var(--lk-fh)" }} />
              <stop offset="0.3" style={{ stopColor: "var(--lk-fb)" }} />
              <stop offset="0.6" style={{ stopColor: "var(--lk-fs)" }} />
              <stop offset="0.85" style={{ stopColor: "var(--lk-fh)" }} />
              <stop offset="1" style={{ stopColor: "var(--lk-fb)" }} />
            </linearGradient>
          </defs>
          <circle r={WHEEL_R + 11} fill="none" stroke={`url(#${foil})`} strokeWidth={20} />
          <circle r={WHEEL_R + 22} fill="none" className="cw-ink" strokeWidth={2.5} />
          <circle r={WHEEL_R + 1} className="cw-rim" strokeWidth={2.5} />
          <g transform={`rotate(${progress * geo.final})`}>
            {slices.map(({ key, i, label, color }) => (
              <g key={key}>
                <path d={slicePath(i, geo.count, WHEEL_R)} fill={color} className="cw-slice" />
                <text
                  transform={`rotate(${(i + 0.5) * geo.slice - 90}) translate(${WHEEL_R * 0.6} 0)`}
                  className="cw-label"
                  fontSize={fitFont(label, base, 5)}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {label}
                </text>
              </g>
            ))}
            <path d={slicePath(geo.visualWinner, geo.count, WHEEL_R)} className="cw-win" />
          </g>
          {slices.map(({ key, i }) => {
            const [x, y] = polar(i * geo.slice, WHEEL_R + 11);
            return <circle key={`stud-${key}`} cx={x} cy={y} r={5} className="cw-stud" />;
          })}
          <circle r={38} className="cw-hub" strokeWidth={2} />
          <circle r={34} fill="none" stroke={`url(#${foil})`} strokeWidth={6} />
          {glyph ? (
            <path d={LUCKY_GLYPH_PATHS[glyph]} transform="translate(-17 -17) scale(0.34)" className="cw-glyph" />
          ) : null}
          <g transform={`translate(0 -${WHEEL_R + 14})`}>
            <path d="M0 26 L-17 -2 Q0 -18 17 -2 Z" fill={`url(#${foil})`} className="cw-pin" strokeWidth={2.5} />
            <circle cy={-1} r={6.5} className="cw-gem" strokeWidth={2} />
          </g>
        </svg>
      </div>
      <div className="cw-under">
        <Plate spin={spin} style={style} landed={landed} />
        <ViewerChip viewer={spin.viewer} />
      </div>
    </div>
  );
}

export const classicWheel: MuteWheelDesignDef = {
  Spinner: ClassicWheelSpinner,
  Timer: LuckyTimer,
  ticks: (spin) => {
    const geo = wheelGeometry(spin);
    return Math.round(geo.final / geo.slice);
  },
};

// ─── Time Reel / Time Stack ──────────────────────────────────────────────────

function useTrack(spin: MuteWheelLiveSpin) {
  return useMemo(() => buildMuteTrack(spin.segments, spin.winner, spin.seed, TRACK_LENGTH), [spin]);
}

const REEL = { tile: 116, gap: 14, width: 660 };

function TimeReelSpinner({ style, spin, progress, landed }: SpinnerProps) {
  const track = useTrack(spin);
  const demute = spin.action === "demute";
  const pitch = REEL.tile + REEL.gap;
  const x = REEL.width / 2 - REEL.tile / 2 - progress * WIN_AT * pitch;
  return (
    <div className={`tr${landed ? " landed" : ""}`}>
      <ViewerChip viewer={spin.viewer} />
      <div className="tr-band">
        <div className="tr-win">
          <div className="tr-strip" style={{ transform: `translate3d(${x}px,0,0)` }}>
            {track.map((k, i) => {
              const label = segmentLabel(spin.segments[k], demute, style.text.nothingLabel);
              return (
                <div
                  key={`${spin.id}:${i}`}
                  className={`tr-tile lk-frame lk-pips${landed && i === WIN_AT ? " is-win lk-hot" : ""}`}
                >
                  <Medallion>
                    <MicIcon on={demute} />
                  </Medallion>
                  <b style={{ fontSize: fitFont(label, 28, 5) }}>{label}</b>
                </div>
              );
            })}
          </div>
        </div>
        <span className="tr-mk top" />
        <span className="tr-mk bot" />
      </div>
      <Plate spin={spin} style={style} landed={landed} />
    </div>
  );
}

export const timeReel: MuteWheelDesignDef = { Spinner: TimeReelSpinner, Timer: LuckyTimer, ticks: () => WIN_AT };

const STACK = { pitch: 68, center: 140 };

function TimeStackSpinner({ style, spin, progress, landed }: SpinnerProps) {
  const track = useTrack(spin);
  const demute = spin.action === "demute";
  const y = STACK.center - progress * WIN_AT * STACK.pitch;
  return (
    <div className={`ts${landed ? " landed" : ""}`}>
      <Plate spin={spin} style={style} landed={landed} />
      <div className="ts-col">
        <div className="ts-win">
          <div className="ts-strip" style={{ transform: `translate3d(0,${y}px,0)` }}>
            {track.map((k, i) => {
              const segment = spin.segments[k];
              const label = segmentLabel(segment, demute, style.text.nothingLabel);
              return (
                <div key={`${spin.id}:${i}`} className={`ts-row lk-frame${landed && i === WIN_AT ? " is-win" : ""}`}>
                  <Medallion>
                    <MicIcon on={demute} />
                  </Medallion>
                  <b style={{ fontSize: fitFont(label, 28, 10) }}>{label}</b>
                </div>
              );
            })}
          </div>
        </div>
        <div className="ts-sel" />
      </div>
      <ViewerChip viewer={spin.viewer} />
    </div>
  );
}

export const timeStack: MuteWheelDesignDef = { Spinner: TimeStackSpinner, Timer: LuckyTimer, ticks: () => WIN_AT };

// ─── Orbit ───────────────────────────────────────────────────────────────────

function orbitGeometry(spin: MuteWheelLiveSpin) {
  const n = Math.max(1, spin.segments.length);
  const count = n < 5 ? n * 2 : n;
  const rand = seeded(spin, 4);
  const start = Math.floor(rand() * count);
  const visualWinner = spin.winner + n * Math.floor(rand() * (count / n));
  const steps = 3 * count + ((visualWinner - start + count) % count);
  return { n, count, start, steps };
}

const ORBIT_BOX = 480;

function OrbitSpinner({ style, spin, progress, landed }: SpinnerProps) {
  const geo = useMemo(() => orbitGeometry(spin), [spin]);
  const demute = spin.action === "demute";
  const size = geo.count > 9 ? 74 : geo.count > 7 ? 84 : 94;
  const ringR = ORBIT_BOX / 2 - size / 2 - 8;
  const lit = (geo.start + Math.min(geo.steps, Math.floor(progress * geo.steps))) % geo.count;
  const litLabel = segmentLabel(spin.segments[lit % geo.n], demute, style.text.nothingLabel);
  const result = landed ? spinResult(spin, style) : null;
  const big = result ? result.big : litLabel;
  return (
    <div className={`ob${landed ? " landed" : ""}`}>
      <div className="ob-ring">
        {Array.from({ length: geo.count }, (_, i) => {
          const [x, y] = polar((i / geo.count) * 360, ringR);
          const label = segmentLabel(spin.segments[i % geo.n], demute, style.text.nothingLabel);
          return (
            <div
              key={`${spin.id}:${i}`}
              className={`ob-b lk-frame${i === lit ? " on lk-hot" : ""}`}
              style={{
                left: ORBIT_BOX / 2 + x,
                top: ORBIT_BOX / 2 + y,
                width: size,
                height: size,
                fontSize: fitFont(label, size > 80 ? 24 : 20, 5),
              }}
            >
              <span>{label}</span>
            </div>
          );
        })}
        <div className="ob-c lk-frame lk-pips">
          <i>{result ? result.small || spinTitle(spin, style) : spinTitle(spin, style)}</i>
          <b
            key={landed ? "res" : "spin"}
            className={landed ? "lk-pop" : undefined}
            style={{ fontSize: fitFont(big, 44, 6) }}
          >
            {big}
          </b>
        </div>
      </div>
      <ViewerChip viewer={spin.viewer} />
    </div>
  );
}

export const orbit: MuteWheelDesignDef = {
  Spinner: OrbitSpinner,
  Timer: LuckyTimer,
  ticks: (spin) => orbitGeometry(spin).steps,
};
