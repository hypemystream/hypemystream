import type { MuteWheelLiveSpin, MuteWheelStageSegment } from "@hms/api-contract";
import type React from "react";
import { useMemo } from "react";
import {
  FlipCard,
  LuckyTimer,
  type MuteWheelDesignDef,
  Plate,
  type SpinnerProps,
  ViewerChip,
  hopPath,
  seeded,
  shuffled,
  stepAt,
} from "../kit";

/**
 * The Lucky Cards looks: Card Pick (spotlight: shuffle, lift, flip), Mystery Tiles (a glow hops over face-down
 * tiles, one flips) and Card Fan (a hand of cards, one is drawn). Every choice is seeded from the spin, so every
 * viewer of one spin sees the same shuffle.
 */

const others = (spin: MuteWheelLiveSpin): number[] => spin.segments.map((_, i) => i).filter((i) => i !== spin.winner);

const transform = (x: number, y: number, r: number, s: number) =>
  `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;

// ─── Card Pick ───────────────────────────────────────────────────────────────

const PICK_GATHERS = 4;
const PICK_SHUFFLE_END = 0.78;

function pickDeal(spin: MuteWheelLiveSpin) {
  const count = Math.max(3, Math.min(5, spin.segments.length));
  const mid = Math.floor(count / 2);
  const rest = shuffled(seeded(spin, 10), others(spin));
  const faces: MuteWheelStageSegment[] = Array.from({ length: count }, (_, i) => {
    if (i === mid) return spin.segments[spin.winner];
    const k = rest.length ? rest[(i > mid ? i - 1 : i) % rest.length] : spin.winner;
    return spin.segments[k];
  });
  const layers = Array.from({ length: PICK_GATHERS }, (_, cycle) =>
    shuffled(
      seeded(spin, 20 + cycle),
      faces.map((_, i) => i),
    ),
  );
  return { count, mid, faces, layers };
}

function CardPickSpinner({ style, spin, progress, landed, glyph }: SpinnerProps) {
  const deal = useMemo(() => pickDeal(spin), [spin]);
  const demute = spin.action === "demute";
  const spread = (i: number) => (i - (deal.count - 1) / 2) * 146;
  return (
    <div className={`cp${landed ? " landed" : ""}`}>
      <div className="cp-table">
        <div className="lk-raysbox">
          <div className="lk-rays" />
        </div>
        {deal.faces.map((segment, i) => {
          let cardStyle: React.CSSProperties;
          if (landed || progress >= PICK_SHUFFLE_END) {
            const q = landed ? 1 : (progress - PICK_SHUFFLE_END) / (1 - PICK_SHUFFLE_END);
            const chosen = i === deal.mid;
            cardStyle = {
              transform: transform(spread(i), chosen ? -30 * q : 0, 0, chosen ? 1 + 0.16 * q : 1),
              zIndex: chosen ? 9 : 1,
              opacity: chosen ? 1 : landed ? 0.22 : 1 - 0.35 * q,
            };
          } else {
            const q = progress / PICK_SHUFFLE_END;
            const gather = Math.abs(Math.sin(q * Math.PI * PICK_GATHERS)) * (1 - q * 0.35);
            const cycle = Math.min(PICK_GATHERS - 1, Math.floor(q * PICK_GATHERS));
            cardStyle = {
              transform: transform(spread(i) * (1 - gather), -14 * gather, (i - (deal.count - 1) / 2) * 5 * gather, 1),
              zIndex: deal.layers[cycle][i] + 1,
            };
          }
          return (
            <FlipCard
              key={`${spin.id}:${i}`}
              segment={segment}
              demute={demute}
              style={style}
              glyph={glyph}
              flipped={landed && i === deal.mid}
              className="cp-card"
              cardStyle={cardStyle}
            />
          );
        })}
      </div>
      <div className="cp-under">
        <Plate spin={spin} style={style} landed={landed} />
        <ViewerChip viewer={spin.viewer} />
      </div>
    </div>
  );
}

export const cardPick: MuteWheelDesignDef = {
  Spinner: CardPickSpinner,
  Timer: LuckyTimer,
  ticks: () => PICK_GATHERS * 2,
};

// ─── Mystery Tiles ───────────────────────────────────────────────────────────

const TILE_HOPS = 18;

function tilesDeal(spin: MuteWheelLiveSpin) {
  const n = Math.max(1, spin.segments.length);
  const order = shuffled(
    seeded(spin, 5),
    spin.segments.map((_, i) => i),
  );
  const winPos = Math.max(0, order.indexOf(spin.winner));
  const path = hopPath(seeded(spin, 6), n, winPos, TILE_HOPS);
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const w = n > 9 ? 104 : 116;
  const h = n > 9 ? 120 : 136;
  const gap = 14;
  const pos = order.map((_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    return [(col - (inRow - 1) / 2) * (w + gap), (row - (rows - 1) / 2) * (h + gap)] as const;
  });
  return { order, winPos, path, w, h, pos };
}

function MysteryTilesSpinner({ style, spin, progress, landed, glyph }: SpinnerProps) {
  const deal = useMemo(() => tilesDeal(spin), [spin]);
  const demute = spin.action === "demute";
  const lit = landed ? -1 : stepAt(deal.path, progress);
  const [wx, wy] = deal.pos[deal.winPos] ?? [0, 0];
  return (
    <div className={`mt${landed ? " landed" : ""}`}>
      <div className="mt-grid">
        <div className="lk-raysbox" style={{ transform: `translate(${wx}px,${wy}px)` }}>
          <div className="lk-rays" />
        </div>
        {deal.order.map((k, i) => {
          const [x, y] = deal.pos[i];
          const win = i === deal.winPos;
          const scale = landed && win ? 1.16 : i === lit ? 1.07 : 1;
          return (
            <FlipCard
              key={`${spin.id}:${i}`}
              segment={spin.segments[k]}
              demute={demute}
              style={style}
              glyph={glyph}
              flipped={landed}
              className="mt-tile"
              hot={i === lit}
              faceHot={landed && win}
              cardStyle={{
                width: deal.w,
                height: deal.h,
                margin: `${-deal.h / 2}px 0 0 ${-deal.w / 2}px`,
                transform: `translate(${x}px,${y}px) scale(${scale})`,
                opacity: landed && !win ? 0.35 : 1,
                zIndex: landed && win ? 5 : 1,
                transitionDelay: landed && !win ? `${350 + i * 40}ms` : "0ms",
              }}
            />
          );
        })}
      </div>
      <div className="mt-under">
        <Plate spin={spin} style={style} landed={landed} />
        <ViewerChip viewer={spin.viewer} />
      </div>
    </div>
  );
}

export const mysteryTiles: MuteWheelDesignDef = {
  Spinner: MysteryTilesSpinner,
  Timer: LuckyTimer,
  ticks: () => TILE_HOPS,
};

// ─── Card Fan ────────────────────────────────────────────────────────────────

function fanDeal(spin: MuteWheelLiveSpin) {
  let pool = spin.segments.map((_, i) => i);
  if (pool.length > 7) pool = [spin.winner, ...shuffled(seeded(spin, 7), others(spin)).slice(0, 6)];
  while (pool.length < 3) pool = pool.concat(pool);
  const order = shuffled(seeded(spin, 8), pool);
  const count = order.length;
  const winPos = Math.max(0, order.indexOf(spin.winner));
  const path: number[] = [];
  let p = 0;
  let dir = 1;
  while ((path.length < count * 3 || p !== winPos) && path.length < 200) {
    path.push(p);
    if (p + dir < 0 || p + dir >= count) dir = -dir;
    p += dir;
  }
  path.push(winPos);
  return { order, count, winPos, path };
}

function fanAt(i: number, count: number, lift = 0): string {
  const d = i - (count - 1) / 2;
  return `translate(${d * 66}px,${d * d * 6 - lift}px) rotate(${d * 9}deg)`;
}

function CardFanSpinner({ style, spin, progress, landed, glyph }: SpinnerProps) {
  const deal = useMemo(() => fanDeal(spin), [spin]);
  const demute = spin.action === "demute";
  const lit = landed ? deal.winPos : stepAt(deal.path, progress);
  const d = lit - (deal.count - 1) / 2;
  return (
    <div className={`cf${landed ? " landed" : ""}`}>
      <div className="cf-hand">
        <div className="lk-raysbox">
          <div className="lk-rays" />
        </div>
        <div className="cf-gem" style={{ transform: `translate(${d * 82}px,${d * d * 6 - 140}px) rotate(45deg)` }} />
        {deal.order.map((k, i) => {
          const chosen = landed && i === deal.winPos;
          return (
            <FlipCard
              key={`${spin.id}:${i}`}
              segment={spin.segments[k]}
              demute={demute}
              style={style}
              glyph={glyph}
              flipped={chosen}
              className="cf-card"
              hot={!landed && i === lit}
              cardStyle={{
                transform: chosen
                  ? "translate(0px,-34px) rotate(0deg) scale(1.32)"
                  : landed
                    ? fanAt(i, deal.count, -30)
                    : fanAt(i, deal.count, i === lit ? 22 : 0),
                zIndex: chosen ? 30 : i + 1,
                opacity: landed && !chosen ? 0.25 : 1,
              }}
            />
          );
        })}
      </div>
      <div className="cf-under">
        <Plate spin={spin} style={style} landed={landed} />
        <ViewerChip viewer={spin.viewer} />
      </div>
    </div>
  );
}

export const cardFan: MuteWheelDesignDef = {
  Spinner: CardFanSpinner,
  Timer: LuckyTimer,
  ticks: (spin) => fanDeal(spin).path.length - 1,
};
