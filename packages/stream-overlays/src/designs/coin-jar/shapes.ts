import { COIN_JAR_DESIGNS, type CoinJarDesign } from "../../constants";
import type { Wall } from "./physics";

export { COIN_JAR_DESIGNS, type CoinJarDesign };

/**
 * The jar, on the 800 × 600 canvas (TikTok LIVE Studio's default Link size; see the overlay-canvas skill). Its inner and
 * outer outlines are written once as path commands: the artwork draws them and the physics samples the same curves into
 * walls, so gifts rest exactly against the glass you see, inside and (once it overflows) outside.
 */

export const JAR_CANVAS = { width: 800, height: 600 } as const;

type Pt = [number, number];
type Cmd = { M: Pt } | { L: Pt } | { C: [Pt, Pt, Pt] };
type Edge = { ax: number; ay: number; bx: number; by: number };

export type JarShape = {
  /** The inner outline as an SVG path (open at the mouth). */
  inner: string;
  /** Every wall: the glass inside and out, the rim's top and the floor the jar stands on. */
  walls: Wall[];
  /** The inside of the jar, closed across the mouth at `mouthY`: a gift crosses in or out only over that line. */
  innerRegion: Pt[];
  /** The mouth's top: where gifts may pass between inside and outside. */
  mouthY: number;
  /** Where gifts enter: a horizontal span above the mouth, and the height they start from. */
  drop: { left: number; right: number; y: number };
  /** The inner width a gift's size is measured against (a gift is at most 15% of it). */
  innerWidth: number;
  /** The pile resting up at this height (its top edge) means the jar is full. */
  fullY: number;
  /** The floor the jar stands on, where overflowing gifts collect. */
  floorY: number;
};

function mirror(left: Cmd[], cx: number): Cmd[] {
  const flip = ([x, y]: Pt): Pt => [2 * cx - x, y];
  // Walk the left half backwards, flipped, so the outline runs left wall → bottom → right wall.
  const segs: Pt[][] = [];
  let at: Pt = [0, 0];
  for (const cmd of left) {
    if ("M" in cmd) at = cmd.M;
    else if ("L" in cmd) {
      segs.push([at, cmd.L]);
      at = cmd.L;
    } else {
      segs.push([at, ...cmd.C]);
      at = cmd.C[2];
    }
  }
  const right: Cmd[] = [];
  for (const seg of [...segs].reverse()) {
    if (seg.length === 2) right.push({ L: flip(seg[0]) });
    else right.push({ C: [flip(seg[2]), flip(seg[1]), flip(seg[0])] });
  }
  return [...left, ...right];
}

function toPath(cmds: Cmd[]): string {
  return cmds
    .map((c) => {
      if ("M" in c) return `M${c.M[0]} ${c.M[1]}`;
      if ("L" in c) return `L${c.L[0]} ${c.L[1]}`;
      return `C${c.C.map((p) => `${p[0]} ${p[1]}`).join(" ")}`;
    })
    .join(" ");
}

