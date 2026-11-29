/**
 * Synthesised, soft sounds (no audio files): a short muted tick as items pass the pointer and a two-note chime when
 * the spin lands. In OBS they reach the stream only when "Control audio via OBS" is ticked on the Browser source.
 * Every call is best-effort: no AudioContext (or one the browser keeps suspended) simply means silence.
 */

type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let lastTickAt = 0;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor: AudioCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx ??= new Ctor();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, startIn: number, length: number, peak: number, type: OscillatorType = "sine"): void {
  const c = audio();
  if (!c || peak <= 0) return;
  try {
    const t0 = c.currentTime + startIn;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  } catch {
    // Best effort only.
  }
}

/** One tick (rate-limited so a fast strip never buzzes). */
export function playTick(volume: number): void {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastTickAt < 45) return;
  lastTickAt = now;
  tone(1250, 0, 0.035, 0.09 * volume, "triangle");
}

/** The landing chime: up for a mute, down for a demute / unmute. */
export function playLand(volume: number, rising: boolean): void {
  const [a, b] = rising ? [587.33, 880] : [880, 587.33];
  tone(a, 0, 0.32, 0.14 * volume);
  tone(b, 0.11, 0.5, 0.14 * volume);
}
