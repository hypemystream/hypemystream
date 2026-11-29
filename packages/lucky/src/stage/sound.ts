"use client";

import { useEffect } from "react";
import { LUCKY_SOUND_SPEC, type LuckySoundCue, type LuckyTheme } from "../themes";
import type { LuckyTimelinePlan } from "../timeline";
import { type LuckyPlayClock, luckyElapsedMs } from "./clock";

/**
 * The §S5 cue set, synthesized with WebAudio: tick, whoosh, riffle, deal, flip and the two-note land chime.
 * No audio files ship (nothing to license, nothing for OBS to download) and never the owner's Card-Game
 * sounds. Each theme tunes the cues through its `sound` tokens; the set itself never changes.
 *
 * - One AudioContext per page, created lazily on the first play with sound on.
 * - Each play mixes through its own gain bus (style volume), scheduled on `AudioContext.currentTime` at the
 *   plan's cue times mapped onto the message timeline. A late mount skips cues already in the past.
 * - The land chime peaks ≥ 6 dB under the tick peak (LUCKY_SOUND_SPEC.landHeadroomDb); no fanfare.
 * - OBS needs "Control audio via OBS" on the source; the desktop preview calls `unlockLuckyAudio()` from its
 *   Preview click, because a browser AudioContext only starts after a user gesture.
 */

/** Peak gains (linear, before the style volume). The chime's two overlapping notes sum to ≤ `land.peak`. */
export const LUCKY_CUE_GAIN = {
  tick: 0.22,
  whoosh: 0.14,
  riffle: 0.08,
  deal: 0.1,
  flip: 0.12,
  flipSine: 0.07,
  /** Per note; the second note starts while the first decays, so the pair never exceeds 2 × this. */
  landNote: 0.055,
} as const;

/** Linear gain for a dB offset. */
export function luckyDbToGain(db: number): number {
  return 10 ** (db / 20);
}

/** The tick pitch for motion progress 0..1 (lo → hi Hz from the theme). */
export function luckyTickHz(sound: LuckyTheme["sound"], progress: number): number {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return sound.tickLoHz + (sound.tickHiHz - sound.tickLoHz) * p;
}

/** A cue placed on the play timeline (message ms), with what the synth needs. */
export type LuckyScheduledCue = { cue: LuckySoundCue; atMs: number; progress: number; spanMs: number };

/**
 * The plan's cues on the message timeline, from `elapsedMs` on (a cue up to 40 ms late still plays; older
 * ones are skipped, so a late mount never replays a burst of ticks). Pure.
 */
export function luckyCueSchedule(
  plan: LuckyTimelinePlan,
  clock: Pick<LuckyPlayClock, "at">,
  elapsedMs: number,
): LuckyScheduledCue[] {
  const cutPassMs =
    plan.design === "spotlight" ? plan.spotlight.cutPassMs : plan.design === "topcard" ? plan.topcard.cutPassMs : 0;
  const cues: LuckyScheduledCue[] = [];
  for (const cue of plan.cues) {
    const atMs = clock.at(cue.atMs);
    if (atMs < elapsedMs - 40) continue;
    const spanMs = cue.cue === "riffle" ? clock.at(cue.atMs + cutPassMs) - atMs : 0;
    cues.push({ cue: cue.cue, atMs, progress: cue.progress, spanMs });
  }
  return cues;
}

type AudioContextCtor = new () => AudioContext;

let sharedContext: AudioContext | null | undefined;
let noiseBuffer: AudioBuffer | null = null;

function luckyAudioContext(): AudioContext | null {
  if (sharedContext !== undefined) return sharedContext;
  const scope = globalThis as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
  try {
    sharedContext = Ctor ? new Ctor() : null;
  } catch {
    sharedContext = null;
  }
  return sharedContext;
}

/** Call from a user gesture (the desktop preview's Preview click) so later plays can sound. Never throws. */
export function unlockLuckyAudio(): void {
  const context = luckyAudioContext();
  if (context && context.state !== "running") void context.resume().catch(() => undefined);
}

function whiteNoise(context: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === context.sampleRate) return noiseBuffer;
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  // Seeded LCG: the same hiss every time, and no Math.random in the stage.
  let state = 0x2f6b9d1;
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = (state / 0xffffffff) * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

type Voice = { stop(when: number): void };

