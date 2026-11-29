"use client";

import { useMemo, useRef } from "react";
import { LUCKY_CARD_GEOMETRY } from "../../geometry/grid";
import { LUCKY_EASING, LUCKY_TIMING, type LuckyCardsSpotlightPlan } from "../../timeline";
import { Attribution, UpNext, luckyBottomStack } from "../Attribution";
import type { LuckyDesignProps } from "../LuckyStage";
import { ResultPlate, luckyPlateTitle, luckyPlateTopAbove } from "../ResultPlate";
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
import { CardFace, FlipCard, luckyFacesLayout } from "./CardFace";
import { type LuckyPilePose, luckyCutFrames, luckyPilePoses, luckyPose } from "./pile";

/**
 * Cards `spotlight` (§S3, the owner's Card-Game flow made photosafe, §S6):
 * - a face-down pile (identical backs) fades in and cuts 3 times: eased packet passes, never a face swap;
 * - the deal: each card flies to its grid slot on the owner's spring curve (position only) and flips face-up
 *   mid-flight with one rotateY;
 * - ONE selector frame of constant brightness glides card to card along the planner's closed loop, slowing,
 *   and lands on `play.winnerId`'s slot (N ≤ 2: it just fades onto the winner). Cards under it never change;
 * - settle: one 1 → 1.06 → 1 ease, the frame cross-fades to the win colour and its glow ramps up once;
 * - reveal: the others fade and drop while the winner glides to the centre at 1.3× in its frame, a soft
 *   aura fades in behind it, then the "Picked Card!" title and the result plate.
 *
 * Until the reveal every card stacks in deal order (the next card to leave is on top), the winner included:
 * raising the winner earlier would keep it on top of the pile while the others are dealt from under it,
 * which tells a sharp viewer its slot. At the reveal a face-up copy of the winner, drawn above the grid,
 * takes over at the same position (pixel-identical, so the hand-over is invisible) and makes the glide.
 */

const CG = LUCKY_CARD_GEOMETRY;
const CARD = CG.spotlight;
const CENTER_X = CG.stageCenterX;
const CENTER_Y = CG.stageCenterY;
/**
 * Where the winner settles by default: centred, a little above the stage centre so the plate, the pill and
 * "Next up" fit under the 1.3× card. A play whose plate would not fit lifts it (luckySpotlightRevealY).
 */
const REVEAL_Y = CENTER_Y - 40;
/** The gap between the 1.3× winner and the plate under it. */
const PLATE_GAP = 46;
/** The selector frame's margin around a card. */
const SELECTOR_PAD = 12;
const SELECTOR_W = CARD.width + SELECTOR_PAD * 2;
const SELECTOR_H = CARD.height + SELECTOR_PAD * 2;
/** One glide per hop: eases out of a card and into the next, so it reads as stopping on each. */
const HOP_EASE = "cubic-bezier(0.45, 0, 0.4, 1)";
const SETTLE_EASE = "cubic-bezier(0.4, 0, 0.6, 1)";
/** The winner's height on stage at the reveal scale. */
const WINNER_HALF_H = (CARD.height * CG.winnerScale) / 2;

/**
 * Where this play's winner settles (its centre's y): REVEAL_Y, or higher when the plate under it (two lines of
 * a long label) would otherwise run into the attribution pill and "Next up". The whole reveal (the winner, its
 * selector frame, the aura, the title and the plate) moves up together, so its spacing never changes.
 */
export function luckySpotlightRevealY(play: Parameters<typeof luckyPlateTopAbove>[0]): number {
  return luckyPlateTopAbove(play, REVEAL_Y + WINNER_HALF_H + PLATE_GAP) - PLATE_GAP - WINNER_HALF_H;
}

/** The top of the plate under a winner settled at `revealY`. */
export function luckySpotlightPlateTop(revealY: number): number {
  return revealY + WINNER_HALF_H + PLATE_GAP;
}

export function CardsSpotlight(props: LuckyDesignProps) {
  return props.plan.design === "spotlight" ? <CardsSpotlightStage {...props} plan={props.plan} /> : null;
}

