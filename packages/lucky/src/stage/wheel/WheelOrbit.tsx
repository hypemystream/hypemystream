"use client";

import { useMemo, useRef } from "react";
import {
  LUCKY_ORBIT_GEOMETRY,
  fitOrbitHubLabel,
  fitOrbitLabel,
  orbitChipSize,
  orbitChips,
  orbitHubSize,
} from "../../geometry/orbit";
import { LUCKY_EASING, LUCKY_TIMING, type LuckyWheelOrbitPlan } from "../../timeline";
import { Attribution, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { luckyPlateTitle, luckyWinnerItem } from "../ResultPlate";
import { type LuckyFrame, luckyPlayClock } from "../clock";
import { LuckyMedallion } from "../emblems";
import { useLuckySound } from "../sound";
import {
  type LuckyTrack,
  luckyFadeFrames,
  luckyRefTarget,
  luckyRevealFrames,
  luckyRootFrames,
  useLuckyLifecycle,
  useLuckyTracks,
} from "../useWaapi";

/**
 * Wheel `orbit`: every event on a round chip in a ring around a hub. The chips never move: ONE highlighter
 * ring orbits the hub on ONE ease-out-cubic `rotate` animation, laps the ring and stops square on
 * `play.winnerId`'s chip.
 * - Settle: the other chips dim to 0.4, the ring cross-fades to the win colour and the winning chip's own win
 *   frame fades in; the hub swaps its emblem for the result (the winner's name, and its odds when shown).
 * - Nothing changes brightness while it orbits (a constant-brightness ring over static chips).
 * - Reduced motion: no orbit. The ring waits hidden on the winner and fades in just before the land moment.
 */

const G = LUCKY_ORBIT_GEOMETRY;
const REDUCED_FADE_MS = 320;
/** The hub's idle emblem. */
const HUB_EMBLEM_PX = 150;

export function WheelOrbit(props: LuckyDesignProps) {
  return props.plan.design === "orbit" ? <WheelOrbitStage {...props} plan={props.plan} /> : null;
}

function WheelOrbitStage(props: LuckyDesignProps & { plan: LuckyWheelOrbitPlan }) {
  const { play, plan, theme, startedAtMs, reducedEffects, preempted, sound, onDone } = props;
  const o = plan.orbit;
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const armRef = useRef<HTMLDivElement>(null);
  const ringBaseRef = useRef<HTMLSpanElement>(null);
  const ringWinRef = useRef<HTMLSpanElement>(null);
  const chipRefs = useRef<(HTMLDivElement | null)[]>([]);
  const oddsRefs = useRef<(HTMLDivElement | null)[]>([]);
  const winFrameRef = useRef<HTMLSpanElement>(null);
  const emblemRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const count = play.items.length;
  const chips = useMemo(() => orbitChips(count), [count]);
  const chipSize = orbitChipSize(count);
  const hubSize = orbitHubSize(count);
  const ringSize = chipSize + G.ringPad * 2;
  const winner = luckyWinnerItem(play);
  const winnerChip = chips[o.winnerIndex];
  const showOdds = play.style.showOdds;

  const tracks = useMemo<LuckyTrack[]>(() => {
    const arm: LuckyFrame[] = reducedEffects
      ? [
          { at: 0, transform: `rotate(${o.endDeg}deg)`, opacity: 0 },
          {
            at: plan.landMs - REDUCED_FADE_MS,
            transform: `rotate(${o.endDeg}deg)`,
            opacity: 0,
            easing: LUCKY_EASING.fade,
          },
          { at: plan.landMs, transform: `rotate(${o.endDeg}deg)`, opacity: 1 },
        ]
      : [
          { at: 0, transform: `rotate(${o.startDeg}deg)`, opacity: 0, easing: LUCKY_EASING.fade },
          { at: o.spinStartMs, transform: `rotate(${o.startDeg}deg)`, opacity: 1, easing: o.easing },
          { at: o.spinStartMs + o.spinMs, transform: `rotate(${o.endDeg}deg)`, opacity: 1 },
        ];
    const tracks: LuckyTrack[] = [
      { target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) },
      { target: luckyRefTarget(armRef), frames: arm },
      { target: luckyRefTarget(ringBaseRef), frames: luckyFadeFrames(plan.landMs, o.settleMs, 1, 0) },
      { target: luckyRefTarget(ringWinRef), frames: luckyFadeFrames(plan.landMs, o.settleMs) },
      { target: luckyRefTarget(winFrameRef), frames: luckyFadeFrames(plan.landMs, o.settleMs) },
      { target: luckyRefTarget(emblemRef), frames: luckyFadeFrames(plan.landMs, LUCKY_TIMING.plateDelayMs, 1, 0) },
      { target: luckyRefTarget(resultRef), frames: luckyRevealFrames(plan.landMs + LUCKY_TIMING.plateDelayMs) },
    ];
    chips.forEach((chip, index) => {
      if (index === o.winnerIndex) return;
      tracks.push({
        target: () => chipRefs.current[index] ?? null,
        frames: luckyFadeFrames(plan.landMs, o.settleMs, 1, 0.4),
      });
      tracks.push({
        target: () => oddsRefs.current[index] ?? null,
        frames: luckyFadeFrames(plan.landMs, o.settleMs, 1, 0.4),
      });
    });
    return tracks;
  }, [plan, o, chips, reducedEffects]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const title = luckyPlateTitle(play);
  const hubLabel = fitOrbitHubLabel(winner?.label ?? "", count);
  const hubOdds = showOdds && winner?.oddsLabel ? winner.oddsLabel : null;

  return (
    <div className="lucky-design lucky-design--orbit" ref={rootRef}>
      <div
        className="lucky-orbit__halo"
        style={{
          left: G.centerX - G.radius - chipSize / 2 - 24,
          top: G.centerY - G.radius - chipSize / 2 - 24,
          width: (G.radius + chipSize / 2 + 24) * 2,
          height: (G.radius + chipSize / 2 + 24) * 2,
        }}
      />
      <div
        className="lucky-orbit__hub"
        style={{ left: G.centerX - hubSize / 2, top: G.centerY - hubSize / 2, width: hubSize, height: hubSize }}
      >
        <div className="lucky-orbit__hub-idle" ref={emblemRef}>
          {title ? <div className="lucky-orbit__hub-title">{title}</div> : null}
          <LuckyMedallion label="" glyph={theme.emblem.glyph} size={HUB_EMBLEM_PX} />
        </div>
        <div className="lucky-orbit__hub-result" ref={resultRef}>
          {title ? <div className="lucky-orbit__hub-title">{title}</div> : null}
          {hubLabel.hidden ? null : (
            <div className="lucky-orbit__hub-label" style={{ fontSize: `${hubLabel.fontPx}px` }}>
              {hubLabel.text}
            </div>
          )}
          {hubOdds ? <div className="lucky-orbit__hub-odds">{hubOdds}</div> : null}
        </div>
      </div>
      {play.items.map((item, index) => {
        const chip = chips[index];
        if (!chip) return null;
        const label = fitOrbitLabel(item.label, count);
        return (
          <div
            key={item.id}
            className="lucky-orbit__chip"
            ref={(element) => {
              chipRefs.current[index] = element;
            }}
            style={{
              left: chip.x - chipSize / 2,
              top: chip.y - chipSize / 2,
              width: chipSize,
              height: chipSize,
            }}
          >
            <div className="lucky-orbit__disc">
              <span className="lucky-face__sheen" />
              {label.hidden ? null : (
                <span className="lucky-orbit__label" style={{ fontSize: `${label.fontPx}px` }}>
                  {label.text}
                </span>
              )}
            </div>
            {index === o.winnerIndex ? <span className="lucky-orbit__chip-win" ref={winFrameRef} /> : null}
          </div>
        );
      })}
      {winnerChip ? (
        <div
          className="lucky-orbit__arm"
          ref={armRef}
          style={{ transform: `rotate(${reducedEffects ? o.endDeg : o.startDeg}deg)` }}
        >
          <span className="lucky-orbit__notch" style={{ left: G.centerX - 18, top: G.centerY - hubSize / 2 - 30 }} />
          <span
            className="lucky-orbit__ring"
            style={{
              left: G.centerX - ringSize / 2,
              top: G.centerY - G.radius - ringSize / 2,
              width: ringSize,
              height: ringSize,
            }}
          >
            <span className="lucky-orbit__ring-glow lucky-glow" />
            <span className="lucky-orbit__ring-line" ref={ringBaseRef} />
            <span className="lucky-orbit__ring-line lucky-orbit__ring-line--win" ref={ringWinRef} />
          </span>
        </div>
      ) : null}
      {/* The odds chips ride above the orbiting ring, so it never hides a chance. */}
      {showOdds
        ? play.items.map((item, index) => {
            const chip = chips[index];
            if (!chip || !item.oddsLabel) return null;
            return (
              <div
                key={`odds-${item.id}`}
                className="lucky-orbit__odds-anchor"
                ref={(element) => {
                  oddsRefs.current[index] = element;
                }}
                style={{ left: chip.x - chipSize / 2, top: chip.y + chipSize / 2 - 22, width: chipSize }}
              >
                <span className="lucky-orbit__odds">{item.oddsLabel}</span>
              </div>
            );
          })
        : null}
      <Attribution play={play} bottom={stack.byBottom} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}
