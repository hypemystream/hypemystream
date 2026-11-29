import type { MuteWheelLiveFrame, MuteWheelLiveResult, MuteWheelLiveSpin } from "@hms/api-contract";

/**
 * Smooths what the stage draws across repeated frames. The OBS page polls, so the same spin (and the same countdown)
 * arrives many times, each copy aged by the API at a slightly different network delay. Re-anchoring on every copy
 * would make the strip and the bar jitter, so a spin keeps the start time of the first copy that showed it, and the
 * countdown keeps its end time unless a copy disagrees by more than `MUTE_ANCHOR_TOLERANCE_MS` (time added/removed).
 */
export const MUTE_ANCHOR_TOLERANCE_MS = 600;

export type StageAnchors = {
  spin: { id: string; startAt: number; spin: MuteWheelLiveSpin } | null;
  /** The last spin seen, kept so its landed state can stay on screen while its result shows. */
  lastSpin: MuteWheelLiveSpin | null;
  mute: { endAt: number; totalMs: number } | null;
  result: { id: string; at: number; result: MuteWheelLiveResult } | null;
};

export const EMPTY_ANCHORS: StageAnchors = { spin: null, lastSpin: null, mute: null, result: null };

/** Folds one received frame into the anchors (`receivedAt` is the local clock when it arrived). */
export function anchorFrame(prev: StageAnchors, frame: MuteWheelLiveFrame | null, receivedAt: number): StageAnchors {
  if (!frame) return { ...EMPTY_ANCHORS, lastSpin: prev.lastSpin };
  let spin = prev.spin;
  if (frame.spin) {
    if (!spin || spin.id !== frame.spin.id) {
      spin = { id: frame.spin.id, startAt: receivedAt - frame.spin.elapsedMs, spin: frame.spin };
    }
  } else {
    spin = null;
  }
  let mute = prev.mute;
  if (frame.mute) {
    const endAt = receivedAt + frame.mute.remainingMs;
    if (!mute || Math.abs(mute.endAt - endAt) > MUTE_ANCHOR_TOLERANCE_MS || mute.totalMs !== frame.mute.totalMs) {
      mute = { endAt, totalMs: frame.mute.totalMs };
    }
  } else {
    mute = null;
  }
  let result = prev.result;
  if (frame.result) {
    if (!result || result.id !== frame.result.id) {
      result = { id: frame.result.id, at: receivedAt - frame.result.ageMs, result: frame.result };
    }
  } else {
    result = null;
  }
  return { spin, lastSpin: frame.spin ?? prev.lastSpin, mute, result };
}

/** "0:45", "1:30", "12:05" — the countdown clock (rounded up, so it never reads 0:00 while still muted). */
export function formatMuteClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
