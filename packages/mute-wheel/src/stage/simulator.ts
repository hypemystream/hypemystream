import {
  type MuteWheelAction,
  type MuteWheelConfig,
  type MuteWheelLiveFrame,
  applyMuteWheelResult,
  formatMuteSeconds,
  muteWheelStageSegments,
  pickMuteWheelSegment,
} from "@hms/api-contract";
import { useCallback, useEffect, useRef, useState } from "react";

type SimConfig = Pick<MuteWheelConfig, "muteSegments" | "demuteSegments" | "style" | "play">;

export type MuteWheelSimulator = {
  /** The frame to draw (null = nothing on screen), and when it was produced (`performance.now()`). */
  frame: MuteWheelLiveFrame | null;
  receivedAt: number;
  /** Queue a test action exactly as a live trigger would (spins queue, a Full unmute waits its turn). */
  trigger: (action: MuteWheelAction, viewer?: string | null) => void;
  /** Stop everything and clear the countdown. */
  reset: () => void;
  /** A spin is running or waiting. */
  busy: boolean;
};

type Pending = { action: MuteWheelAction; viewer: string | null };

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * A local, renderer-only stand-in for the desktop live engine: the desktop page's **Test spin** and the OBS page's
 * `?preview=1` loop. Nothing leaves the component — no IPC, no API, no microphone. Mirrors the engine's rules
 * (FIFO queue, gap between spins, stacking + cap via `applyMuteWheelResult`) so the preview behaves like the stream.
 */
export function useMuteWheelSimulator(config: SimConfig, options: { loop?: boolean } = {}): MuteWheelSimulator {
  const [state, setState] = useState<{ frame: MuteWheelLiveFrame | null; receivedAt: number }>(() => ({
    frame: null,
    receivedAt: now(),
  }));
  const [busy, setBusy] = useState(false);
  const configRef = useRef(config);
  configRef.current = config;

  const engine = useRef({
    queue: [] as Pending[],
    running: false,
    mute: { remainingMs: 0, totalMs: 0, at: now() },
    seq: 0,
    spin: null as MuteWheelLiveFrame["spin"],
    spinAt: 0,
    result: null as MuteWheelLiveFrame["result"],
    resultAt: 0,
    timers: new Set<ReturnType<typeof setTimeout>>(),
    idCounter: 0,
  });

  const muteNow = useCallback(() => {
    const e = engine.current;
    const left = Math.max(0, e.mute.remainingMs - (now() - e.mute.at));
    return { remainingMs: left, totalMs: left > 0 ? e.mute.totalMs : 0 };
  }, []);

  const publish = useCallback(() => {
    const e = engine.current;
    const t = now();
    const mute = muteNow();
    const play = configRef.current.play;
    e.seq += 1;
    const frame: MuteWheelLiveFrame = {
      v: 1,
      seq: e.seq,
      spin: e.spin ? { ...e.spin, elapsedMs: t - e.spinAt } : null,
      result: e.result ? { ...e.result, ageMs: t - e.resultAt } : null,
      mute: mute.remainingMs > 0 ? mute : null,
      queued: e.queue.length,
      sound: { enabled: play.sound.enabled, volume: play.sound.volume },
    };
    setState({ frame, receivedAt: t });
    setBusy(e.running || e.queue.length > 0);
  }, [muteNow]);

  const later = useCallback((fn: () => void, ms: number) => {
    const e = engine.current;
    const timer = setTimeout(() => {
      e.timers.delete(timer);
      fn();
    }, ms);
    e.timers.add(timer);
  }, []);

  const runNext = useCallback(() => {
    const e = engine.current;
    if (e.running) return;
    const next = e.queue.shift();
    if (!next) {
      publish();
      return;
    }
    const cfg = configRef.current;
    e.running = true;
    e.idCounter += 1;
    const id = `sim-${e.idCounter}`;
    const settle = (action: MuteWheelAction, seconds: number, label: string) => {
      const applied = applyMuteWheelResult(muteNow(), action, seconds, cfg.play);
      e.mute = { ...applied, at: now() };
      e.spin = null;
      e.result = { id, action, seconds, label, ageMs: 0 };
      e.resultAt = now();
      publish();
      later(
        () => {
          e.running = false;
          if (e.result?.id === id) e.result = null;
          runNext();
        },
        Math.max(1200, cfg.play.gapMs),
      );
    };
    if (next.action === "unmute") {
      settle("unmute", 0, cfg.style.text.unmutedLabel);
      return;
    }
    const isMute = next.action === "mute";
    const source = isMute ? cfg.muteSegments : cfg.demuteSegments;
    const palette = isMute ? cfg.style.colors.segments : cfg.style.colors.demuteSegments;
    const segments = muteWheelStageSegments(source, palette);
    const winner = pickMuteWheelSegment(segments, Math.random) ?? 0;
    e.result = null;
    e.spin = {
      id,
      action: next.action,
      segments,
      winner,
      seed: Math.floor(Math.random() * 2 ** 31),
      durationMs: cfg.play.spinMs,
      elapsedMs: 0,
      viewer: cfg.style.showViewer ? next.viewer : null,
    };
    e.spinAt = now();
    publish();
    later(() => {
      const seg = segments[winner];
      const label = seg.label || (seg.seconds > 0 ? formatMuteSeconds(seg.seconds) : cfg.style.text.nothingLabel);
      settle(next.action, seg.seconds, label);
    }, cfg.play.spinMs);
  }, [later, muteNow, publish]);

  const trigger = useCallback(
    (action: MuteWheelAction, viewer: string | null = null) => {
      const e = engine.current;
      if (e.queue.length >= configRef.current.play.queueMax) return;
      e.queue.push({ action, viewer });
      if (e.running) publish();
      else runNext();
    },
    [publish, runNext],
  );

  const reset = useCallback(() => {
    const e = engine.current;
    for (const timer of e.timers) clearTimeout(timer);
    e.timers.clear();
    e.queue = [];
    e.running = false;
    e.spin = null;
    e.result = null;
    e.mute = { remainingMs: 0, totalMs: 0, at: now() };
    publish();
  }, [publish]);

  // The countdown ends on its own: publish once when it reaches zero so "nothing on screen" is a real state.
  useEffect(() => {
    const mute = state.frame?.mute;
    if (!mute) return;
    const timer = setTimeout(publish, Math.max(0, mute.remainingMs - (now() - state.receivedAt)) + 30);
    return () => clearTimeout(timer);
  }, [state, publish]);

  // `?preview=1` / gallery: a gentle demonstration loop (mute, then a demute, then a pause).
  useEffect(() => {
    if (!options.loop) return;
    const script: MuteWheelAction[] = ["mute", "mute", "demute", "unmute"];
    let step = 0;
    const tick = () => {
      if (!engine.current.running && engine.current.queue.length === 0) {
        trigger(script[step % script.length], "viewer");
        step += 1;
      }
    };
    tick();
    const interval = setInterval(tick, 1500);
    return () => clearInterval(interval);
  }, [options.loop, trigger]);

  useEffect(() => {
    const timers = engine.current.timers;
    return () => {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  return { frame: state.frame, receivedAt: state.receivedAt, trigger, reset, busy };
}
