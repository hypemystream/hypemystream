"use client";

import { useMemo, useRef } from "react";
import { LUCKY_TILES_GEOMETRY } from "../../geometry/tiles";
import { LUCKY_EASING, LUCKY_TIMING, type LuckyCardsTilesPlan } from "../../timeline";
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
import { FlipCard, luckyFacesLayout } from "./CardFace";
import { luckyPose } from "./pile";

/**
 * Cards `tiles` ("Mystery tiles"): a grid of identical face-down tiles changes places in eased passes (only
 * positions move; the last pass brings every tile home), the winner's tile rises with a soft aura that builds
 * once and flips face-up, then a copy of it (pixel-identical, drawn above the grid) glides to the centre at
 * 1.5× while the other tiles turn face-up and dim, as proof of what else was in play. The title and the
 * result plate follow. Tiles stack in slot order throughout, so the winner never shows by riding on top.
 *
 * Reduced motion: no shuffle. The tiles rest in place; the pick, the flip and the reveal are the motion.
 */

const T = LUCKY_TILES_GEOMETRY;
const HALF = T.size / 2;
/** The gap between the winner (at 1.5×) and the plate under it, and its preferred centre line. */
const PLATE_GAP = 40;
const PREFERRED_REVEAL_Y = T.centerY - 20;
const PICK_SCALE = 1.08;

/** Where this play's winner settles (its centre's y): lifted when a two-line plate would hit the bottom stack. */
function tilesRevealY(play: Parameters<typeof luckyPlateTopAbove>[0]): number {
  const winnerHalf = HALF * T.winnerScale;
  return luckyPlateTopAbove(play, PREFERRED_REVEAL_Y + winnerHalf + PLATE_GAP) - PLATE_GAP - winnerHalf;
}

export function CardsTiles(props: LuckyDesignProps) {
  return props.plan.design === "tiles" ? <CardsTilesStage {...props} plan={props.plan} /> : null;
}

