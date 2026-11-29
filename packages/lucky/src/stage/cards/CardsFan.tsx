"use client";

import { useMemo, useRef } from "react";
import { LUCKY_FAN_GEOMETRY } from "../../geometry/fan";
import { LUCKY_CARD_GEOMETRY } from "../../geometry/grid";
import { LUCKY_EASING, LUCKY_TIMING, type LuckyCardsFanPlan } from "../../timeline";
import { Attribution, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { ResultPlate, luckyPlateTitle, luckyWinnerItem } from "../ResultPlate";
import { type LuckyFrame, luckyPlayClock } from "../clock";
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
import { CardBack, FlipCard, luckyFacesFocalPx } from "./CardFace";
import { luckySpotlightPlateTop, luckySpotlightRevealY } from "./CardsSpotlight";
import { type LuckyPilePose, luckyPilePoses, luckyPose } from "./pile";

/**
 * Cards `fan`: a face-down pile opens into a hand on an arc, a pendulum pip above the hand swings across it
 * (one rotate animation on the hand's own pivot, each swing shorter) and settles over `play.winnerId`'s card,
 * which rises out of the hand. At the reveal a face-down copy of that card, drawn above the hand at the same
 * pose (pixel-identical, so the hand-over is invisible), glides to the centre at 1.3× and flips face-up while
 * the rest of the hand fades and drops; the title and the result plate follow. Until the reveal every card
 * keeps its place in the hand's stacking order, so nothing tells a sharp viewer which card it will be.
 *
 * Reduced motion: no opening or sweep. The hand rests open; the pip fades in already over the winner just
 * before it rises, so only the reveal moves.
 */

const F = LUCKY_FAN_GEOMETRY;
const CARD = LUCKY_CARD_GEOMETRY.spotlight;
const WINNER_SCALE = LUCKY_CARD_GEOMETRY.winnerScale;
const PIVOT_Y = F.restY + F.pivotRadius;
const PIP_SIZE = 46;
const REDUCED_FADE_MS = 320;

export function CardsFan(props: LuckyDesignProps) {
  return props.plan.design === "fan" ? <CardsFanStage {...props} plan={props.plan} /> : null;
}

function CardsFanStage(props: LuckyDesignProps & { plan: LuckyCardsFanPlan }) {
  const { play, plan, theme, startedAtMs, reducedEffects, preempted, sound, onDone } = props;
  const fan = plan.fan;
  const slots = fan.slots;
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const winnerRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<HTMLDivElement | null>(null);
  const pipRef = useRef<HTMLDivElement>(null);
  const pipWinRef = useRef<HTMLSpanElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);

  const poses = useMemo(() => luckyPilePoses(slots.length, plan.seed), [slots.length, plan.seed]);
  const revealY = luckySpotlightRevealY(play);

  const tracks = useMemo<LuckyTrack[]>(() => {
    const tracks: LuckyTrack[] = [{ target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) }];
    const reveal = fan.revealStartMs;
    const settleEnd = fan.settleStartMs + fan.settleMs;
    slots.forEach((slot, index) => {
      const pile = poses[index] as LuckyPilePose;
      const open = { x: slot.x, y: slot.y, rotate: slot.angleDeg };
      const leaveMs = fan.openStartMs + index * fan.openStaggerMs;
      const isWinner = index === fan.winnerSlot;
      const frames: LuckyFrame[] = reducedEffects
        ? [{ at: 0, transform: luckyPose(open), opacity: 1 }]
        : [
            { at: 0, transform: luckyPose(pile), opacity: 1 },
            { at: leaveMs, transform: luckyPose(pile), opacity: 1, easing: fan.openEasing },
            { at: leaveMs + fan.openMs, transform: luckyPose(open), opacity: 1 },
          ];
      if (isWinner) {
        frames.push(
          { at: fan.settleStartMs, transform: luckyPose(open), opacity: 1, easing: LUCKY_EASING.standard },
          { at: settleEnd, transform: luckyPose(lifted(slot)), opacity: 1 },
          // Handed over to the reveal copy in the same frame (two keyframes at one time: a step).
          { at: reveal, transform: luckyPose(lifted(slot)), opacity: 1 },
          { at: reveal, transform: luckyPose(lifted(slot)), opacity: 0 },
        );
      } else {
        const drop = { ...open, y: open.y + 60, scale: 0.94 };
        frames.push(
          { at: reveal, transform: luckyPose(open), opacity: 1, easing: LUCKY_EASING.fade },
          { at: reveal + fan.revealMs * 0.7, transform: luckyPose(drop), opacity: 0 },
        );
      }
      tracks.push({ target: () => cardRefs.current[index] ?? null, frames });
    });

    const winnerSlot = slots[fan.winnerSlot];
    if (winnerSlot) {
      const from = luckyPose(lifted(winnerSlot));
      const to = luckyPose({ x: 0, y: revealY - F.restY, rotate: 0, scale: WINNER_SCALE });
      tracks.push({
        target: luckyRefTarget(winnerRef),
        frames: [
          { at: 0, transform: from, opacity: 0 },
          { at: reveal, transform: from, opacity: 0 },
          { at: reveal, transform: from, opacity: 1, easing: LUCKY_EASING.standard },
          { at: reveal + fan.revealMs, transform: to, opacity: 1 },
        ],
      });
      tracks.push({
        target: () => flipRef.current,
        frames: [
          { at: reveal + fan.revealMs * 0.15, transform: flipTransform(180), easing: LUCKY_EASING.standard },
          { at: reveal + fan.revealMs, transform: flipTransform(0) },
        ],
      });

      const pipAt = (deg: number) => `rotate(${Math.round(deg * 1000) / 1000}deg)`;
      const pip: LuckyFrame[] = [];
      if (reducedEffects || fan.pendulum.length === 0) {
        pip.push(
          { at: 0, transform: pipAt(winnerSlot.angleDeg), opacity: 0 },
          {
            at: fan.settleStartMs - REDUCED_FADE_MS,
            transform: pipAt(winnerSlot.angleDeg),
            opacity: 0,
            easing: LUCKY_EASING.fade,
          },
          { at: fan.settleStartMs, transform: pipAt(winnerSlot.angleDeg), opacity: 1 },
        );
      } else {
        const first = fan.pendulum[0] as { deg: number };
        pip.push(
          { at: 0, transform: pipAt(first.deg), opacity: 0 },
          { at: fan.sweepStartMs - 240, transform: pipAt(first.deg), opacity: 0, easing: LUCKY_EASING.fade },
          { at: fan.sweepStartMs, transform: pipAt(first.deg), opacity: 1 },
          ...fan.pendulum.map((sample) => ({
            at: fan.sweepStartMs + sample.offset * fan.sweepMs,
            transform: pipAt(sample.deg),
            opacity: 1,
          })),
        );
      }
      pip.push(
        { at: reveal, transform: pipAt(winnerSlot.angleDeg), opacity: 1, easing: LUCKY_EASING.fade },
        { at: reveal + LUCKY_TIMING.plateMs, transform: pipAt(winnerSlot.angleDeg), opacity: 0 },
      );
      tracks.push({ target: luckyRefTarget(pipRef), frames: pip });
    }
    tracks.push({ target: luckyRefTarget(pipWinRef), frames: luckyFadeFrames(fan.settleStartMs, fan.settleMs) });
    tracks.push({ target: luckyRefTarget(auraRef), frames: luckyFadeFrames(reveal, fan.revealMs) });
    tracks.push({ target: luckyRefTarget(titleRef), frames: luckyRevealFrames(reveal + 250) });
    tracks.push({ target: luckyRefTarget(plateRef), frames: luckyRevealFrames(reveal + LUCKY_TIMING.plateMs) });
    return tracks;
  }, [plan, fan, slots, poses, revealY, reducedEffects]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const title = luckyPlateTitle(play);
  const winner = luckyWinnerItem(play);
  const cardBox = {
    left: F.restX - CARD.width / 2,
    top: F.restY - CARD.height / 2,
    width: CARD.width,
    height: CARD.height,
  };

  return (
    <div className="lucky-design lucky-design--fan" ref={rootRef}>
      <div
        className="lucky-aura lucky-glow"
        ref={auraRef}
        style={{ left: F.restX - 400, top: revealY - 440, width: 800, height: 880 }}
      />
      {slots.map((slot, index) => (
        <div
          key={`fan-${slot.slot}`}
          className="lucky-card"
          ref={(element) => {
            cardRefs.current[index] = element;
          }}
          style={{ ...cardBox, zIndex: 10 + index }}
        >
          <CardBack theme={theme} />
        </div>
      ))}
      <div className="lucky-fan__arm" ref={pipRef} style={{ transformOrigin: `${F.restX}px ${PIVOT_Y}px` }}>
        <div
          className="lucky-fan__pip"
          style={{ left: F.restX - PIP_SIZE / 2, top: PIVOT_Y - F.pipRadius - PIP_SIZE / 2 }}
        >
          <span className="lucky-fan__beam lucky-glow" />
          <span className="lucky-fan__gem" />
          <span className="lucky-fan__gem lucky-fan__gem--win" ref={pipWinRef} />
        </div>
      </div>
      {winner ? (
        <div className="lucky-card lucky-card--winner" ref={winnerRef} style={{ ...cardBox, zIndex: 40, opacity: 0 }}>
          <FlipCard
            item={winner}
            variant="spotlight"
            showOdds={play.style.showOdds}
            theme={theme}
            focalPx={luckyFacesFocalPx([winner], "spotlight", play.style.showOdds)}
            flipRef={(element) => {
              flipRef.current = element;
            }}
          />
        </div>
      ) : null}
      {title ? (
        <div className="lucky-anchor" style={{ top: revealY - (CARD.height * WINNER_SCALE) / 2 - 104 }}>
          <div className="lucky-title" ref={titleRef}>
            {title}
          </div>
        </div>
      ) : null}
      {/* The winner card shows its own odds chip, so the plate does not repeat it. */}
      <ResultPlate
        play={play}
        top={luckySpotlightPlateTop(revealY)}
        withOdds={false}
        glyph={theme.emblem.glyph}
        plateRef={plateRef}
      />
      <Attribution play={play} bottom={stack.byBottom} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}

/** A hand card risen out of the hand along its own axis. */
function lifted(slot: { x: number; y: number; angleDeg: number }): LuckyPilePose {
  const rad = (slot.angleDeg * Math.PI) / 180;
  return {
    x: slot.x + F.liftPx * Math.sin(rad),
    y: slot.y - F.liftPx * Math.cos(rad),
    rotate: slot.angleDeg,
    scale: 1,
  };
}

function flipTransform(deg: number): string {
  return `perspective(1400px) rotateY(${deg}deg)`;
}
