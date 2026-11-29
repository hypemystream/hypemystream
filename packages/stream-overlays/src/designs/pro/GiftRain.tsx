import type React from "react";
import { bigGiftScale } from "../../constants";
import { type CanvasScene, CanvasStage } from "./CanvasStage";
import { type Confetti, R, STAGE_H, STAGE_W, clamp, confetti, drawConfetti, drawGift, glow, stepConfetti } from "./kit";

/** One gift to rain (its id is unique and stable: a page falls each id once). */
export type GiftRainDrop = { id: string; image: string | null; value: number };

export type GiftRainStageProps = {
  drops: readonly GiftRainDrop[];
  /** Every gift × this (1 = normal). */
  scale?: number;
  /** The biggest gifts × this at a Lion. */
  bigMax?: number;
  /** Fall speed × this. */
  speed?: number;
  /** A thumbnail: a few gifts frozen mid-fall. */
  still?: boolean;
};

const BASE = 58;
/** At most this many in the air (a huge burst queues, so the screen never fills). */
const MAX_IN_AIR = 140;
/** A gift of this many coins brings a golden flash and a shower of small ones. */
const SHOWER_FROM = 1000;

type Fall = {
  image: string | null;
  value: number;
  s: number;
  x: number;
  y: number;
  vy: number;
  ph: number;
  sw: number;
  rot: number;
  vr: number;
  t: number;
};

class GiftRainScene implements CanvasScene<GiftRainStageProps> {
  private readonly seen = new Set<string>();
  private readonly falls: Fall[] = [];
  private readonly queue: Array<{ drop: GiftRainDrop; at: number; small?: boolean }> = [];
  private readonly conf: Confetti[] = [];
  private flash = 0;
  private props: GiftRainStageProps = { drops: [] };

  update(props: GiftRainStageProps, first: boolean): void {
    this.props = props;
    const fresh = props.drops.filter((d) => !this.seen.has(d.id));
    for (const d of fresh) this.seen.add(d.id);
    if (props.still) {
      // A thumbnail: the newest few, spread across the screen mid-fall.
      this.falls.length = 0;
      props.drops.slice(-12).forEach((d, i) => {
        const f = this.make(d);
        f.x = 70 + ((i * 263) % 660);
        f.y = 70 + ((i * 157) % 430);
        this.falls.push(f);
      });
      return;
    }
    // The gifts already there when the page loads have fallen: only new ones rain.
    if (first) return;
    let at = 0;
    for (const drop of fresh) {
      this.queue.push({ drop, at });
      at += 0.07;
      if (drop.value >= SHOWER_FROM) {
        this.flash = 1;
        confetti(this.conf, STAGE_W / 2, -10, 110, { dir: Math.PI / 2, spread: Math.PI * 0.95, speed: [120, 520] });
        for (let i = 0; i < 20; i++) this.queue.push({ drop, at: at + 0.1 + i * 0.05, small: true });
      }
    }
    // Forget ids long gone from the log.
    if (this.seen.size > 2000) {
      const keep = new Set(props.drops.map((d) => d.id));
      for (const id of this.seen) if (!keep.has(id)) this.seen.delete(id);
    }
  }

  private make(drop: GiftRainDrop, small = false): Fall {
    const scale = this.props.scale ?? 1;
    const s = BASE * scale * (small ? 0.55 : bigGiftScale(drop.value, this.props.bigMax ?? 2));
    const speed = this.props.speed ?? 1;
    return {
      image: drop.image,
      value: small ? 1 : drop.value,
      s,
      x: R(50, STAGE_W - 50),
      y: -s,
      vy: R(150, 230) * speed * (drop.value >= 199 && !small ? 0.75 : 1),
      ph: R(0, 6.28),
      sw: R(14, 32),
      rot: R(-0.4, 0.4),
      vr: R(-1.2, 1.2),
      t: 0,
    };
  }

  step(dt: number): void {
    for (const q of this.queue) q.at -= dt;
    for (let i = 0; i < this.queue.length && this.falls.length < MAX_IN_AIR; ) {
      const q = this.queue[i];
      if (q && q.at <= 0) {
        this.queue.splice(i, 1);
        this.falls.push(this.make(q.drop, q.small));
      } else i++;
    }
    const speed = this.props.speed ?? 1;
    for (const f of this.falls) {
      f.t += dt;
      f.vy = Math.min(f.vy + 40 * speed * dt, 360 * speed);
      f.y += f.vy * dt;
      f.x += Math.cos(f.t * 1.8 + f.ph) * f.sw * dt;
      f.rot += f.vr * dt;
    }
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i] as Fall;
      if (f.y - f.s / 2 > STAGE_H) this.falls.splice(i, 1);
    }
    stepConfetti(this.conf, dt);
    this.flash = Math.max(0, this.flash - dt * 1.2);
  }

  draw(c: CanvasRenderingContext2D): void {
    if (this.flash > 0) {
      const g = c.createLinearGradient(0, 0, 0, 260);
      g.addColorStop(0, `rgba(255,214,90,${0.45 * this.flash})`);
      g.addColorStop(1, "rgba(255,214,90,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, STAGE_W, 260);
    }
    const still = this.props.still;
    for (const f of this.falls) {
      // Fade in at the top, out before the bottom edge.
      const a = still ? 1 : Math.min(clamp((f.y + f.s) / 60, 0, 1), clamp((STAGE_H - 30 - f.y) / 130, 0, 1));
      if (f.value >= 199) glow(c, f.x, f.y, f.s * 0.9, "rgba(255,210,80,.55)", a);
      drawGift(c, f.image, f.x, f.y, f.s, f.rot, a);
    }
    drawConfetti(c, this.conf);
  }
}

export function GiftRainStage(props: GiftRainStageProps): React.ReactNode {
  return <CanvasStage make={() => new GiftRainScene()} props={props} still={props.still} className="hmsrain" />;
}