function CardsTilesStage(props: LuckyDesignProps & { plan: LuckyCardsTilesPlan }) {
  const { play, plan, theme, startedAtMs, reducedEffects, preempted, sound, onDone } = props;
  const tl = plan.tiles;
  const slots = tl.grid.slots;
  const clock = useMemo(() => luckyPlayClock(plan, play.timeline), [plan, play.timeline]);

  const rootRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const flipRefs = useRef<(HTMLDivElement | null)[]>([]);
  const winnerRef = useRef<HTMLDivElement>(null);
  const winnerFlipRef = useRef<HTMLDivElement | null>(null);
  const pickAuraRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);

  const revealY = tilesRevealY(play);
  const winnerSlot = slots[tl.winnerSlot];

  const tracks = useMemo<LuckyTrack[]>(() => {
    const tracks: LuckyTrack[] = [{ target: luckyRefTarget(rootRef), frames: luckyRootFrames(plan) }];
    const reveal = tl.revealStartMs;
    slots.forEach((slot, index) => {
      // Offsets are relative to the tile's own home slot.
      const offsetTo = (target: number) => {
        const at = slots[target] ?? slot;
        return { x: at.x - slot.x, y: at.y - slot.y };
      };
      const frames: LuckyFrame[] = [{ at: 0, transform: luckyPose(), opacity: 1 }];
      if (!reducedEffects) {
        let from = { x: 0, y: 0 };
        tl.passes.forEach((pass, p) => {
          const start = tl.shuffleStartMs + p * tl.shufflePassMs;
          const to = offsetTo(pass[index] ?? index);
          frames.push({ at: start, transform: luckyPose(from), opacity: 1, easing: tl.shuffleEasing });
          frames.push({ at: start + tl.shufflePassMs, transform: luckyPose(to), opacity: 1 });
          from = to;
        });
      }
      if (index === tl.winnerSlot) {
        frames.push(
          { at: tl.pickStartMs, transform: luckyPose(), opacity: 1, easing: LUCKY_EASING.standard },
          { at: tl.pickStartMs + tl.pickMs, transform: luckyPose({ scale: PICK_SCALE }), opacity: 1 },
          // Handed over to the reveal copy (two keyframes at one time: a step).
          { at: reveal, transform: luckyPose({ scale: PICK_SCALE }), opacity: 1 },
          { at: reveal, transform: luckyPose({ scale: PICK_SCALE }), opacity: 0 },
        );
      } else {
        frames.push(
          { at: reveal, transform: luckyPose(), opacity: 1, easing: LUCKY_EASING.fade },
          { at: reveal + tl.revealMs, transform: luckyPose({ scale: 0.94 }), opacity: T.dimOpacity },
        );
      }
      tracks.push({ target: () => tileRefs.current[index] ?? null, frames });
      // The winner flips at the flip phase; the others turn face-up during the reveal, as proof.
      const flipStart = index === tl.winnerSlot ? tl.flipStartMs : reveal + tl.revealMs * 0.1;
      const flipEnd = index === tl.winnerSlot ? tl.flipStartMs + tl.flipMs : reveal + tl.revealMs;
      tracks.push({
        target: () => flipRefs.current[index] ?? null,
        frames: [
          { at: flipStart, transform: flipTransform(180), easing: LUCKY_EASING.standard },
          { at: flipEnd, transform: flipTransform(0) },
        ],
      });
    });

    if (winnerSlot) {
      const from = luckyPose({ scale: PICK_SCALE });
      const to = luckyPose({ x: T.centerX - winnerSlot.x, y: revealY - winnerSlot.y, scale: T.winnerScale });
      tracks.push({
        target: luckyRefTarget(winnerRef),
        frames: [
          { at: 0, transform: from, opacity: 0 },
          { at: reveal, transform: from, opacity: 0 },
          { at: reveal, transform: from, opacity: 1, easing: LUCKY_EASING.standard },
          { at: reveal + tl.revealMs, transform: to, opacity: 1 },
        ],
      });
      tracks.push({ target: () => winnerFlipRef.current, frames: [{ at: 0, transform: flipTransform(0) }] });
    }
    tracks.push({
      target: luckyRefTarget(pickAuraRef),
      frames: [
        ...luckyFadeFrames(tl.pickStartMs, tl.pickMs),
        { at: reveal, opacity: 1, easing: LUCKY_EASING.fade },
        { at: reveal + LUCKY_TIMING.plateMs, opacity: 0 },
      ],
    });
    tracks.push({ target: luckyRefTarget(auraRef), frames: luckyFadeFrames(reveal, tl.revealMs) });
    tracks.push({ target: luckyRefTarget(titleRef), frames: luckyRevealFrames(reveal + 200) });
    tracks.push({ target: luckyRefTarget(plateRef), frames: luckyRevealFrames(reveal + LUCKY_TIMING.plateMs) });
    return tracks;
  }, [plan, tl, slots, winnerSlot, revealY, reducedEffects]);

  useLuckyTracks(tracks, clock, startedAtMs, plan.revealEndMs);
  useLuckyLifecycle({ rootRef, clock, startedAtMs, preempted, onDone });
  useLuckySound({ plan, clock, theme, sound, startedAtMs, preempted });

  const stack = luckyBottomStack(play);
  const title = luckyPlateTitle(play);
  const deck = play.items.slice(0, slots.length);
  const layout = luckyFacesLayout(deck, "tile", play.style.showOdds);
  const winner = deck[tl.winnerSlot];
  const winnerHalf = HALF * T.winnerScale;

  return (
    <div className="lucky-design lucky-design--tiles" ref={rootRef}>
      <div
        className="lucky-aura lucky-glow"
        ref={auraRef}
        style={{ left: T.centerX - 360, top: revealY - 380, width: 720, height: 760 }}
      />
      {winnerSlot ? (
        <div
          className="lucky-tiles__pick-aura lucky-glow"
          ref={pickAuraRef}
          style={{
            left: winnerSlot.x - HALF - 40,
            top: winnerSlot.y - HALF - 40,
            width: T.size + 80,
            height: T.size + 80,
          }}
        />
      ) : null}
      {deck.map((item, index) => {
        const slot = slots[index];
        if (!slot) return null;
        return (
          <div
            key={item.id}
            className="lucky-card lucky-card--tile"
            ref={(element) => {
              tileRefs.current[index] = element;
            }}
            style={{ left: slot.x - HALF, top: slot.y - HALF, width: T.size, height: T.size, zIndex: 10 + index }}
          >
            <FlipCard
              item={item}
              variant="tile"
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
          className="lucky-card lucky-card--tile lucky-card--winner"
          ref={winnerRef}
          style={{
            left: winnerSlot.x - HALF,
            top: winnerSlot.y - HALF,
            width: T.size,
            height: T.size,
            zIndex: 40,
            opacity: 0,
          }}
        >
          <FlipCard
            item={winner}
            variant="tile"
            showOdds={play.style.showOdds}
            theme={theme}
            focalPx={layout.focalPx}
            captionPx={layout.captionPx}
            flipRef={(element) => {
              winnerFlipRef.current = element;
            }}
          />
        </div>
      ) : null}
      {title ? (
        <div className="lucky-anchor" style={{ top: revealY - winnerHalf - 100 }}>
          <div className="lucky-title" ref={titleRef}>
            {title}
          </div>
        </div>
      ) : null}
      {/* The winning tile shows its own odds chip, so the plate does not repeat it. */}
      <ResultPlate
        play={play}
        top={revealY + winnerHalf + PLATE_GAP}
        withOdds={false}
        glyph={theme.emblem.glyph}
        plateRef={plateRef}
      />
      <Attribution play={play} bottom={stack.byBottom} />
      <UpNext play={play} bottom={stack.nextBottom} />
    </div>
  );
}

function flipTransform(deg: number): string {
  return `perspective(1200px) rotateY(${deg}deg)`;
}
