"use client";

import { useMemo, useRef } from "react";
import { LUCKY_CARD_GEOMETRY } from "../../geometry/grid";
import { LUCKY_EASING, type LuckyCardsTopCardPlan } from "../../timeline";
import { Attribution, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { ResultPlate, luckyPlateTitle, luckyPlateTopAbove, luckyWinnerItem } from "../ResultPlate";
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
import { type LuckyPilePose, luckyCutFrames, luckyPilePoses, luckyPose } from "./pile";

/**
 * Cards `topcard` ("Top Card", §S3): a face-down pile fades in and cuts 3 times (identical backs), the top
 * card slides off the pile while the rest sink away, a soft aura builds once behind it and holds, then one
 * `rotateY` flip shows `play.winnerId`'s face and the nameplate fades in. The simplest, fastest design (best
 * for bursts); only the winner is shown, so the odds chip carries the honesty.
 */

const CARD = LUCKY_CARD_GEOMETRY.topcard;
const CENTER_X = LUCKY_CARD_GEOMETRY.stageCenterX;
/** The presented card's centre: a little above the stage centre, leaving room for the nameplate. */
const CENTER_Y = 470;
/** Visual pile depth (the deck is one card; the pile is scenery). */
const PILE_CARDS = 6;
/** Where the pile rests relative to the presented card, and how the card is presented. */
const PILE_REST = { x: 0, y: 34, scale: 0.92 };
const PRESENT = { x: 0, y: -8, rotate: 0, scale: 1 };
const LIFT = { x: 0, y: -16, rotate: 0, scale: 1.05 };

export function CardsTopCard(props: LuckyDesignProps) {
  return props.plan.design === "topcard" ? <CardsTopCardStage {...props} plan={props.plan} /> : null;
}

function CardsTopCardStage(props: LuckyDesignProps & { plan: LuckyCardsTopCardPlan }) {
  const { play, plan, theme, startedAtMs, preempted, sound, onDone } = props;
  const tc = plan.topcard;
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const pileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const flipRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);

  const poses = useMemo(() => luckyPilePoses(PILE_CARDS, plan.seed, PILE_REST), [plan.seed]);

  const tracks = useMemo<LuckyTrack[]>(() => {
    const tracks: LuckyTrack[] = [{ target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) }];
    const slideEnd = tc.slideStartMs + tc.slideMs;
    const flipMid = tc.flipStartMs + tc.flipMs / 2;
    poses.forEach((rest, index) => {
      const cut = luckyCutFrames({
        rest,
        packet: index < PILE_CARDS / 2 ? "top" : "bottom",
        startMs: tc.cutStartMs,
        passMs: tc.cutPassMs,
        passes: tc.cutPasses,
      });
      const frames: LuckyFrame[] =
        index === 0
          ? [
              { at: 0, transform: luckyPose(rest), opacity: 1 },
              ...cut,
              { at: tc.slideStartMs, transform: luckyPose(rest), opacity: 1, easing: tc.slideEasing },
              { at: slideEnd, transform: luckyPose(PRESENT), opacity: 1 },
              { at: tc.flipStartMs, transform: luckyPose(PRESENT), opacity: 1, easing: LUCKY_EASING.standard },
              { at: flipMid, transform: luckyPose(LIFT), opacity: 1, easing: LUCKY_EASING.standard },
              { at: plan.landMs, transform: luckyPose(PRESENT), opacity: 1 },
            ]
          : [
              { at: 0, transform: luckyPose(rest), opacity: 1 },
              ...cut,
              { at: tc.slideStartMs, transform: luckyPose(rest), opacity: 1, easing: LUCKY_EASING.fade },
              { at: tc.auraStartMs + tc.auraMs, transform: luckyPose(sunk(rest)), opacity: 0 },
            ];
      tracks.push({ target: () => pileRefs.current[index] ?? null, frames });
    });
    tracks.push({
      target: () => flipRef.current,
      frames: [
        { at: tc.flipStartMs, transform: flipTransform(180), easing: LUCKY_EASING.standard },
        { at: plan.landMs, transform: flipTransform(0) },
      ],
    });
    tracks.push({ target: luckyRefTarget(auraRef), frames: luckyFadeFrames(tc.auraStartMs, tc.auraMs) });
    tracks.push({ target: luckyRefTarget(titleRef), frames: luckyRevealFrames(tc.nameplateStartMs, tc.nameplateMs) });
    tracks.push({ target: luckyRefTarget(plateRef), frames: luckyRevealFrames(tc.nameplateStartMs, tc.nameplateMs) });
    return tracks;
  }, [plan, tc, poses]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const title = luckyPlateTitle(play);
  const winner = luckyWinnerItem(play);
  const halfH = (CARD.height * PRESENT.scale) / 2;

  return (
    <div className="lucky-design lucky-design--topcard" ref={rootRef}>
      <div
        className="lucky-aura lucky-glow"
        ref={auraRef}
        style={{ left: CENTER_X - 360, top: CENTER_Y - 400, width: 720, height: 800 }}
      />
      {/* Bottom of the pile first, so the top card (index 0) paints last. */}
      {poses
        .map((_, index) => index)
        .reverse()
        .map((index) => (
          <div
            key={`pile-${index}`}
            className="lucky-card lucky-card--topcard"
            ref={(element) => {
              pileRefs.current[index] = element;
            }}
            style={{
              left: CENTER_X - CARD.width / 2,
              top: CENTER_Y - CARD.height / 2,
              width: CARD.width,
              height: CARD.height,
            }}
          >
            {index === 0 && winner ? (
              <FlipCard
                item={winner}
                variant="topcard"
                showOdds={play.style.showOdds}
                theme={theme}
                focalPx={luckyFacesFocalPx([winner], "topcard", play.style.showOdds)}
                flipRef={(element) => {
                  flipRef.current = element;
                }}
              />
            ) : (
              <CardBack theme={theme} />
            )}
          </div>
        ))}
      {title ? (
        <div className="lucky-anchor" style={{ top: CENTER_Y + PRESENT.y - halfH - 96 }}>
          <div className="lucky-title" ref={titleRef}>
            {title}
          </div>
        </div>
      ) : null}
      {/* The card shows its own odds chip, so the plate does not repeat it. */}
      <ResultPlate
        play={play}
        top={luckyPlateTopAbove(play, CENTER_Y + PRESENT.y + halfH + 48)}
        withOdds={false}
        glyph={theme.emblem.glyph}
        plateRef={plateRef}
      />
      <Attribution play={play} bottom={stack.byBottom} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}

/** A pile card sinking away while the top card is presented. */
function sunk(rest: LuckyPilePose): LuckyPilePose {
  return { ...rest, y: rest.y + 70, scale: rest.scale * 0.94 };
}

function flipTransform(deg: number): string {
  return `perspective(1400px) rotateY(${deg}deg)`;
}