/** A gain envelope: 0 → peak (attack) → ~0 (exponential decay). */
function envelope(context: AudioContext, bus: AudioNode, when: number, peak: number, attack: number, decay: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(peak, when + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
  gain.connect(bus);
  return gain;
}

function noise(context: AudioContext, when: number, seconds: number, into: AudioNode): Voice {
  const source = context.createBufferSource();
  source.buffer = whiteNoise(context);
  source.connect(into);
  // Start somewhere inside the buffer so consecutive bursts do not sound identical.
  source.start(when, (when * 7.31) % 0.5, seconds + 0.02);
  return source;
}

function synthCue(
  context: AudioContext,
  bus: AudioNode,
  cue: LuckyScheduledCue,
  when: number,
  sound: LuckyTheme["sound"],
): Voice[] {
  const spec = LUCKY_SOUND_SPEC;
  switch (cue.cue) {
    case "tick": {
      const osc = context.createOscillator();
      osc.type = sound.tickWave;
      osc.frequency.setValueAtTime(luckyTickHz(sound, cue.progress), when);
      osc.connect(envelope(context, bus, when, LUCKY_CUE_GAIN.tick, 0.003, spec.tick.decayMs / 1000));
      osc.start(when);
      osc.stop(when + spec.tick.decayMs / 1000 + 0.02);
      return [osc];
    }
    case "whoosh": {
      const seconds = spec.whoosh.durationMs / 1000;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(spec.whoosh.filterFromHz, when);
      filter.frequency.exponentialRampToValueAtTime(spec.whoosh.filterToHz, when + seconds);
      filter.connect(envelope(context, bus, when, LUCKY_CUE_GAIN.whoosh, seconds * 0.3, seconds * 0.7));
      return [noise(context, when, seconds, filter)];
    }
    case "riffle": {
      const voices: Voice[] = [];
      const burst = spec.riffle.burstMs / 1000;
      const step = Math.max(0.04, cue.spanMs / 1000 / spec.riffle.burstsPerPass);
      for (let i = 0; i < spec.riffle.burstsPerPass; i++) {
        const at = when + i * step;
        const filter = context.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 1.4;
        filter.frequency.value = 3200 - i * 400;
        filter.connect(envelope(context, bus, at, LUCKY_CUE_GAIN.riffle, 0.006, burst));
        voices.push(noise(context, at, burst, filter));
      }
      return voices;
    }
    case "deal": {
      const seconds = spec.deal.durationMs / 1000;
      const filter = context.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = spec.deal.highpassHz;
      filter.connect(envelope(context, bus, when, LUCKY_CUE_GAIN.deal, 0.002, seconds));
      return [noise(context, when, seconds, filter)];
    }
    case "flip": {
      const seconds = spec.flip.durationMs / 1000;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = spec.flip.lowpassHz;
      filter.connect(envelope(context, bus, when, LUCKY_CUE_GAIN.flip, 0.004, seconds));
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.value = spec.flip.sineHz;
      osc.connect(envelope(context, bus, when, LUCKY_CUE_GAIN.flipSine, 0.004, seconds + 0.02));
      osc.start(when);
      osc.stop(when + seconds + 0.05);
      return [noise(context, when, seconds, filter), osc];
    }
    case "land": {
      const seconds = spec.land.durationMs / 1000;
      const voices: Voice[] = [];
      const notes = [sound.chimeRootHz, sound.chimeRootHz * 2 ** (spec.land.intervalSemitones / 12)];
      notes.forEach((hz, i) => {
        const at = when + (i * spec.land.gapMs) / 1000;
        const osc = context.createOscillator();
        osc.type = "sine";
        osc.frequency.value = hz;
        osc.connect(envelope(context, bus, at, LUCKY_CUE_GAIN.landNote, 0.012, seconds));
        osc.start(at);
        osc.stop(at + seconds + 0.05);
        voices.push(osc);
      });
      return voices;
    }
  }
}

/** A play's scheduled sound; `stop` fades its bus out (click-free) and releases every voice. */
export type LuckySoundHandle = { stop(fadeMs?: number): void };

const SILENT: LuckySoundHandle = { stop() {} };

/**
 * Schedules a play's cues from `elapsedMs` on. Returns a silent handle when WebAudio is missing or the
 * context cannot start (no user gesture yet in the desktop preview). Never throws.
 */
export function playLuckyCues(input: {
  cues: readonly LuckyScheduledCue[];
  elapsedMs: number;
  sound: LuckyTheme["sound"];
  volume: number;
}): LuckySoundHandle {
  const context = luckyAudioContext();
  if (!context || input.cues.length === 0 || !(input.volume > 0)) return SILENT;
  let voices: Voice[] = [];
  let bus: GainNode | null = null;
  let stopped = false;
  const startedAt = performance.now() - input.elapsedMs;

  const schedule = () => {
    if (stopped || context.state !== "running") return;
    try {
      const now = context.currentTime;
      const elapsedMs = performance.now() - startedAt;
      bus = context.createGain();
      bus.gain.value = Math.max(0, Math.min(1, input.volume));
      bus.connect(context.destination);
      for (const cue of input.cues) {
        if (cue.atMs < elapsedMs - 40) continue;
        const when = now + Math.max(0, cue.atMs - elapsedMs) / 1000;
        voices = voices.concat(synthCue(context, bus, cue, when, input.sound));
      }
    } catch {
      // A browser without some node type: stay silent rather than break the stage.
    }
  };

  if (context.state === "running") schedule();
  else void context.resume().then(schedule, () => undefined);

  return {
    stop(fadeMs = 80) {
      if (stopped) return;
      stopped = true;
      const node = bus;
      if (!node) return;
      try {
        const now = context.currentTime;
        const end = now + Math.max(0.01, fadeMs / 1000);
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(node.gain.value, now);
        node.gain.linearRampToValueAtTime(0, end);
        for (const voice of voices) {
          try {
            voice.stop(end + 0.02);
          } catch {
            // Already stopped.
          }
        }
        setTimeout(() => node.disconnect(), fadeMs + 120);
      } catch {
        node.disconnect();
      }
    },
  };
}

/**
 * Plays a design's cues while it is mounted; a pre-empt or unmount fades them out. `enabled` false (style
 * sound off, `muted`, volume 0) schedules nothing and never creates an AudioContext.
 */
export function useLuckySound(input: {
  plan: LuckyTimelinePlan;
  clock: LuckyPlayClock;
  theme: LuckyTheme;
  sound: { enabled: boolean; volume: number };
  startedAtMs: number;
  preempted: boolean;
}): void {
  const { plan, clock, theme, startedAtMs, preempted } = input;
  const { enabled, volume } = input.sound;

  useEffect(() => {
    if (!enabled || preempted || !(volume > 0)) return;
    const elapsedMs = luckyElapsedMs(startedAtMs);
    const handle = playLuckyCues({
      cues: luckyCueSchedule(plan, clock, elapsedMs),
      elapsedMs,
      sound: theme.sound,
      volume,
    });
    return () => handle.stop(120);
  }, [plan, clock, theme, enabled, volume, startedAtMs, preempted]);
}
