/**
 * The coin jar's physics: circles falling under gravity and settling against each other and the container's walls.
 * Position-based (Verlet) with a fixed time step, so a given list of drops always lands the same way: a reloaded page
 * replays the log and rebuilds the identical pile. No dependencies; sized for a few hundred bodies at most.
 */

/** A wall segment; `nx, ny` is the unit normal pointing into the container (the side gifts are pushed back to). */
export type Wall = { ax: number; ay: number; bx: number; by: number; nx: number; ny: number };

export type JarBody = {
  id: number;
  x: number;
  y: number;
  /** Position one step ago (Verlet: velocity is x − px). */
  px: number;
  py: number;
  r: number;
  /** Inverse mass (bigger gifts are heavier). */
  inv: number;
  /** How fast it was really moving at the start of this step (px per step): what decides if it wakes a neighbour. */
  speed: number;
  /** Rotation in radians, rolled from movement. */
  angle: number;
  /** Inside the jar (true) or out (above the mouth, or spilled down the outside). */
  inJar: boolean;
  /** The last position on its own side of the glass, where a gift squeezed through is put back. */
  lx: number;
  ly: number;
  /** Steps spent within SLEEP_RADIUS of (rx, ry); asleep past SLEEP_STEPS. */
  still: number;
  rx: number;
  ry: number;
  /** The same over a longer window and a wider spot (WEDGED_*), for a gift wedged into a tight pile. */
  wedged: number;
  wx: number;
  wy: number;
  asleep: boolean;
  /** Settled for good: part of a full jar's contents, which never stir again (only the overflow on top moves). */
  frozen: boolean;
  /** Set when the body first hits something hard enough to make a sound; read and cleared by the stage. */
  impact: number;
  /** 1 = solid; the stage fades out the oldest overflow. */
  alpha: number;
  /** Which drop this body came from (the stage's own data). */
  key: string;
};

export const STEP_S = 1 / 120;
const ITERATIONS = 10;
const GRAVITY = 2600; // px/s²
const DAMPING = 0.996;
const RESTITUTION = 0.22;
const FRICTION = 0.32;
// Asleep once it has stayed within this many px of one spot for SLEEP_STEPS: a resting stack shimmers by a fraction
// of a pixel, so a speed threshold alone would never let it rest.
const SLEEP_RADIUS = 0.9;
const SLEEP_STEPS = 40;
/** The sideways lean (px per step²) on a gift heaped above the mouth. */
const SPILL = 0.035;
/** The glass lip's width either side of the opening (px). */
const RIM_WIDTH = 16;
/** A gift heaped over the opening that still hasn't slid off after this long rests anyway. */
const HEAPED_STEPS = 600;
/** Within this many px of one spot for WEDGED_STEPS also counts as at rest (a gift wedged tight in a pile). */
const WEDGED_RADIUS = 3;
const WEDGED_STEPS = 150;
/** Slower than this (px per step) also counts as still: a gift that only wobbles on the spot. */
const SLOW = 0.05;
/** How fast (px per step) a gift must be moving to wake a resting one it runs into. */
const WAKE_SPEED = 0.6;
/** Overlap left uncorrected, which keeps a resting pile from trembling. */
const SLOP = 0.25;
/** Anything that falls this far below the canvas has escaped and is removed. */
const LOST_Y = 900;

export class JarWorld {
  readonly bodies: JarBody[] = [];
  private nextId = 1;
  private readonly cell: number;

  constructor(
    readonly walls: Wall[],
    maxRadius: number,
    /**
     * The jar's inside, closed across the mouth: a gift may only pass between inside and outside over the mouth
     * (`mouthY`), never through the glass, however hard the pile squeezes it.
     */
    private readonly zone?: {
      region: ReadonlyArray<readonly [number, number]>;
      mouthY: number;
      /** The jar's centre line: gifts heaped above the mouth lean away from it and spill over the sides. */
      centreX: number;
      /** Half the opening's width: a gift over it (and above the mouth) is heaped. */
      mouthHalfWidth: number;
    },
  ) {
    this.cell = Math.max(8, maxRadius * 2);
  }

