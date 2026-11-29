/**
 * Drawing helpers shared by the canvas overlays (gift rain, balloon pop, king of the hill): a picture cache, gifts,
 * glows, confetti, avatars and the crown. Every scene draws on the 800 × 600 stage; the host scales the canvas.
 */

export const STAGE_W = 800;
export const STAGE_H = 600;
export const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

export const R = (a: number, b: number): number => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;
export const easeOutBack = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

// ─── Pictures ────────────────────────────────────────────────────────────────

const pictures = new Map<string, HTMLImageElement | "failed">();
const listeners = new Set<() => void>();

/** Called whenever a picture finishes loading (a still thumbnail redraws). */
export function onPictureLoad(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A loaded picture, or null (still loading, failed, or no url). */
export function picture(url: string | null): HTMLImageElement | null {
  if (!url || typeof Image === "undefined") return null;
  const known = pictures.get(url);
  if (known) return known !== "failed" && known.complete && known.naturalWidth > 0 ? known : null;
  const img = new Image();
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.onload = () => {
    for (const l of listeners) l();
  };
  img.onerror = () => pictures.set(url, "failed");
  img.src = url;
  pictures.set(url, img);
  return null;
}

// ─── Shapes ──────────────────────────────────────────────────────────────────

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0 || r <= 0 || !Number.isFinite(x + y + r)) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function drawCoin(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, "#fff3b0");
  g.addColorStop(0.55, "#f5b81c");
  g.addColorStop(1, "#c98a0e");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

/** A gift picture centred at (x, y), `s` across (a gold coin until it loads, or with no picture). */
export function drawGift(
  c: CanvasRenderingContext2D,
  image: string | null,
  x: number,
  y: number,
  s: number,
  rot = 0,
  alpha = 1,
  sx = 1,
  sy = 1,
): void {
  if (alpha <= 0 || s <= 0) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sx, sy);
  const img = picture(image);
  if (img) c.drawImage(img, -s / 2, -s / 2, s, s);
  else drawCoin(c, 0, 0, s * 0.36);
  c.restore();
}

export function text(
  c: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "center",
  maxWidth?: number,
): void {
  c.save();
  c.font = `${font} ${FONT}`;
  c.textAlign = align;
  c.fillStyle = color;
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 6;
  c.fillText(s, x, y, maxWidth);
  c.restore();
}

export function measure(c: CanvasRenderingContext2D, s: string, font: string): number {
  c.save();
  c.font = `${font} ${FONT}`;
  const w = c.measureText(s).width;
  c.restore();
  return w;
}

/** A name cut to fit `max` px with an ellipsis. */
export function fit(c: CanvasRenderingContext2D, s: string, font: string, max: number): string {
  if (measure(c, s, font) <= max) return s;
  const chars = [...s];
  while (chars.length > 1 && measure(c, `${chars.join("")}…`, font) > max) chars.pop();
  return `${chars.join("")}…`;
}

function shade(hex: string, k: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(clamp(v + (k < 0 ? v * k : (255 - v) * k), 0, 255));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const AVATAR_COLORS = ["#ff4f8b", "#4f8bff", "#a35bff", "#2fd196", "#ff8a3b", "#3bc0ff", "#ffb02e", "#7bd13b"];

function colorOf(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length] as string;
}

