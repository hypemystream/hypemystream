import type React from "react";
import type { KingOfTheHillDesign } from "../../constants";
import type { KingOfTheHillEntry, KingOfTheHillLiveState, StreamOverlayWords } from "../../types";
import { type CanvasScene, CanvasStage } from "./CanvasStage";
import {
  type Confetti,
  R,
  STAGE_W,
  clamp,
  confetti,
  drawAvatar,
  drawCoin,
  drawConfetti,
  drawCrown,
  drawGift,
  easeOutBack,
  fit,
  measure,
  roundRect,
  stepConfetti,
  text,
} from "./kit";

export type KingOfTheHillStageProps = {
  design: KingOfTheHillDesign;
  /** The heading; empty hides it. */
  title: string;
  showChallenger: boolean;
  state: KingOfTheHillLiveState;
  words?: StreamOverlayWords;
  locale?: string;
  still?: boolean;
};

const SWAP_S = 1.3;
const FLOAT_S = 1.6;

type Float = { image: string | null; amount: number; x: number; y: number; t: number };

class KingScene implements CanvasScene<KingOfTheHillStageProps> {
  private props: KingOfTheHillStageProps;
  private seen = 0;
  private reign = 0;
  private lastScore = 0;
  private swap: { old: KingOfTheHillEntry | null; t: number } | null = null;
  private pulse = 0;
  private readonly floats: Float[] = [];
  private readonly conf: Confetti[] = [];

  constructor(props: KingOfTheHillStageProps) {
    this.props = props;
  }

  update(props: KingOfTheHillStageProps, first: boolean): void {
    const prev = this.props.state;
    this.props = props;
    const { state } = props;
    if (first || props.still) {
      this.seen = state.seq;
      this.reign = state.reign;
      this.lastScore = state.king?.score ?? 0;
      return;
    }
    if (state.reign !== this.reign) {
      // The crown changed hands (or the first king was crowned).
      this.swap = { old: state.reign > this.reign ? prev.king : null, t: 0 };
      this.reign = state.reign;
      const [cx, cy] = props.design === "ribbon" ? [STAGE_W / 2, 260] : [STAGE_W / 2, 150];
      confetti(this.conf, cx, cy, 130, { speed: [250, 700] });
    } else if ((state.king?.score ?? 0) > this.lastScore) {
      this.pulse = 1;
    }
    this.lastScore = state.king?.score ?? 0;
    for (const r of state.recent) {
      if (r.seq <= this.seen) continue;
      const [x, y] =
        props.design === "ribbon" ? [R(220, 560), 228] : [Math.random() < 0.5 ? R(215, 245) : R(555, 585), 330];
      this.floats.push({ image: r.image, amount: r.amount, x, y, t: 0 });
      if (this.floats.length > 14) this.floats.shift();
    }
    this.seen = Math.max(this.seen, state.seq);
  }

  step(dt: number): void {
    if (this.swap) {
      this.swap.t += dt;
      if (this.swap.t > SWAP_S) this.swap = null;
    }
    this.pulse = Math.max(0, this.pulse - dt * 3);
    for (const f of this.floats) f.t += dt;
    for (let i = this.floats.length - 1; i >= 0; i--) if ((this.floats[i]?.t ?? 9) > FLOAT_S) this.floats.splice(i, 1);
    stepConfetti(this.conf, dt);
  }

  private fmt(n: number): string {
    try {
      return n.toLocaleString(this.props.locale);
    } catch {
      return String(n);
    }
  }

  draw(c: CanvasRenderingContext2D, time: number): void {
    const t = this.props.still ? 0 : time;
    if (this.props.design === "ribbon") this.drawRibbon(c, t);
    else this.drawRoyal(c, t);
    const rise = this.props.design === "ribbon" ? 70 : 110;
    for (const f of this.floats) {
      const k = f.t / FLOAT_S;
      c.save();
      c.globalAlpha = clamp((1 - k) * 2, 0, 1);
      const y = f.y - k * rise;
      drawGift(c, f.image, f.x, y, 38);
      text(c, `+${this.fmt(f.amount)}`, f.x, y + 38, "800 17px", "#ffd76a");
      c.restore();
    }
    drawConfetti(c, this.conf);
  }