  add(key: string, x: number, startY: number, r: number, vx = 0, vy = 0): JarBody {
    const step = STEP_S;
    // Start clear of every gift already there (a burst, or a jar mounded up to the top): one that starts inside
    // another gets shoved out sideways like a shot.
    let y = startY;
    for (let tries = 0; tries < 40 && this.bodies.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r); tries++) {
      y -= r;
    }
    const body: JarBody = {
      id: this.nextId++,
      key,
      x,
      y,
      px: x - vx * step,
      py: y - vy * step,
      r,
      inv: 1 / (r * r),
      speed: 0,
      angle: 0,
      inJar: this.zone ? inside(this.zone.region, x, y) : true,
      lx: x,
      ly: y,
      still: 0,
      rx: x,
      ry: y,
      wedged: 0,
      wx: x,
      wy: y,
      asleep: false,
      frozen: false,
      impact: 0,
      alpha: 1,
    };
    this.bodies.push(body);
    return body;
  }

  clear(): void {
    this.bodies.length = 0;
  }

  /**
   * Freezes what is in the jar below `belowY` once it is full: a full jar's contents stay put however much lands on
   * them, so only new gifts and the overflow move (and a tall, heavy pile can't tremble for ever).
   */
  freezeJar(belowY: number): void {
    for (const b of this.bodies) {
      if (!b.inJar || b.y < belowY) continue;
      b.frozen = true;
      b.asleep = true;
      b.px = b.x;
      b.py = b.y;
    }
  }

  /** True while anything still moves. */
  get awake(): boolean {
    return this.bodies.some((b) => !b.asleep);
  }

  step(): void {
    const g = GRAVITY * STEP_S * STEP_S;
    for (const b of this.bodies) {
      if (b.asleep) continue;
      let vx = (b.x - b.px) * DAMPING;
      let vy = (b.y - b.py) * DAMPING;
      // Never move more than half a radius in one step, so nothing tunnels through a wall or a neighbour.
      const cap = b.r * 0.5;
      const speed = Math.hypot(vx, vy);
      if (speed > cap) {
        vx = (vx / speed) * cap;
        vy = (vy / speed) * cap;
      }
      // Heaped above the mouth, a gift leans gently away from the middle, so an overfull jar spreads into a mound
      // that spills down both sides instead of stacking into a tower.
      if (this.zone && this.heaped(b)) vx += (b.x >= this.zone.centreX ? 1 : -1) * SPILL;
      b.px = b.x;
      b.py = b.y;
      b.x += vx;
      b.y += vy + g;
      b.speed = Math.hypot(vx, vy);
    }
    for (let i = 0; i < ITERATIONS; i++) {
      this.collideBodies(i === 0);
      this.collideWalls(i === 0);
    }
    // The hard rule behind the walls: a gift changes sides only over the mouth. One squeezed through the glass by a
    // crammed pile goes straight back to where it was.
    if (this.zone) {
      const { region, mouthY } = this.zone;
      for (const b of this.bodies) {
        const now = inside(region, b.x, b.y);
        if (now !== b.inJar) {
          if ((b.ly + b.y) / 2 > mouthY + 6) {
            b.x = b.lx;
            b.px = b.lx;
            b.y = b.ly;
            b.py = b.ly;
            continue;
          }
          b.inJar = now;
        }
        b.lx = b.x;
        b.ly = b.y;
      }
    }
    for (const b of this.bodies) {
      if (b.asleep) continue;
      // Roll: a circle turns by the distance it travels sideways over its radius.
      b.angle += (b.x - b.px) / b.r;
      const ax = b.x - b.rx;
      const ay = b.y - b.ry;
      const vx = b.x - b.px;
      const vy = b.y - b.py;
      // Nothing rests on the heap over the opening: it keeps sliding until it has spilled (or, wedged there for a good
      // few seconds, gives up).
      if (this.heaped(b)) {
        b.still = 0;
        b.wedged += 1;
        if (b.wedged > HEAPED_STEPS) {
          b.asleep = true;
          b.px = b.x;
          b.py = b.y;
        }
        continue;
      }
      if (ax * ax + ay * ay < SLEEP_RADIUS * SLEEP_RADIUS || vx * vx + vy * vy < SLOW * SLOW) {
        b.still += 1;
        if (b.still > SLEEP_STEPS) {
          b.asleep = true;
          b.px = b.x;
          b.py = b.y;
        }
      } else {
        b.still = 0;
        b.rx = b.x;
        b.ry = b.y;
      }
      // A gift wedged tight in a crammed pile trembles a little for ever; once it has stayed within a few px of one
      // spot for a while, it rests too.
      const wx = b.x - b.wx;
      const wy = b.y - b.wy;
      if (wx * wx + wy * wy < WEDGED_RADIUS * WEDGED_RADIUS) {
        b.wedged += 1;
        if (b.wedged > WEDGED_STEPS) {
          b.asleep = true;
          b.px = b.x;
          b.py = b.y;
        }
      } else {
        b.wedged = 0;
        b.wx = b.x;
        b.wy = b.y;
      }
    }
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      if (this.bodies[i].y > LOST_Y) this.bodies.splice(i, 1);
    }
  }

  /**
   * Out of the jar and heaped over its opening or on the rim's top (the glass lip either side of the opening, about
   * RIM_WIDTH px). Nothing rests there: it leans outward and keeps moving until it has tipped off.
   */
  private heaped(b: JarBody): boolean {
    const zone = this.zone;
    if (!zone || b.inJar || b.y >= zone.mouthY) return false;
    return Math.abs(b.x - zone.centreX) < zone.mouthHalfWidth + RIM_WIDTH;
  }

  private collideBodies(first: boolean): void {
    const cell = this.cell;
    const grid = new Map<number, JarBody[]>();
    const keyOf = (cx: number, cy: number) => cx * 73856093 + cy * 19349663;
    for (const b of this.bodies) {
      const k = keyOf(Math.floor(b.x / cell), Math.floor(b.y / cell));
      const list = grid.get(k);
      if (list) list.push(b);
      else grid.set(k, [b]);
    }
    for (const a of this.bodies) {
      const cx = Math.floor(a.x / cell);
      const cy = Math.floor(a.y / cell);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const list = grid.get(keyOf(cx + ox, cy + oy));
          if (!list) continue;
          for (const b of list) {
            if (b.id <= a.id) continue;
            this.resolvePair(a, b, first);
          }
        }
      }
    }
  }

  private resolvePair(a: JarBody, b: JarBody, first: boolean): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const min = a.r + b.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) return;
    const d = Math.sqrt(d2);
    // Resolve a deep overlap a little per pass: one big shove could throw a gift past a wall in a single go.
    const pen = Math.min(min - d - SLOP, 0.35 * Math.min(a.r, b.r));
    if (pen <= 0) return;
    // A sleeping body is a rock until something pushes it noticeably.
    if (a.asleep && b.asleep) return;
    // A resting gift only wakes when something actually hits it, not from a neighbour settling a fraction of a pixel
    // into it (that ping-pong would keep a tight pile awake for ever).
    if (a.asleep && pen > 0.6 && speedOf(b) > WAKE_SPEED) wake(a);
    if (b.asleep && pen > 0.6 && speedOf(a) > WAKE_SPEED) wake(b);
    const ia = a.asleep ? 0 : a.inv;
    const ib = b.asleep ? 0 : b.inv;
    const total = ia + ib;
    if (total === 0) return;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * pen * (ia / total);
    a.y -= ny * pen * (ia / total);
    b.x += nx * pen * (ib / total);
    b.y += ny * pen * (ib / total);
    if (!first) return;
    // Friction: cancel part of the sliding between the two.
    const rvx = b.x - b.px - (a.x - a.px);
    const rvy = b.y - b.py - (a.y - a.py);
    const vn = rvx * nx + rvy * ny;
    const tx = rvx - vn * nx;
    const ty = rvy - vn * ny;
    a.px -= tx * FRICTION * (ia / total);
    a.py -= ty * FRICTION * (ia / total);
    b.px += tx * FRICTION * (ib / total);
    b.py += ty * FRICTION * (ib / total);
    const hit = -vn;
    if (hit > 2.2) {
      a.impact = Math.max(a.impact, hit);
      b.impact = Math.max(b.impact, hit);
    }
  }

  private collideWalls(first: boolean): void {
    for (const b of this.bodies) {
      if (b.asleep) continue;
      for (const w of this.walls) {
        const ex = w.bx - w.ax;
        const ey = w.by - w.ay;
        const len2 = ex * ex + ey * ey;
        let t = len2 === 0 ? 0 : ((b.x - w.ax) * ex + (b.y - w.ay) * ey) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = w.ax + ex * t;
        const qy = w.ay + ey * t;
        // Distance along the wall's inward normal: walls are one-sided, so a gift that pokes through an edge is put
        // back inside, never out.
        const side = (b.x - qx) * w.nx + (b.y - qy) * w.ny;
        const along = Math.hypot(b.x - qx - side * w.nx, b.y - qy - side * w.ny);
        // Only a gift actually at the wall: within a radius of it on either side (one step moves at most half that).
        if (side >= b.r || side < -b.r || along > b.r) continue;
        // Its movement before the wall stops it: friction and the bounce work from this (afterwards the push has
        // already cancelled the part going into the wall, and a resting gift would slide as if on ice).
        const vx0 = b.x - b.px;
        const vy0 = b.y - b.py;
        if (t > 0 && t < 1) {
          b.x += w.nx * (b.r - side);
          b.y += w.ny * (b.r - side);
        } else {
          // Past the end of the wall (a corner or the mouth's lip): push away from the end point instead.
          const dx = b.x - qx;
          const dy = b.y - qy;
          const d = Math.hypot(dx, dy);
          if (d >= b.r || d === 0) continue;
          b.x = qx + (dx / d) * b.r;
          b.y = qy + (dy / d) * b.r;
        }
        const nx = w.nx;
        const ny = w.ny;
        if (!first) continue;
        // Bounce a little off the wall and lose some sliding speed against it.
        const vn = vx0 * nx + vy0 * ny;
        if (vn < 0) {
          const tvx = (vx0 - vn * nx) * (1 - FRICTION);
          const tvy = (vy0 - vn * ny) * (1 - FRICTION);
          const nvx = -vn * RESTITUTION * nx;
          const nvy = -vn * RESTITUTION * ny;
          b.px = b.x - (tvx + nvx);
          b.py = b.y - (tvy + nvy);
          if (-vn > 2.2) b.impact = Math.max(b.impact, -vn);
        }
      }
    }
  }
}

