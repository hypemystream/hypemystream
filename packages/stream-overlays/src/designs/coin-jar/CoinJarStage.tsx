import type React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CoinJarArt } from "./CoinJarArt";
import { COIN_JAR_CSS } from "./coin-jar-css";
import { type JarBody, JarWorld, STEP_S, hashSeed, jarIsFull, seededRandom } from "./physics";
import { type CoinJarDesign, GIFT_BODY, type GiftSizing, JAR_CANVAS, giftRadius, jarShape } from "./shapes";

/**
 * The coin jar: gifts drop in, tumble and pile up. Once it is full the glass flashes and confetti fires, and from then
 * on gifts mound over the mouth and spill down the outside of the jar, collecting around its base (the oldest spilled
 * gifts fade away so the overflow never grows without end). The stage is the 800 × 600 canvas; the page scales it.
 *
 * `drops` is an append-only log (oldest first). A drop seen on the first render is replayed instantly, with the same
 * physics, so a reloaded page shows the identical jar; one that arrives later falls in for real.
 */

export type CoinJarDrop = {
  /** Unique and stable: it seeds where the gift falls. */
  id: string;
  /** The gift's picture (https), or null for a plain coin. */
  image: string | null;
  /** One gift's coin value: sets its size. */
  value: number;
};

export type CoinJarStageProps = {
  design?: CoinJarDesign;
  drops: readonly CoinJarDrop[];
  /** Clink sounds as gifts land, 0 (off) to 1. */
  volume?: number;
  /** The streamer's gift sizes (changing them rebuilds the jar with the new sizes). */
  sizing?: GiftSizing;
  /** A thumbnail or reduced motion: gifts appear already at rest and nothing celebrates. */
  still?: boolean;
  /** Called once, when the jar first fills. */
  onFull?: () => void;
};

const { width: W, height: H } = JAR_CANVAS;
/** Steps between two replayed drops, so a replayed pile settles the way a live one would. */
const REPLAY_GAP = 18;
/** Live drops in a burst leave the top this far apart, so they don't spawn inside each other. */
const RELEASE_GAP_MS = 85;
/** Physics steps one frame may run to catch up (half a second). */
const MAX_STEPS = 60;
/** Spilled gifts kept around the base; past this the oldest fade away. */
const OVERFLOW_KEEP = 34;
const FADE_MS = 900;
/** The jar's outer edges: only gifts between them count towards full (not the overflow on the floor). */
const JAR_LEFT = 279;
const JAR_RIGHT = 521;
const FX_COLORS = ["#ffd34d", "#5bd2ff", "#ff6fae", "#8affc1", "#ffffff"];

type Fx = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
  color: string;
  size: number;
};

