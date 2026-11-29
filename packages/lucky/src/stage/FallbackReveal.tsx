"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { fitPlateLabel } from "../geometry/wheel";
import type { LuckyPlayMessage } from "../types";
import { luckyPlateTitle, luckyWinnerItem } from "./ResultPlate";
import { LUCKY_FALLBACK_FADE, luckyElapsedMs, luckyFallbackKeyframes } from "./clock";
import { LUCKY_PREEMPT_BACKUP_MS } from "./useWaapi";

export type FallbackRevealProps = {
  play: LuckyPlayMessage;
  /** performance.now() at the play's t = 0. */
  startedAtMs: number;
  /** A newer play arrived: fade out from wherever this one is (≤ 400 ms), then onDone. */
  preempted?: boolean;
  onDone?: (playId: string) => void;
};

/**
 * The theme-less result card an unknown design or theme (version skew) renders: hidden until `landMs`, one
 * 300 ms opacity + scale fade in, hold, one 400 ms fade out ending at `durationMs`. Photosafe: a single fade
 * each way, nothing else moves.
 */
export function FallbackReveal({ play, startedAtMs, preempted = false, onDone }: FallbackRevealProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const animationRef = useRef<Animation | null>(null);
  const onDoneRef = useRef(onDone);
  const doneRef = useRef(false);
  onDoneRef.current = onDone;

  const { playId, timeline } = play;
  const { durationMs, landMs } = timeline;

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card || doneRef.current) return;
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDoneRef.current?.(playId);
    };
    const track = luckyFallbackKeyframes({ durationMs, landMs });
    const elapsed = luckyElapsedMs(startedAtMs);
    const remaining = track.durationMs - elapsed;
    if (remaining <= 0) {
      card.style.opacity = "0";
      finish();
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [setTimeout(finish, remaining)];
    if (typeof card.animate === "function") {
      const animation = card.animate(track.keyframes, { duration: track.durationMs, fill: "both" });
      animation.currentTime = elapsed;
      animationRef.current = animation;
    } else {
      // No WAAPI (jsdom, very old CEF): step the opacity at the same moments, still never a flash. A pending
      // step never re-shows a card that a pre-empt already hid.
      const show = (visible: boolean) => {
        card.style.opacity = visible && !doneRef.current ? "1" : "0";
      };
      show(elapsed >= track.visibleFromMs && elapsed < track.visibleUntilMs);
      if (elapsed < track.visibleFromMs) timers.push(setTimeout(() => show(true), track.visibleFromMs - elapsed));
      if (elapsed < track.visibleUntilMs) timers.push(setTimeout(() => show(false), track.visibleUntilMs - elapsed));
    }
    return () => {
      for (const timer of timers) clearTimeout(timer);
      animationRef.current?.cancel();
      animationRef.current = null;
    };
  }, [playId, startedAtMs, durationMs, landMs]);

  useEffect(() => {
    const card = cardRef.current;
    if (!preempted || !card || doneRef.current) return;
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDoneRef.current?.(playId);
    };
    const opacity = Number(getComputedStyle(card).opacity) || 0;
    animationRef.current?.cancel();
    animationRef.current = null;
    card.style.opacity = String(opacity);
    if (opacity <= 0 || typeof card.animate !== "function") {
      card.style.opacity = "0";
      finish();
      return;
    }
    const exit = card.animate([{ opacity }, { opacity: 0 }], {
      duration: LUCKY_FALLBACK_FADE.outMs,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    });
    exit.onfinish = finish;
    // A hidden page renders no frames, so `onfinish` could wait indefinitely: a timer backs it up.
    const backup = setTimeout(finish, LUCKY_FALLBACK_FADE.outMs + LUCKY_PREEMPT_BACKUP_MS);
    return () => {
      clearTimeout(backup);
      exit.cancel();
    };
  }, [preempted, playId]);

  const winner = luckyWinnerItem(play);
  const label = fitPlateLabel(winner?.label ?? "");
  const title = luckyPlateTitle(play);
  const attribution = play.style.showAttribution ? play.strings.attribution : null;
  const odds = play.style.showOdds ? winner?.oddsLabel : null;

  return (
    <div className="lucky-fallback">
      <div className="lucky-fallback__card" ref={cardRef}>
        {title ? <div className="lucky-fallback__title">{title}</div> : null}
        {label.hidden ? null : (
          <div className="lucky-fallback__label" style={{ fontSize: `${label.fontPx}px` }}>
            {label.text}
          </div>
        )}
        {odds ? <div className="lucky-fallback__odds">{odds}</div> : null}
        {attribution ? <div className="lucky-fallback__by">{attribution}</div> : null}
        {play.strings.upNext ? <div className="lucky-fallback__next">{play.strings.upNext}</div> : null}
      </div>
    </div>
  );
}