/** Point in polygon (even-odd). */
function inside(poly: ReadonlyArray<readonly [number, number]>, x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Its real speed (not this step's corrections, which shuffle a resting pile by fractions of a pixel). */
function speedOf(b: JarBody): number {
  return b.asleep ? 0 : b.speed;
}

function wake(b: JarBody): void {
  if (b.frozen) return;
  b.asleep = false;
  b.speed = 0;
  b.still = 0;
  b.rx = b.x;
  b.ry = b.y;
  b.wedged = 0;
  b.wx = b.x;
  b.wy = b.y;
}

/**
 * Full: the pile in the jar has reached `fullY`. Two gifts resting (or nearly) above the line, or three well above it
 * and no longer falling, so a fast burst counts as full before the pile settles. Only gifts over the jar (between
 * `left` and `right`) count, not overflow on the floor.
 */
export function jarIsFull(world: JarWorld, fullY: number, left = 0, right = Number.POSITIVE_INFINITY): boolean {
  let resting = 0;
  let above = 0;
  for (const b of world.bodies) {
    if (b.x < left || b.x > right) continue;
    const top = b.y - b.r;
    if (top < fullY && (b.asleep || Math.hypot(b.x - b.px, b.y - b.py) < 0.5)) resting++;
    if (b.y < fullY - 40 && Math.abs(b.y - b.py) < 2) above++;
  }
  return resting >= 2 || above >= 3;
}

/** A small seeded random generator (mulberry32), so drops land the same way on every replay. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable number from a string (the drop's id), for its seed. */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