export function CoinJarStage(props: CoinJarStageProps): React.ReactNode {
  const { design = "classic", drops, volume = 0.5, still = false } = props;
  const scale = props.sizing?.scale ?? 1;
  const bigMax = props.sizing?.bigMax ?? 2;
  const rootRef = useRef<HTMLDivElement>(null);
  const pileRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const [full, setFull] = useState(false);
  const live = useRef({ volume, still, onFull: props.onFull });
  live.current = { volume, still, onFull: props.onFull };
  const latestDrops = useRef(drops);
  latestDrops.current = drops;

  const engine = useRef<Engine | null>(null);
  useLayoutEffect(() => {
    const pile = pileRef.current;
    const fx = fxRef.current;
    const root = rootRef.current;
    if (!pile || !fx || !root) return;
    const e = new Engine(design, { scale, bigMax }, pile, fx, root, live, setFull);
    engine.current = e;
    // A new engine (a design or size change) replays the drops it is given at once.
    e.take(latestDrops.current);
    return () => {
      e.dispose();
      engine.current = null;
    };
  }, [design, scale, bigMax]);

  useLayoutEffect(() => {
    engine.current?.take(drops);
  }, [drops]);

  useEffect(() => {
    const onResize = () => engine.current?.resize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <div
      ref={rootRef}
      className={`hmscj hmscj--${design}${full ? " is-full" : ""}${still ? " is-still" : ""}`}
      style={{ width: W, height: H }}
    >
      <style>{COIN_JAR_CSS}</style>
      <div className="hmscj-body">
        <CoinJarArt design={design} layer="back" />
        <canvas ref={pileRef} className="hmscj-canvas" />
        <CoinJarArt design={design} layer="front" />
      </div>
      <canvas ref={fxRef} className="hmscj-canvas hmscj-fx" />
    </div>
  );
}

type Live = React.MutableRefObject<{ volume: number; still: boolean; onFull?: () => void }>;

class Engine {
  private readonly shape;
  private readonly world: JarWorld;
  private readonly seen = new Set<string>();
  private readonly images = new Map<string, string | null>();
  private readonly queue: CoinJarDrop[] = [];
  /** Spilled gifts fading out (body id → when the fade started). */
  private readonly fading = new Map<number, number>();
  private fx: Fx[] = [];
  private raf = 0;
  private last = 0;
  private acc = 0;
  private nextRelease = 0;
  private ratio = 1;
  private isFull = false;
  private first = true;
  private readonly sprites = new SpriteCache(() => this.kick());
  private readonly sound = new JarSound();
  private lastSoundAt = 0;

  constructor(
    design: CoinJarDesign,
    private readonly sizing: GiftSizing,
    private readonly pile: HTMLCanvasElement,
    private readonly fxCanvas: HTMLCanvasElement,
    private readonly root: HTMLElement,
    private readonly live: Live,
    private readonly setFull: (full: boolean) => void,
  ) {
    this.shape = jarShape(design);
    this.world = new JarWorld(this.shape.walls, giftRadius(1e9, this.shape.innerWidth, this.sizing) * GIFT_BODY, {
      region: this.shape.innerRegion,
      mouthY: this.shape.mouthY,
      centreX: 400,
      mouthHalfWidth: 108,
    });
    this.resize();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.sound.dispose();
  }

  resize(): void {
    // The page scales the stage: draw at the size it really shows at, so a bigger source stays sharp.
    const rect = this.root.getBoundingClientRect();
    const scale = rect.width > 0 ? rect.width / W : 1;
    this.ratio = Math.min(4, Math.max(0.5, scale * (window.devicePixelRatio || 1)));
    for (const c of [this.pile, this.fxCanvas]) {
      c.width = Math.round(W * this.ratio);
      c.height = Math.round(H * this.ratio);
    }
    this.sprites.clear();
    this.kick();
  }

  take(drops: readonly CoinJarDrop[]): void {
    const fresh = drops.filter((d) => !this.seen.has(d.id));
    for (const d of fresh) this.seen.add(d.id);
    if (this.first || this.live.current.still) {
      // Replay: the same physics, no animation, so the jar matches what viewers saw before a reload.
      for (const d of fresh) {
        this.spawn(d);
        for (let i = 0; i < REPLAY_GAP; i++) this.world.step();
        if (this.isFull || this.full()) {
          this.isFull = true;
          this.world.freezeJar(this.shape.fullY + 30);
        }
        this.trimOverflow(true);
      }
      for (let i = 0; i < 900 && this.world.awake; i++) this.world.step();
      this.trimOverflow(true);
      for (const b of this.world.bodies) b.impact = 0;
      if (!this.isFull && this.full()) {
        this.isFull = true;
        this.setFull(true);
      }
      if (this.isFull) this.world.freezeJar(this.shape.fullY + 30);
      this.first = false;
    } else {
      this.queue.push(...fresh);
    }
    this.kick();
  }

  private full(): boolean {
    return jarIsFull(this.world, this.shape.fullY, JAR_LEFT, JAR_RIGHT);
  }

  private spawn(d: CoinJarDrop): void {
    const rand = seededRandom(hashSeed(d.id));
    const r = giftRadius(d.value, this.shape.innerWidth, this.sizing) * GIFT_BODY;
    const { left, right, y } = this.shape.drop;
    const span = Math.max(0, right - left - 2 * r);
    const body = this.world.add(d.id, left + r + rand() * span, y - r, r, (rand() - 0.5) * 80, 60 + rand() * 60);
    body.angle = (rand() - 0.5) * 0.8;
    this.images.set(d.id, d.image);
  }

  /**
   * Keeps the overflow bounded: past OVERFLOW_KEEP gifts resting outside the jar, the oldest fade away (or, during a
   * replay, simply go).
   */
  private trimOverflow(instant: boolean, now = 0): void {
    const spilled = this.world.bodies.filter((b) => !b.inJar && b.asleep && !this.fading.has(b.id));
    const extra = spilled.length - OVERFLOW_KEEP;
    if (extra <= 0) return;
    const oldest = spilled.slice(0, extra);
    if (instant) {
      const gone = new Set(oldest.map((b) => b.id));
      this.removeBodies((b) => gone.has(b.id));
    } else {
      for (const b of oldest) this.fading.set(b.id, now);
    }
  }

  private removeBodies(test: (b: JarBody) => boolean): void {
    const bodies = this.world.bodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      if (test(bodies[i])) {
        this.fading.delete(bodies[i].id);
        bodies.splice(i, 1);
      }
    }
  }

  private kick(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(() => this.frame());
  }

  private frame(): void {
    this.raf = 0;
    // Our own clock (a frame callback's timestamp can be on another time base), catching up on real time up to half a
    // second: a host that slows the page's frames must not leave the jar in slow motion or behind on gifts.
    const now = performance.now();
    const dt = Math.min(0.5, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP_S && steps < MAX_STEPS) {
      // Release queued drops on schedule, interleaved with the steps so a catch-up still spaces them out.
      const at = now - this.acc * 1000;
      if (this.queue.length > 0 && at >= this.nextRelease) {
        const next = this.queue.shift();
        if (next) this.spawn(next);
        this.nextRelease = Math.max(at, this.nextRelease) + RELEASE_GAP_MS;
      }
      this.world.step();
      this.acc -= STEP_S;
      steps++;
    }
    if (steps === MAX_STEPS) this.acc = 0;
    this.playImpacts(now);
    if (!this.isFull && this.full()) {
      this.isFull = true;
      this.setFull(true);
      this.live.current.onFull?.();
      if (!this.live.current.still) this.burst();
    }
    // A full jar's contents settle for good; only what lands on top keeps moving.
    if (this.isFull) this.world.freezeJar(this.shape.fullY + 30);
    this.trimOverflow(false, now);
    for (const [id, at] of this.fading) {
      const body = this.world.bodies.find((b) => b.id === id);
      if (body) body.alpha = Math.max(0, 1 - (now - at) / FADE_MS);
    }
    this.removeBodies((b) => this.fading.has(b.id) && b.alpha <= 0);
    this.stepFx(dt);
    this.draw();
    const busy =
      this.world.awake || this.queue.length > 0 || this.fx.length > 0 || this.fading.size > 0 || !this.sprites.ready;
    if (busy) this.raf = requestAnimationFrame(() => this.frame());
  }

  private playImpacts(now: number): void {
    const volume = this.live.current.volume;
    for (const b of this.world.bodies) {
      if (b.impact === 0) continue;
      // At most one clink every 60 ms, scaled by how hard the hit was.
      if (volume > 0 && now - this.lastSoundAt > 60) {
        this.sound.clink(volume * Math.min(1, b.impact / 14), b.r);
        this.lastSoundAt = now;
      }
      b.impact = 0;
    }
  }

  private burst(): void {
    const rand = seededRandom(this.world.bodies.length + 7);
    for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + (rand() - 0.5) * 1.9;
      const speed = 520 + rand() * 640;
      this.fx.push({
        x: 400 + (rand() - 0.5) * 80,
        y: this.shape.mouthY + 10,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        rot: rand() * Math.PI,
        vr: (rand() - 0.5) * 14,
        life: 1.6 + rand() * 0.9,
        color: FX_COLORS[i % FX_COLORS.length],
        size: 6 + rand() * 7,
      });
    }
  }

  private stepFx(dt: number): void {
    if (this.fx.length === 0) return;
    for (const p of this.fx) {
      p.vy += 1500 * dt;
      p.vx *= 1 - 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
    }
    this.fx = this.fx.filter((p) => p.life > 0 && p.y < H + 40);
  }

  private draw(): void {
    const ctx = this.pile.getContext("2d");
    const front = this.fxCanvas.getContext("2d");
    if (!ctx || !front) return;
    const k = this.ratio;
    for (const [c, canvas] of [
      [ctx, this.pile],
      [front, this.fxCanvas],
    ] as const) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(k, 0, 0, k, 0, 0);
    }
    // Gifts inside go behind the glass; anything out of the jar (on the way in, or spilled) in front of it.
    for (const b of this.world.bodies) {
      const c = b.inJar ? ctx : front;
      const sprite = this.sprites.get(this.images.get(b.key) ?? null, b.r, k);
      c.globalAlpha = b.alpha;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.angle);
      const size = sprite.size / k;
      c.drawImage(sprite.canvas, -size / 2, -size / 2, size, size);
      c.restore();
    }
    ctx.globalAlpha = 1;
    for (const p of this.fx) {
      front.globalAlpha = Math.min(1, p.life * 1.6);
      front.save();
      front.translate(p.x, p.y);
      front.rotate(p.rot);
      front.fillStyle = p.color;
      front.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      front.restore();
    }
    front.globalAlpha = 1;
  }
}

