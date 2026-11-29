"use client";

/**
 * @hms/stream-overlays/designs — the React designs shared by the OBS page (apps/api/app/overlay/[overlayId]) and the
 * desktop stage. React 19 is a peer dependency; nothing here imports @hms/i18n (words arrive from the streamer's own
 * template; the few fixed words are props).
 *
 * The type registry (`StreamOverlayView`) is the one place a new overlay type plugs its design component in: the OBS
 * page and the desktop previews both render through it.
 */

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { StreamOverlayFontKey, StreamOverlayType } from "../constants";
import { streamOverlayFontHref } from "../constants";
import type {
  BalloonPopLiveState,
  BalloonPopStyle,
  CoinJarLiveState,
  CoinJarStyle,
  FollowerAlertItem,
  FollowerAlertLiveState,
  FollowerAlertStyle,
  GiftRainLiveState,
  GiftRainStyle,
  GiftSpotLiveState,
  GiftSpotStyle,
  KingOfTheHillLiveState,
  KingOfTheHillStyle,
  LastViewerLiveState,
  LastViewerStyle,
  LeaderListStyle,
  LeaderLiveState,
  LeaderStyle,
  LikeGoalLiveState,
  LikeGoalStyle,
  OverlayViewer,
  StreamOverlayLiveStateMap,
  StreamOverlayStyleMap,
  StreamOverlayWords,
} from "../types";
import { type GoalIcon, LikeGoalBar, type LikeGoalBarProps } from "./LikeGoalBar";
import { type CoinJarDrop, CoinJarStage } from "./coin-jar/CoinJarStage";
import {
  FollowerAlertCard,
  FollowerAlertView,
  GiftSpot,
  type GiftSpotKind,
  type KindIcon,
  LastViewer,
  LeaderCard,
  LeaderList,
  type LeaderUnit,
} from "./kinds";
import { KINDS_CSS } from "./kinds-css";
import { LIKE_GOAL_CSS } from "./like-goal-css";
import { BalloonPopStage } from "./pro/BalloonPop";
import { type GiftRainDrop, GiftRainStage } from "./pro/GiftRain";
import { KingOfTheHillStage } from "./pro/KingOfTheHill";

export { type GoalIcon, LikeGoalBar, type LikeGoalBarProps, hexAlpha, lighten } from "./LikeGoalBar";
export {
  FollowerAlertCard,
  FollowerAlertView,
  GiftSpot,
  type GiftSpotKind,
  KindGlyph,
  type KindIcon,
  LastViewer,
  LeaderCard,
  LeaderList,
  type LeaderUnit,
  OverlayAvatar,
  useFollowerAlertQueue,
} from "./kinds";
export { type CoinJarDrop, CoinJarStage, type CoinJarStageProps } from "./coin-jar/CoinJarStage";
export { COIN_JAR_DESIGNS, type CoinJarDesign, giftRadius } from "./coin-jar/shapes";
export { KINDS_CSS } from "./kinds-css";
export { BalloonPopStage, type BalloonPopStageProps } from "./pro/BalloonPop";
export { type GiftRainDrop, GiftRainStage, type GiftRainStageProps } from "./pro/GiftRain";
export { KingOfTheHillStage, type KingOfTheHillStageProps } from "./pro/KingOfTheHill";
export { LIKE_GOAL_CSS } from "./like-goal-css";

/** Every type's stylesheet (one `<style>`; each type's rules are scoped to its own root class). */
export const STREAM_OVERLAY_CSS = LIKE_GOAL_CSS + KINDS_CSS;

export function StreamOverlayStyles(): React.ReactNode {
  return <style>{STREAM_OVERLAY_CSS}</style>;
}