/** A viewer's picture in a circle (their coloured initial until it loads, or with none), with an optional gold ring. */
export function drawAvatar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  viewer: { name: string; avatar: string | null },
  ring: boolean,
): void {
  c.save();
  if (ring) {
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, "#ffe08a");
    g.addColorStop(0.5, "#c88a1c");
    g.addColorStop(1, "#ffe08a");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r + Math.max(3, r * 0.09), 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  const img = picture(viewer.avatar);
  if (img) {
    c.save();
    c.clip();
    c.drawImage(img, x - r, y - r, r * 2, r * 2);
    c.restore();
  } else {
    const color = colorOf(viewer.name);
    const g = c.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, color);
    g.addColorStop(1, shade(color, -0.45));
    c.fillStyle = g;
    c.fill();
    c.fillStyle = "#fff";
    c.font = `800 ${Math.round(r * 0.95)}px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(([...viewer.name.replace(/^@/, "")][0] ?? "?").toUpperCase(), x, y + r * 0.05);
  }
  c.restore();
}

export function crownPath(c: CanvasRenderingContext2D, w: number): void {
  const h = w * 0.62;
  c.beginPath();
  c.moveTo(-w / 2, h / 2);
  c.lineTo(-w / 2, -h * 0.1);
  c.lineTo(-w * 0.27, h * 0.12);
  c.lineTo(0, -h / 2);
  c.lineTo(w * 0.27, h * 0.12);
  c.lineTo(w / 2, -h * 0.1);
  c.lineTo(w / 2, h / 2);
  c.closePath();
}

/** A gold crown with three gems, centred at (x, y), `w` wide. */
export function drawCrown(c: CanvasRenderingContext2D, x: number, y: number, w: number, alpha = 1, rot = 0): void {
  if (alpha <= 0) return;
  const h = w * 0.62;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(rot);
  glow(c, 0, 0, w * 0.9, "rgba(255,210,80,.35)", 1);
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, "#fff0a0");
  g.addColorStop(0.5, "#f2b628");
  g.addColorStop(1, "#a86a08");
  c.fillStyle = g;
  crownPath(c, w);
  c.fill();
  c.strokeStyle = "#7a4a06";
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = "#c98a12";
  c.fillRect(-w / 2, h * 0.3, w, h * 0.2);
  for (const [gx, col] of [
    [-w * 0.3, "#3bc0ff"],
    [0, "#ff3b6b"],
    [w * 0.3, "#2fd196"],
  ] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(gx, h * 0.4, w * 0.055, 0, Math.PI * 2);
    c.fill();
  }
  for (const [px, py] of [
    [-w / 2, -h * 0.1],
    [0, -h / 2],
    [w / 2, -h * 0.1],
  ] as const) {
    c.fillStyle = "#fff6c8";
    c.beginPath();
    c.arc(px, py, w * 0.05, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export function drawHeart(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, s * 0.35);
  c.bezierCurveTo(-s, -s * 0.3, -s * 0.45, -s, 0, -s * 0.45);
  c.bezierCurveTo(s * 0.45, -s, s, -s * 0.3, 0, s * 0.35);
  c.fill();
  c.restore();
}

// ─── Confetti ────────────────────────────────────────────────────────────────

const CONFETTI = ["#ff3b6b", "#ffd23f", "#3bceac", "#5b8cff", "#c06bff", "#ff8a3b", "#ffffff"];

export type Confetti = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  w: number;
  h: number;
  c: string;
  t: number;
  life: number;
};

export function confetti(
  list: Confetti[],
  x: number,
  y: number,
  n: number,
  { dir = -Math.PI / 2, spread = Math.PI * 2, speed = [250, 650] as [number, number] } = {},
): void {
  for (let i = 0; i < n; i++) {
    const a = dir + (Math.random() - 0.5) * spread;
    const sp = R(speed[0], speed[1]);
    list.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: R(0, 6.28),
      vr: R(-10, 10),
      w: R(7, 12),
      h: R(3.5, 6),
      c: pick(CONFETTI),
      t: 0,
      life: R(1.6, 2.8),
    });
  }
}

export function stepConfetti(list: Confetti[], dt: number): void {
  for (const p of list) {
    p.vy += 720 * dt;
    p.vx *= 1 - 1.4 * dt;
    p.vy *= 1 - 0.9 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += p.vr * dt;
    p.t += dt;
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i] as Confetti;
    if (p.t > p.life || p.y > STAGE_H + 40) list.splice(i, 1);
  }
}

export function drawConfetti(c: CanvasRenderingContext2D, list: readonly Confetti[]): void {
  for (const p of list) {
    c.save();
    c.globalAlpha = clamp((p.life - p.t) / 0.5, 0, 1);
    c.translate(p.x, p.y);
    c.rotate(p.r);
    c.scale(1, Math.cos(p.r * 1.7));
    c.fillStyle = p.c;
    c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    c.restore();
  }
}