/** Each gift picture pre-drawn once per size with its soft shadow, so a frame is just cheap copies. */
class SpriteCache {
  private readonly pictures = new Map<string, HTMLImageElement | "failed">();
  private readonly cache = new Map<string, { canvas: HTMLCanvasElement; size: number }>();
  private pending = 0;

  constructor(private readonly onLoad: () => void) {}

  get ready(): boolean {
    return this.pending === 0;
  }

  clear(): void {
    this.cache.clear();
  }

  get(url: string | null, r: number, ratio: number): { canvas: HTMLCanvasElement; size: number } {
    const picture = url ? this.picture(url) : null;
    const loaded = picture && picture !== "failed" && picture.complete && picture.naturalWidth > 0 ? picture : null;
    const key = `${loaded ? url : "coin"}|${Math.round(r * ratio * 2)}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const pad = Math.ceil(10 * ratio);
    // Drawn at the gift's full size (its physics circle is GIFT_BODY of it), so pictures nestle with no gaps.
    const drawn = ((r * 2) / GIFT_BODY) * 1.16 * ratio;
    const size = Math.ceil(drawn + pad * 2);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const c = canvas.getContext("2d");
    if (c) {
      c.shadowColor = "rgba(20, 10, 30, 0.38)";
      c.shadowBlur = 7 * ratio;
      c.shadowOffsetY = 3 * ratio;
      if (loaded) c.drawImage(loaded, (size - drawn) / 2, (size - drawn) / 2, drawn, drawn);
      else drawCoin(c, size / 2, size / 2, r * ratio);
    }
    const sprite = { canvas, size };
    this.cache.set(key, sprite);
    return sprite;
  }

  private picture(url: string): HTMLImageElement | "failed" {
    const known = this.pictures.get(url);
    if (known) return known;
    const img = new Image();
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    this.pending++;
    img.onload = () => {
      this.pending--;
      this.cache.clear();
      this.onLoad();
    };
    img.onerror = () => {
      this.pending--;
      this.pictures.set(url, "failed");
      this.onLoad();
    };
    img.src = url;
    this.pictures.set(url, img);
    return img;
  }
}

function drawCoin(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, "#fff3b0");
  g.addColorStop(0.55, "#f5b81c");
  g.addColorStop(1, "#c98a0e");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.shadowColor = "transparent";
  c.lineWidth = r * 0.14;
  c.strokeStyle = "#a8720a";
  c.beginPath();
  c.arc(x, y, r * 0.66, 0, Math.PI * 2);
  c.stroke();
}

/** Glass clinks as gifts land, synthesised (no sound files): bigger gifts sound lower. */
class JarSound {
  private ctx: AudioContext | null = null;

  private audio(): AudioContext | null {
    if (typeof window === "undefined" || typeof AudioContext === "undefined") return null;
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  clink(loudness: number, r: number): void {
    const ctx = this.audio();
    if (!ctx || loudness <= 0.02) return;
    const base = 3100 * (22 / Math.max(10, r)) ** 0.35;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0.18 * loudness;
    out.connect(ctx.destination);
    for (const [mult, amp, decay] of [
      [1, 1, 0.16],
      [2.76, 0.45, 0.07],
      [5.4, 0.2, 0.04],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = base * mult * (0.97 + Math.random() * 0.06);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + decay + 0.02);
    }
  }

  dispose(): void {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