/** Load a font's fonts.bunny.net stylesheet once per document (a `<link>` in `<head>`; no-op for system fonts). */
export function useStreamOverlayFont(key: StreamOverlayFontKey): void {
  useEffect(() => {
    const href = streamOverlayFontHref(key);
    if (!href || typeof document === "undefined") return;
    if (document.head.querySelector(`link[data-hms-font="${key}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.hmsFont = key;
    document.head.appendChild(link);
  }, [key]);
}

const ROLL_MS = 1600;
const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/**
 * A like goal state whose `current` rolls toward each new value (pushes arrive every few seconds). A new goal (its
 * `from` moved) or a hidden bar jumps straight there. Reduced motion jumps too.
 */
export function useRollingLikeGoal(state: LikeGoalLiveState, reducedMotion = false): LikeGoalLiveState {
  const [shown, setShown] = useState(state);
  const shownRef = useRef(state);
  shownRef.current = shown;

  useEffect(() => {
    const from = shownRef.current;
    const jump = reducedMotion || from.from !== state.from || from.goal !== state.goal || state.current < from.current;
    if (jump || from.current === state.current) {
      setShown(state);
      return;
    }
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    let raf = 0;
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / ROLL_MS);
      const current = Math.round(from.current + (state.current - from.current) * easeOut(t));
      setShown({ ...state, current });
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, reducedMotion]);

  return shown;
}

/** The goal types' icon. */
export const GOAL_ICON: Record<"like_goal" | "share_goal" | "follower_goal" | "coin_goal", GoalIcon> = {
  like_goal: "heart",
  share_goal: "share",
  follower_goal: "follow",
  coin_goal: "coin",
};

/** Each non-goal type's icon (Last viewer's badge; the editor's tiles reuse it). */
export const LAST_VIEWER_ICON: Record<"last_follower" | "last_sharer" | "last_liker", KindIcon> = {
  last_follower: "follow",
  last_sharer: "share",
  last_liker: "heart",
};

const GIFT_SPOT_KIND: Record<"top_gift" | "top_streak" | "last_gifter", GiftSpotKind> = {
  top_gift: "value",
  top_streak: "streak",
  last_gifter: "last",
};

const LEADER_UNIT: Record<"top_gifter" | "top_gifters" | "top_liker" | "top_likers", LeaderUnit> = {
  top_gifter: "coins",
  top_gifters: "coins",
  top_liker: "likes",
  top_likers: "likes",
};

/** What every type's view gets. */
export type StreamOverlayViewProps<T extends StreamOverlayType = StreamOverlayType> = {
  type: T;
  style: StreamOverlayStyleMap[T];
  state: StreamOverlayLiveStateMap[T];
  locale?: string;
  celebrateKey?: number;
  /** Fixed words a design may draw (localized by the caller). */
  words?: StreamOverlayWords;
  /** Extra props for the like goal's thumbnails and gallery. */
  likeGoal?: Pick<LikeGoalBarProps, "fontSizePx" | "variant" | "template" | "still">;
  /** Override the base font size (thumbnails, the desktop stage). */
  fontSizePx?: number;
  /** No motion (a static thumbnail). */
  still?: boolean;
  /** Follower alert: draw this viewer's alert now instead of running the queue (thumbnails and previews). */
  sampleViewer?: OverlayViewer;
  /** Follower alert on the OBS page: replaying alerts already in the first state is skipped (default true). */
  skipExistingAlerts?: boolean;
  /** Follower alert: each alert as it starts (the OBS page plays the sound). */
  onAlert?: (item: FollowerAlertItem) => void;
};

/** The design registry: type → its view. A new type adds its component here. */
export function StreamOverlayView(props: StreamOverlayViewProps): React.ReactNode {
  useStreamOverlayFont(props.style.font);
  const { type, locale, fontSizePx, still } = props;
  switch (type) {
    case "like_goal":
    case "share_goal":
    case "follower_goal":
    case "coin_goal":
      return (
        <LikeGoalBar
          style={props.style as LikeGoalStyle}
          state={props.state as LikeGoalLiveState}
          locale={locale}
          celebrateKey={props.celebrateKey}
          toGoText={props.words?.toGo}
          icon={GOAL_ICON[type]}
          fontSizePx={fontSizePx}
          still={still}
          {...props.likeGoal}
        />
      );
    case "follower_alert": {
      const style = props.style as FollowerAlertStyle;
      if (props.sampleViewer) {
        return <FollowerAlertCard style={style} viewer={props.sampleViewer} fontSizePx={fontSizePx} still={still} />;
      }
      return (
        <FollowerAlertView
          style={style}
          state={props.state as FollowerAlertLiveState}
          fontSizePx={fontSizePx}
          skipExisting={props.skipExistingAlerts ?? true}
          onShow={props.onAlert}
        />
      );
    }
    case "top_gifter":
    case "top_liker": {
      const state = props.state as LeaderLiveState;
      return (
        <LeaderCard
          style={props.style as LeaderStyle}
          entry={state.entries[0] ?? null}
          unit={LEADER_UNIT[type]}
          locale={locale}
          fontSizePx={fontSizePx}
          still={still}
        />
      );
    }
    case "top_gifters":
    case "top_likers": {
      const state = props.state as LeaderLiveState;
      return (
        <LeaderList
          style={props.style as LeaderListStyle}
          entries={state.entries}
          count={state.slots}
          unit={LEADER_UNIT[type]}
          locale={locale}
          fontSizePx={fontSizePx}
          still={still}
        />
      );
    }
    case "top_gift":
    case "top_streak":
    case "last_gifter":
      return (
        <GiftSpot
          style={props.style as GiftSpotStyle}
          state={props.state as GiftSpotLiveState}
          kind={GIFT_SPOT_KIND[type]}
          locale={locale}
          fontSizePx={fontSizePx}
          still={still}
        />
      );
    case "last_follower":
    case "last_sharer":
    case "last_liker":
      return (
        <LastViewer
          style={props.style as LastViewerStyle}
          state={props.state as LastViewerLiveState}
          icon={LAST_VIEWER_ICON[type]}
          fontSizePx={fontSizePx}
          still={still}
        />
      );
    case "coin_jar":
      return <CoinJarView style={props.style as CoinJarStyle} state={props.state as CoinJarLiveState} still={still} />;
    case "gift_rain":
      return (
        <GiftRainView style={props.style as GiftRainStyle} state={props.state as GiftRainLiveState} still={still} />
      );
    case "balloon_pop": {
      const style = props.style as BalloonPopStyle;
      return (
        <BalloonPopStage
          key={(props.state as BalloonPopLiveState).stream}
          state={props.state as BalloonPopLiveState}
          scale={(style.giftSize ?? 100) / 100}
          volume={style.sound === false ? 0 : (style.volume ?? 50) / 100}
          still={still}
        />
      );
    }
    case "king_of_the_hill": {
      const style = props.style as KingOfTheHillStyle;
      const state = props.state as KingOfTheHillLiveState;
      return (
        <KingOfTheHillStage
          key={state.stream}
          design={style.design}
          title={style.title ?? ""}
          showChallenger={style.showChallenger !== false}
          state={state}
          words={props.words}
          locale={locale}
          still={still}
        />
      );
    }
    default:
      return null;
  }
}

function GiftRainView({ style, state, still }: { style: GiftRainStyle; state: GiftRainLiveState; still?: boolean }) {
  const drops = useMemo<GiftRainDrop[]>(() => coinJarDrops(state), [state]);
  return (
    <GiftRainStage
      key={state.stream}
      drops={drops}
      scale={(style.giftSize ?? 100) / 100}
      bigMax={(style.bigGiftSize ?? 200) / 100}
      speed={(style.speed ?? 100) / 100}
      still={still}
    />
  );
}

/** The jar's log as the stage's drops: one per seq, each with its gift's picture and value. */
export function coinJarDrops(state: CoinJarLiveState): CoinJarDrop[] {
  return state.drops.flatMap(([seq, index]) => {
    const gift = state.gifts[index];
    return gift ? [{ id: `${state.stream}:${seq}`, image: gift.image, value: gift.value }] : [];
  });
}

function CoinJarView({ style, state, still }: { style: CoinJarStyle; state: CoinJarLiveState; still?: boolean }) {
  const drops = useMemo(() => coinJarDrops(state), [state]);
  // A new LIVE starts an empty jar: a fresh stage, not one that keeps the last stream's pile.
  return (
    <CoinJarStage
      key={state.stream}
      drops={drops}
      volume={style.sound === false ? 0 : (style.volume ?? 50) / 100}
      sizing={{ scale: (style.giftSize ?? 100) / 100, bigMax: (style.bigGiftSize ?? 200) / 100 }}
      still={still}
    />
  );
}
