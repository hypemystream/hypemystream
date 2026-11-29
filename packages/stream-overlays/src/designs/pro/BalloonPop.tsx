import type React from "react";
import { bigGiftScale } from "../../constants";
import type { BalloonPopLiveState } from "../../types";
import { type CanvasScene, CanvasStage } from "./CanvasStage";
import {
  type Confetti,
  R,
  STAGE_H,
  STAGE_W,
  clamp,
  confetti,
  drawConfetti,
  drawGift,
  drawHeart,
  stepConfetti,
} from "./kit";

export type BalloonPopStageProps = {
  state: BalloonPopLiveState;
  /** The gifts flying in × this. */
  scale?: number;
  /** The pop's sound, 0 (off) to 1. */
  volume?: number;
  still?: boolean;
};

const CX = STAGE_W / 2;
const CY = 262;
const COLORS = [
  ["#ff4f8b", "#ffb3cf", "#9e1146"],
  ["#4f8bff", "#b8d0ff", "#173a9e"],
  ["#ffc23f", "#fff0b8", "#a8700a"],
  ["#a35bff", "#dcc2ff", "#4e1a9e"],
  ["#22c98b", "#aaf2d6", "#0a6e47"],
] as const;
/** Gift pictures floating inside, at most. */
const INSIDE_MAX = 16;

type Inside = { image: string | null; x: number; y: number; ph: number; rot: number };
type Fly = { image: string | null; heart: boolean; t: number; sx: number; s: number; level: number; pop: boolean };