  // ── Royal card: a framed card, the king in a gold ring under a bobbing crown, the next challenger beneath. ──
  private drawRoyal(c: CanvasRenderingContext2D, time: number): void {
    const { state, title, showChallenger, words } = this.props;
    const king = state.king;
    const showNext = showChallenger;
    const top = 40;
    const bottom = showNext ? 560 : 470;
    c.save();
    c.fillStyle = "rgba(10,12,22,.72)";
    roundRect(c, 175, top, 450, bottom - top, 28);
    c.fill();
    const gb = c.createLinearGradient(175, top, 625, bottom);
    gb.addColorStop(0, "#ffe08a");
    gb.addColorStop(0.5, "#b07a18");
    gb.addColorStop(1, "#ffe08a");
    c.strokeStyle = gb;
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    if (title) text(c, fit(c, title.toUpperCase(), "800 18px", 400), STAGE_W / 2, 82, "800 18px", "#ffd76a");
    const AX = STAGE_W / 2;
    const AY = 250;
    if (!king) {
      c.save();
      c.strokeStyle = "rgba(255,255,255,.25)";
      c.setLineDash([8, 8]);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(AX, AY, 80, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      drawCrown(c, AX, AY - 112, 104, 0.35);
      text(c, words?.kingEmpty ?? "Send a gift to take the crown", AX, 390, "800 24px", "#fff", "center", 400);
      return;
    }
    const drawKing = (k: KingOfTheHillEntry, x: number, y: number, alpha: number, rot: number, scale: number) => {
      c.save();
      c.globalAlpha *= alpha;
      c.translate(x, y);
      c.rotate(rot);
      c.scale(scale, scale);
      c.save();
      c.rotate(time * 0.25);
      for (let i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        c.fillStyle = "rgba(255,210,90,.10)";
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-22, -190);
        c.lineTo(22, -190);
        c.closePath();
        c.fill();
      }
      c.restore();
      const p = 1 + Math.sin(this.pulse * Math.PI) * 0.06;
      c.scale(p, p);
      drawAvatar(c, 0, 0, 80, k.viewer, true);
      c.restore();
    };
    const s = this.swap;
    const st = s ? s.t : 9;
    if (s?.old && st < 0.9) {
      const k = st / 0.9;
      drawKing(s.old, AX - 260 * k * k, AY + 220 * k * k, 1 - k, -1.2 * k, 1 - 0.3 * k);
    }
    const inK = clamp((st - 0.25) / 0.6, 0, 1);
    const e = easeOutBack(inK);
    // The rays stay inside the card.
    c.save();
    roundRect(c, 175, top, 450, bottom - top, 28);
    c.clip();
    drawKing(king, AX, AY - 260 * (1 - e), inK, 0, 1);
    c.restore();
    if (s?.old && st < 0.95) {
      const k = clamp(st / 0.95, 0, 1);
      drawCrown(c, AX, AY - 112 - Math.sin(k * Math.PI) * 90, 104, 1, k * Math.PI * 2);
    } else if (inK > 0) {
      drawCrown(c, AX, AY - 112 + Math.sin(time * 2.2) * 4 - 260 * (1 - e), 104, inK);
    }
    if (inK > 0) {
      c.save();
      c.globalAlpha = inK;
      text(c, fit(c, king.viewer.name, "800 34px", 400), AX, 375, "800 34px", "#fff");
      const score = this.fmt(king.score);
      drawCoin(c, AX - measure(c, score, "800 26px") / 2 - 18, 409, 11);
      text(c, score, AX + 12, 418, "800 26px", "#ffd76a");
      c.restore();
    }
    if (!showNext) return;
    c.save();
    c.fillStyle = "rgba(255,255,255,.06)";
    roundRect(c, 205, 452, 390, 80, 16);
    c.fill();
    c.restore();
    const ch = s?.old && st < 0.6 ? undefined : state.challengers[0];
    if (ch) {
      drawAvatar(c, 243, 492, 22, ch.viewer, false);
      text(c, fit(c, ch.viewer.name, "700 17px", 170), 278, 485, "700 17px", "#fff", "left");
      text(c, `${this.fmt(ch.score)} / ${this.fmt(king.score)}`, 572, 485, "700 14px", "#a9b0c2", "right");
      bar(c, 278, 500, 294, 12, clamp(ch.score / Math.max(1, king.score), 0, 1));
    } else {
      text(
        c,
        words?.kingNoChallenger ?? "Out-gift the king to steal the crown",
        AX,
        498,
        "600 17px",
        "#a9b0c2",
        "center",
        370,
      );
    }
  }