function toPoints(cmds: Cmd[], perCurve = 14): Pt[] {
  const pts: Pt[] = [];
  let at: Pt = [0, 0];
  for (const c of cmds) {
    if ("M" in c) {
      at = c.M;
      pts.push(at);
    } else if ("L" in c) {
      at = c.L;
      pts.push(at);
    } else {
      const [p1, p2, p3] = c.C;
      const p0 = at;
      for (let i = 1; i <= perCurve; i++) {
        const t = i / perCurve;
        const u = 1 - t;
        pts.push([
          u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
      at = p3;
    }
  }
  return pts;
}

function segments(pts: Pt[]): Edge[] {
  const edges: Edge[] = [];
  for (let i = 1; i < pts.length; i++) {
    edges.push({ ax: pts[i - 1][0], ay: pts[i - 1][1], bx: pts[i][0], by: pts[i][1] });
  }
  return edges;
}

/** Each edge's unit normal, turned towards `toward` (inner glass: into the jar) or away from it (outer glass). */
function facing(edges: Edge[], toward: Pt, away = false): Wall[] {
  return edges.map((e) => {
    const len = Math.hypot(e.bx - e.ax, e.by - e.ay) || 1;
    let nx = (e.by - e.ay) / len;
    let ny = -(e.bx - e.ax) / len;
    const mx = (e.ax + e.bx) / 2;
    const my = (e.ay + e.by) / 2;
    const toCentre = (toward[0] - mx) * nx + (toward[1] - my) * ny;
    if (toCentre < 0 !== away) {
      nx = -nx;
      ny = -ny;
    }
    return { ...e, nx, ny };
  });
}

const MOUTH_Y = 80;
const FLOOR_Y = 568;

/** The glass's inside, from the rim down and round (the artwork draws it from y 92, under the lip). */
const INNER = mirror(
  [
    { M: [292, MOUTH_Y] },
    { L: [292, 132] },
    {
      C: [
        [292, 170],
        [240, 176],
        [240, 222],
      ],
    },
    { L: [240, 508] },
    {
      C: [
        [240, 538],
        [256, 554],
        [286, 554],
      ],
    },
    { L: [400, 554] },
  ],
  400,
);

/** The glass's outside: the lip, the shoulder and the base the jar stands on. */
const OUTER = mirror(
  [
    { M: [279, MOUTH_Y - 4] },
    { L: [279, 101] },
    { L: [282, 104] },
    { L: [282, 132] },
    {
      C: [
        [282, 176],
        [228, 182],
        [228, 224],
      ],
    },
    { L: [228, 512] },
    {
      C: [
        [228, 548],
        [248, FLOOR_Y],
        [286, FLOOR_Y],
      ],
    },
    { L: [400, FLOOR_Y] },
  ],
  400,
);

const INNER_POINTS = toPoints(INNER);
const OUTER_POINTS = toPoints(OUTER);
const CENTRE: Pt = [400, 360];

const CLASSIC: JarShape = {
  inner: toPath(INNER).replace(`M292 ${MOUTH_Y}`, "M292 92"),
  walls: [
    ...facing(segments(INNER_POINTS), CENTRE),
    ...facing(segments(OUTER_POINTS), CENTRE, true),
    // The rim's top slopes in towards the mouth, like a rounded glass lip: nothing balances on it, a gift that clips
    // the edge slides into the jar, and only a heap pressing out from an overfull jar tips over the outside.
    ...facing(
      segments([
        [279, MOUTH_Y - 4],
        [292, MOUTH_Y + 6],
      ]),
      [285, 0],
    ),
    ...facing(
      segments([
        [521, MOUTH_Y - 4],
        [508, MOUTH_Y + 6],
      ]),
      [515, 0],
    ),
    // The floor the jar stands on, where overflow collects.
    ...facing(
      segments([
        [-3000, FLOOR_Y],
        [3800, FLOOR_Y],
      ]),
      [400, 0],
    ),
  ],
  innerRegion: INNER_POINTS,
  mouthY: MOUTH_Y,
  // Well inside the opening (292–508), so a gift knocked sideways on the way down still lands in the jar.
  drop: { left: 325, right: 475, y: -10 },
  innerWidth: 320,
  fullY: 120,
  floorY: FLOOR_Y,
};

export function jarShape(_design: CoinJarDesign = "classic"): JarShape {
  return CLASSIC;
}

/** The coin value a gift's size tops out at: around a Lion (29,999 coins). */
const BIGGEST_VALUE = 30000;

/** From this many coins a gift is drawn bigger, growing with value to the biggest size at a Lion. */
const BIG_FROM = 199;

/** The streamer's size settings (the coin jar's style): every gift's size, and how big the biggest gifts get. */
export type GiftSizing = {
  /** Every gift, × this (1 = normal). */
  scale?: number;
  /** The biggest gifts, × this at a Lion (2 = twice; 1 = no bigger than the rest). */
  bigMax?: number;
};

/**
 * A gift's size on screen (its radius). The base size grows with coin value on a log scale, from 9% to 15% of the
 * jar's inner width across, so a 1-coin Rose and a 30,000-coin Lion both read. Gifts of 199 coins and more are bigger
 * again: by default 20% at 199, growing to twice the base size at a Lion (30% of the width). `sizing` scales every gift
 * and sets how big the biggest get.
 */
export function giftRadius(value: number, innerWidth: number, sizing: GiftSizing = {}): number {
  const scale = sizing.scale ?? 1;
  const bigMax = sizing.bigMax ?? 2;
  const v = Math.max(1, value);
  const min = innerWidth * 0.09;
  const max = innerWidth * 0.15;
  const t = Math.min(1, Math.log10(v) / Math.log10(BIGGEST_VALUE));
  const base = ((min + (max - min) * Math.sqrt(t)) / 2) * scale;
  if (v < BIG_FROM) return base;
  const big = Math.min(1, (Math.log10(v) - Math.log10(BIG_FROM)) / (Math.log10(BIGGEST_VALUE) - Math.log10(BIG_FROM)));
  // A fifth of the boost at 199 coins (20% at the default 2×), all of it at a Lion.
  const from = 1 + (bigMax - 1) * 0.2;
  return base * (from + (bigMax - from) * big);
}

/**
 * How much of a gift's on-screen size it takes up in the physics. Gift pictures carry transparent padding round the
 * artwork, so colliding at full size leaves visible gaps; a smaller circle lets the pictures nestle together.
 */
export const GIFT_BODY = 0.84;