class BalloonScene implements CanvasScene<BalloonPopStageProps> {
  private props: BalloonPopStageProps;
  private seen = 0;
  private color = 0;
  private level = 0;
  private r = 0;
  private rv = 0;
  /** Seconds into the shake before a pop (-1: not popping). */
  private popT = -1;
  private popLevel = 0;
  private ring: { t: number; r: number } | null = null;
  private readonly fly: Fly[] = [];
  private readonly inside: Inside[] = [];
  private readonly shards: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    w: number;
    c: string;
    t: number;
  }> = [];
  private readonly burst: Array<{
    image: string | null;
    s: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
  }> = [];
  private readonly conf: Confetti[] = [];
  private audio: AudioContext | null = null;

  constructor(props: BalloonPopStageProps) {
    this.props = props;
  }

  update(props: BalloonPopStageProps, first: boolean): void {
    this.props = props;
    const { state } = props;
    if (first || props.still) {
      // Where it is now: its level, and the gifts since the last pop floating inside.
      this.seen = state.seq;
      this.color = state.pops;
      this.level = state.level / 1000;
      this.r = this.radiusFor(this.level);
      this.inside.length = 0;
      const lastPop = state.drops.reduce((at, d, i) => (d[3] === 1 ? i : at), -1);
      for (const [, index] of state.drops.slice(lastPop + 1)) this.addInside(state.gifts[index]?.image ?? null, index);
      return;
    }
    let delay = 0;
    for (const [seq, index, after, popped] of state.drops) {
      if (seq <= this.seen) continue;
      const gift = state.gifts[index];
      const scale = (props.scale ?? 1) * bigGiftScale(gift?.value ?? 1, 1.6);
      this.fly.push({
        image: gift?.image ?? null,
        heart: index < 0,
        t: -delay,
        sx: R(110, STAGE_W - 110),
        s: 46 * scale,
        level: after / 1000,
        pop: popped === 1,
      });
      delay += 0.07;
    }
    this.seen = Math.max(this.seen, state.seq);
  }

  private radiusFor(level: number): number {
    return 46 + 168 * Math.sqrt(clamp(level, 0, 1));
  }

  private addInside(image: string | null, index: number): void {
    if (index < 0) return;
    this.inside.push({ image, x: R(-0.42, 0.42), y: R(-0.45, 0.35), ph: R(0, 6.28), rot: R(-0.5, 0.5) });
    if (this.inside.length > INSIDE_MAX) this.inside.shift();
  }

  private pop(): void {
    const [c, , d] = COLORS[this.color % COLORS.length] ?? COLORS[0];
    const r = this.r;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + R(-0.1, 0.1);
      const sp = R(320, 720);
      this.shards.push({
        x: CX + Math.cos(a) * r * 0.9,
        y: CY + Math.sin(a) * r,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        rot: R(0, 6),
        vr: R(-12, 12),
        w: R(14, 30),
        c: Math.random() < 0.5 ? c : d,
        t: 0,
      });
    }
    for (const g of this.inside) {
      const a = R(0, Math.PI * 2);
      const sp = R(250, 600);
      this.burst.push({
        image: g.image,
        s: 52,
        x: CX + g.x * r,
        y: CY + g.y * r,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 250,
        rot: 0,
        vr: R(-6, 6),
      });
    }
    confetti(this.conf, CX, CY, 160, { speed: [200, 800] });
    this.ring = { t: 0, r };
    this.inside.length = 0;
    this.level = this.popLevel;
    this.r = 0;
    this.rv = 0;
    this.color++;
    this.popT = -1;
    this.boom();
  }

  /** A synthesised pop (no sound file): a short burst of noise over a low thump. */
  private boom(): void {
    const volume = this.props.volume ?? 0;
    if (volume <= 0 || typeof AudioContext === "undefined") return;
    try {
      if (!this.audio) this.audio = new AudioContext();
      const ctx = this.audio;
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.value = 0.5 * volume;
      out.connect(ctx.destination);
      const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 900;
      src.connect(hp).connect(out);
      src.start(now);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.18);
      g.gain.setValueAtTime(0.8, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch {
      // No audio in this browser source: the pop still shows.
    }
  }

  step(dt: number): void {
    for (const f of this.fly) f.t += dt * 1.5;
    while (this.fly.length > 0 && (this.fly[0] as Fly).t >= 1) {
      const f = this.fly.shift() as Fly;
      if (f.pop) {
        // It burst: shake first, then pop, then the next balloon starts at the carried-over air.
        this.popLevel = f.level;
        this.level = 1;
        if (this.popT < 0) this.popT = 0;
      } else if (this.popT < 0) {
        this.level = f.level;
      } else {
        this.popLevel = f.level;
      }
      this.rv += 120;
      this.addInside(f.image, f.heart ? -1 : 0);
    }
    if (this.popT >= 0) {
      this.popT += dt;
      if (this.popT > 0.5) this.pop();
    }
    const target = this.radiusFor(this.level) + (this.popT >= 0 ? 14 * this.popT : 0);
    this.rv += ((target - this.r) * 120 - this.rv * 11) * dt;
    this.r = Math.max(0, this.r + this.rv * dt);
    for (const s of this.shards) {
      s.t += dt;
      s.vy += 900 * dt;
      s.vx *= 1 - 2 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
    }
    for (let i = this.shards.length - 1; i >= 0; i--) if ((this.shards[i]?.t ?? 9) > 1.4) this.shards.splice(i, 1);
    for (const b of this.burst) {
      b.vy += 1100 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
    }
    for (let i = this.burst.length - 1; i >= 0; i--) {
      const b = this.burst[i];
      if (b && b.y - b.s > STAGE_H) this.burst.splice(i, 1);
    }
    if (this.ring) {
      this.ring.t += dt;
      if (this.ring.t > 0.4) this.ring = null;
    }
    stepConfetti(this.conf, dt);
  }

  draw(c: CanvasRenderingContext2D, time: number): void {
    const [col, light, dark] = COLORS[this.color % COLORS.length] ?? COLORS[0];
    const still = this.props.still;
    const t = still ? 0 : time;
    const shake = this.popT >= 0 ? this.popT * 9 : 0;
    const r = this.r;
    const rx = r * 0.9;
    const ry = r * 1.05;
    const bx = CX + R(-shake, shake) + Math.sin(t * 1.3) * 6;
    const by = CY + R(-shake, shake) + Math.sin(t * 1.7) * 4;
    if (r > 2) {
      c.save();
      c.strokeStyle = "rgba(255,255,255,.75)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(bx, by + ry + 8);
      c.bezierCurveTo(
        bx + Math.sin(t * 2) * 26,
        by + ry + 90,
        CX - Math.sin(t * 2.4) * 22,
        STAGE_H - 60,
        CX,
        STAGE_H + 10,
      );
      c.stroke();
      c.restore();
      c.save();
      c.beginPath();
      c.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      const g = c.createRadialGradient(bx - rx * 0.35, by - ry * 0.4, r * 0.05, bx, by, r * 1.15);
      g.addColorStop(0, light);
      g.addColorStop(0.45, col);
      g.addColorStop(1, dark);
      c.fillStyle = g;
      c.globalAlpha = 0.93;
      c.fill();
      c.clip();
      c.globalAlpha = 0.42;
      for (const p of this.inside) {
        drawGift(
          c,
          p.image,
          bx + p.x * rx + Math.sin(t * 1.5 + p.ph) * 5,
          by + p.y * ry + Math.cos(t * 1.2 + p.ph) * 5,
          Math.max(16, r * 0.34),
          p.rot + Math.sin(t + p.ph) * 0.2,
        );
      }
      c.restore();
      c.save();
      c.fillStyle = "rgba(255,255,255,.45)";
      c.beginPath();
      c.ellipse(bx - rx * 0.42, by - ry * 0.45, rx * 0.2, ry * 0.11, -0.6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(255,255,255,.25)";
      c.beginPath();
      c.arc(bx - rx * 0.18, by - ry * 0.66, r * 0.04, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = dark;
      c.beginPath();
      c.moveTo(bx, by + ry - 2);
      c.lineTo(bx - 9, by + ry + 11);
      c.lineTo(bx + 9, by + ry + 11);
      c.closePath();
      c.fill();
      c.restore();
    }
    for (const f of this.fly) {
      if (f.t < 0) continue;
      const k = f.t;
      const u = 1 - k;
      const x = u * u * f.sx + 2 * u * k * f.sx + k * k * CX;
      const y = u * u * (STAGE_H + 30) + 2 * u * k * (CY + 160) + k * k * CY;
      if (f.heart) drawHeart(c, x, y, 16 * (1 - 0.4 * k), "#ff4f8b");
      else drawGift(c, f.image, x, y, f.s * (1 - 0.5 * k * k), k * 3, clamp(k * 5, 0, 1));
    }
    if (this.ring) {
      const k = this.ring.t / 0.4;
      c.save();
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
      c.lineWidth = 8 * (1 - k);
      c.beginPath();
      c.arc(CX, CY, this.ring.r * (1 + k * 0.8), 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    for (const s of this.shards) {
      c.save();
      c.globalAlpha = clamp((1.4 - s.t) / 0.4, 0, 1);
      c.translate(s.x, s.y);
      c.rotate(s.rot);
      c.strokeStyle = s.c;
      c.lineWidth = 6;
      c.lineCap = "round";
      c.beginPath();
      c.arc(0, 0, s.w, 0, 1.1);
      c.stroke();
      c.restore();
    }
    for (const b of this.burst) drawGift(c, b.image, b.x, b.y, b.s, b.rot);
    drawConfetti(c, this.conf);
  }

  dispose(): void {
    void this.audio?.close().catch(() => {});
    this.audio = null;
  }
}

export function BalloonPopStage(props: BalloonPopStageProps): React.ReactNode {
  return <CanvasStage make={() => new BalloonScene(props)} props={props} still={props.still} className="hmsballoon" />;
}