  // ── Ribbon: a compact strip for a corner; it flips over when the crown changes hands. ──
  private drawRibbon(c: CanvasRenderingContext2D, time: number): void {
    const { state, title, showChallenger, words } = this.props;
    const X = 120;
    const Y = 248;
    const PW = 560;
    const PH = 108;
    const s = this.swap;
    const flipping = Boolean(s?.old) && (s?.t ?? 9) < 0.6;
    const st = s?.t ?? 9;
    const sy = flipping ? Math.abs(Math.cos((st / 0.6) * Math.PI)) : 1;
    const who = flipping && st < 0.3 ? (s?.old ?? null) : state.king;
    c.save();
    c.translate(0, Y + PH / 2);
    c.scale(1, Math.max(0.02, sy));
    c.translate(0, -(Y + PH / 2));
    c.fillStyle = "rgba(12,14,24,.86)";
    roundRect(c, X, Y, PW, PH, PH / 2);
    c.fill();
    const gb = c.createLinearGradient(X, 0, X + PW, 0);
    gb.addColorStop(0, "#ffe08a");
    gb.addColorStop(0.5, "#a8700a");
    gb.addColorStop(1, "#ffe08a");
    c.strokeStyle = gb;
    c.lineWidth = 3;
    c.stroke();
    // A slow shine sweeping across.
    c.save();
    roundRect(c, X, Y, PW, PH, PH / 2);
    c.clip();
    const sx = X - 200 + ((time * 160) % (PW + 400));
    const sh = c.createLinearGradient(sx, 0, sx + 120, 0);
    sh.addColorStop(0, "rgba(255,255,255,0)");
    sh.addColorStop(0.5, "rgba(255,230,160,.10)");
    sh.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = sh;
    c.fillRect(X, Y, PW, PH);
    c.restore();
    const ax = X + 58;
    const ay = Y + PH / 2;
    const textX = X + 112;
    const right = showChallenger ? X + PW - 210 : X + PW - 40;
    if (!who) {
      c.save();
      c.strokeStyle = "rgba(255,255,255,.3)";
      c.setLineDash([6, 6]);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(ax, ay, 38, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      if (title)
        text(c, fit(c, title.toUpperCase(), "800 13px", PW - 150), textX, Y + 40, "800 13px", "#ffd76a", "left");
      text(c, words?.kingEmpty ?? "Send a gift to take the crown", textX, Y + 72, "800 22px", "#fff", "left", PW - 150);
      c.restore();
      return;
    }
    const p = 1 + Math.sin(this.pulse * Math.PI) * 0.07;
    c.save();
    c.translate(ax, ay);
    c.scale(p, p);
    drawAvatar(c, 0, 0, 38, who.viewer, true);
    c.restore();
    drawCrown(c, ax - 26, ay - 44 + Math.sin(time * 2.2) * 2, 46, 1, -0.4);
    const nameY = title ? Y + 68 : Y + 58;
    if (title)
      text(c, fit(c, title.toUpperCase(), "800 13px", right - textX), textX, Y + 34, "800 13px", "#ffd76a", "left");
    text(c, fit(c, who.viewer.name, "800 28px", right - textX), textX, nameY, "800 28px", "#fff", "left");
    drawCoin(c, textX + 8, nameY + 19, 7);
    text(c, this.fmt(who.score), textX + 22, nameY + 25, "800 17px", "#ffd76a", "left");
    if (showChallenger) {
      const ch = flipping ? undefined : state.challengers[0];
      const cx = X + PW - 56;
      c.fillStyle = "rgba(255,255,255,.08)";
      c.fillRect(X + PW - 196, Y + 22, 2, PH - 44);
      if (ch) {
        const r = clamp(ch.score / Math.max(1, who.score), 0, 1);
        text(c, (words?.kingNext ?? "Next up").toUpperCase(), X + PW - 102, Y + 42, "800 12px", "#a9b0c2", "right");
        text(c, fit(c, ch.viewer.name, "700 16px", 90), X + PW - 102, Y + 64, "700 16px", "#fff", "right");
        text(c, `${this.fmt(ch.score)} / ${this.fmt(who.score)}`, X + PW - 102, Y + 84, "700 13px", "#a9b0c2", "right");
        drawAvatar(c, cx, ay, 26, ch.viewer, false);
        c.save();
        c.lineCap = "round";
        c.lineWidth = 5;
        c.strokeStyle = "rgba(255,255,255,.14)";
        c.beginPath();
        c.arc(cx, ay, 34, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = r > 0.75 ? "#ff3b6b" : "#ffb347";
        c.beginPath();
        c.arc(cx, ay, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r);
        c.stroke();
        c.restore();
      } else {
        c.save();
        c.strokeStyle = "rgba(255,255,255,.25)";
        c.setLineDash([5, 5]);
        c.lineWidth = 3;
        c.beginPath();
        c.arc(cx, ay, 26, 0, Math.PI * 2);
        c.stroke();
        c.restore();
        text(c, "?", cx, ay + 8, "800 22px", "rgba(255,255,255,.4)");
      }
    }
    c.restore();
  }
}

function bar(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.fillStyle = "rgba(255,255,255,.12)";
  roundRect(c, x, y, w, h, h / 2);
  c.fill();
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#ff3b6b");
  g.addColorStop(1, "#ffb347");
  c.fillStyle = g;
  roundRect(c, x, y, Math.max(h, w * r), h, h / 2);
  c.fill();
}

export function KingOfTheHillStage(props: KingOfTheHillStageProps): React.ReactNode {
  return <CanvasStage make={() => new KingScene(props)} props={props} still={props.still} className="hmsking" />;
}