function CardsSpotlightStage(props: LuckyDesignProps & { plan: LuckyCardsSpotlightPlan }) {
  const { play, plan, theme, startedAtMs, preempted, sound, onDone } = props;
  const sp = plan.spotlight;
  const slots = sp.grid.slots;
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const flipRefs = useRef<(HTMLDivElement | null)[]>([]);
  const selectorRef = useRef<HTMLDivElement>(null);
  const selectorBaseRef = useRef<HTMLSpanElement>(null);
  const selectorWinRef = useRef<HTMLSpanElement>(null);
  const selectorGlowRef = useRef<HTMLSpanElement>(null);
  const winnerRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const byRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);

  // The pile sits at the stage centre; each card's pile pose is relative to its own grid slot.
  const poses = useMemo(() => luckyPilePoses(slots.length, plan.seed), [slots.length, plan.seed]);
  const lateChrome = sp.grid.rows >= 3;
  const revealY = luckySpotlightRevealY(play);

  const tracks = useMemo<LuckyTrack[]>(() => {
    const tracks: LuckyTrack[] = [{ target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) }];
    const revealStart = sp.revealStartMs;
    slots.forEach((slot, index) => {
      const pose = poses[index] as LuckyPilePose;
      const rest: LuckyPilePose = { ...pose, x: CENTER_X - slot.x + pose.x, y: CENTER_Y - slot.y + pose.y };
      const leaveMs = sp.dealStartMs + index * sp.dealStaggerMs;
      const arriveMs = leaveMs + sp.dealFlightMs;
      const isWinner = index === sp.winnerSlot;
      const frames: LuckyFrame[] = [
        { at: 0, transform: luckyPose(rest), opacity: 1 },
        ...luckyCutFrames({
          rest,
          packet: index < Math.ceil(slots.length / 2) ? "top" : "bottom",
          startMs: sp.cutStartMs,
          passMs: sp.cutPassMs,
          passes: sp.cutPasses,
        }),
        { at: leaveMs, transform: luckyPose(rest), opacity: 1, easing: sp.dealEasing },
        { at: arriveMs, transform: luckyPose(), opacity: 1 },
        ...(isWinner
          ? // Handed over to the reveal copy in the same frame (two keyframes at one time: a step).
            [
              { at: revealStart, transform: luckyPose(), opacity: 1 },
              { at: revealStart, transform: luckyPose(), opacity: 0 },
            ]
          : [
              { at: revealStart, transform: luckyPose(), opacity: 1, easing: LUCKY_EASING.fade },
              { at: revealStart + sp.revealOthersMs, transform: luckyPose({ y: 40, scale: 0.9 }), opacity: 0 },
            ]),
      ];
      tracks.push({ target: () => cardRefs.current[index] ?? null, frames });
      tracks.push({
        target: () => flipRefs.current[index] ?? null,
        frames: [
          { at: leaveMs + sp.dealFlightMs * 0.15, transform: flipTransform(180), easing: LUCKY_EASING.standard },
          { at: leaveMs + sp.dealFlightMs * 0.85, transform: flipTransform(0) },
        ],
      });
    });

    // The reveal copy: hidden until the hand-over, then the FLIP to the centre at 1.3×.
    const winnerAt = slots[sp.winnerSlot];
    if (winnerAt) {
      tracks.push({
        target: luckyRefTarget(winnerRef),
        frames: [
          { at: 0, transform: luckyPose(), opacity: 0 },
          { at: revealStart, transform: luckyPose(), opacity: 0 },
          { at: revealStart, transform: luckyPose(), opacity: 1, easing: LUCKY_EASING.standard },
          {
            at: revealStart + sp.revealWinnerMs,
            transform: luckyPose({ x: CENTER_X - winnerAt.x, y: revealY - winnerAt.y, scale: CG.winnerScale }),
            opacity: 1,
          },
        ],
      });
    }
    tracks.push({ target: luckyRefTarget(selectorRef), frames: selectorFrames(plan, revealY) });
    tracks.push({
      target: luckyRefTarget(selectorBaseRef),
      frames: luckyFadeFrames(sp.settleStartMs, sp.settleMs, 1, 0),
    });
    tracks.push({ target: luckyRefTarget(selectorWinRef), frames: luckyFadeFrames(sp.settleStartMs, sp.settleMs) });
    tracks.push({
      target: luckyRefTarget(selectorGlowRef),
      frames: luckyFadeFrames(sp.settleStartMs, sp.settleMs, 0.6, 1),
    });
    tracks.push({ target: luckyRefTarget(auraRef), frames: luckyFadeFrames(sp.revealStartMs, sp.revealWinnerMs) });
    const chromeAt = sp.revealStartMs + LUCKY_TIMING.plateMs;
    tracks.push({ target: luckyRefTarget(titleRef), frames: luckyRevealFrames(sp.revealStartMs + 250) });
    tracks.push({ target: luckyRefTarget(plateRef), frames: luckyRevealFrames(chromeAt) });
    if (lateChrome) {
      tracks.push({ target: luckyRefTarget(byRef), frames: luckyFadeFrames(chromeAt, LUCKY_TIMING.plateMs) });
      tracks.push({ target: luckyRefTarget(nextRef), frames: luckyFadeFrames(chromeAt, LUCKY_TIMING.plateMs) });
    }
    return tracks;
  }, [plan, sp, slots, poses, lateChrome, revealY]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const title = luckyPlateTitle(play);
  const deck = play.items.slice(0, slots.length);
  // One face layout for the whole grid, the reveal copy included: the focal points line up across the grid
  // and the hand-over stays invisible.
  const layout = luckyFacesLayout(deck, "spotlight", play.style.showOdds);
  const winner = deck[sp.winnerSlot];
  const winnerSlot = slots[sp.winnerSlot];

  return (
    <div className="lucky-design lucky-design--spotlight" ref={rootRef}>
      <div
        className="lucky-aura lucky-glow"
        ref={auraRef}
        style={{ left: CENTER_X - 400, top: revealY - 440, width: 800, height: 880 }}
      />
      {deck.map((item, index) => {
        const slot = slots[index];
        if (!slot) return null;
        return (
          <div
            key={item.id}
            className="lucky-card"
            ref={(element) => {
              cardRefs.current[index] = element;
            }}
            style={{
              left: slot.x - CARD.width / 2,
              top: slot.y - CARD.height / 2,
              width: CARD.width,
              height: CARD.height,
              zIndex: 10 + slots.length - index,
            }}
          >
            <FlipCard
              item={item}
              variant="spotlight"
              showOdds={play.style.showOdds}
              theme={theme}
              focalPx={layout.focalPx}
              captionPx={layout.captionPx}
              flipRef={(element) => {
                flipRefs.current[index] = element;
              }}
            />
          </div>
        );
      })}
      {winner && winnerSlot ? (
        <div
          className="lucky-card lucky-card--winner"
          ref={winnerRef}
          style={{
            left: winnerSlot.x - CARD.width / 2,
            top: winnerSlot.y - CARD.height / 2,
            width: CARD.width,
            height: CARD.height,
            zIndex: 40,
            opacity: 0,
          }}
        >
          <CardFace
            item={winner}
            variant="spotlight"
            showOdds={play.style.showOdds}
            glyph={theme.emblem.glyph}
            focalPx={layout.focalPx}
            captionPx={layout.captionPx}
          />
        </div>
      ) : null}
      <div className="lucky-selector" ref={selectorRef} style={{ width: SELECTOR_W, height: SELECTOR_H }}>
        <span className="lucky-selector__glow lucky-glow" ref={selectorGlowRef} />
        <span className="lucky-selector__frame" ref={selectorBaseRef} />
        <span className="lucky-selector__frame lucky-selector__frame--win" ref={selectorWinRef} />
      </div>
      {title ? (
        <div className="lucky-anchor" style={{ top: revealY - WINNER_HALF_H - 104 }}>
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
      <Attribution play={play} bottom={stack.byBottom} pillRef={byRef} />
      <UpNext play={play} bottom={stack.nextBottom} lineRef={nextRef} />
    </div>
  );
}

function flipTransform(deg: number): string {
  return `perspective(1400px) rotateY(${deg}deg)`;
}

/** The selector's single track: fade in, glide hop to hop, settle, then ride the winner to the centre. */
function selectorFrames(plan: LuckyCardsSpotlightPlan, revealY: number): LuckyFrame[] {
  const sp = plan.spotlight;
  const at = (slot: number, scale = 1) => {
    const center = sp.grid.slots[slot] ?? { x: CENTER_X, y: CENTER_Y };
    return selectorPose(center.x, center.y, scale);
  };
  const frames: LuckyFrame[] = [];
  if (sp.hops.length > 0) {
    frames.push({ at: sp.selectStartMs - 220, transform: at(sp.startSlot), opacity: 0, easing: LUCKY_EASING.fade });
    frames.push({ at: sp.selectStartMs, transform: at(sp.startSlot), opacity: 1, easing: HOP_EASE });
    for (const hop of sp.hops) frames.push({ at: hop.atMs, transform: at(hop.slot), opacity: 1, easing: HOP_EASE });
    frames.push({ at: sp.settleStartMs, transform: at(sp.winnerSlot), opacity: 1, easing: SETTLE_EASE });
  } else {
    // N ≤ 2: no hops. The frame fades onto the winner during the settle.
    frames.push({ at: sp.settleStartMs, transform: at(sp.winnerSlot), opacity: 0, easing: SETTLE_EASE });
  }
  const half = sp.settleStartMs + sp.settleMs / 2;
  frames.push({ at: half, transform: at(sp.winnerSlot, 1.06), opacity: 1, easing: SETTLE_EASE });
  frames.push({ at: plan.landMs, transform: at(sp.winnerSlot), opacity: 1 });
  frames.push({ at: sp.revealStartMs, transform: at(sp.winnerSlot), opacity: 1, easing: LUCKY_EASING.standard });
  frames.push({
    at: sp.revealStartMs + sp.revealWinnerMs,
    transform: selectorPose(CENTER_X, revealY, CG.winnerScale),
    opacity: 1,
  });
  return frames;
}

function selectorPose(x: number, y: number, scale: number): string {
  return `translate(${x - SELECTOR_W / 2}px, ${y - SELECTOR_H / 2}px) scale(${scale})`;
}
