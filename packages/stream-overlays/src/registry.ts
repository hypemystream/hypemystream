import type { GiftSpotType, GoalOverlayType, LastViewerType, LeaderOverlayType, StreamOverlayType } from "./constants";
import {
  DEFAULT_BALLOON_POP_CONFIG,
  DEFAULT_BALLOON_POP_STYLE,
  DEFAULT_COIN_JAR_STYLE,
  DEFAULT_FOLLOWER_ALERT_STYLE,
  DEFAULT_GIFT_RAIN_STYLE,
  DEFAULT_KING_OF_THE_HILL_STYLE,
  INITIAL_BALLOON_POP_STATE,
  INITIAL_COIN_JAR_STATE,
  INITIAL_GIFT_RAIN_STATE,
  INITIAL_KING_OF_THE_HILL_STATE,
  defaultGiftSpotStyle,
  defaultLastViewerStyle,
  defaultLeaderListStyle,
  defaultLeaderStyle,
  sanitizeBalloonPopConfig,
  sanitizeBalloonPopLiveState,
  sanitizeBalloonPopStyle,
  sanitizeCoinJarLiveState,
  sanitizeCoinJarStyle,
  sanitizeFollowerAlertLiveState,
  sanitizeFollowerAlertStyle,
  sanitizeGiftRainLiveState,
  sanitizeGiftRainStyle,
  sanitizeGiftSpotLiveState,
  sanitizeGiftSpotStyle,
  sanitizeKeepForDayConfig,
  sanitizeKingOfTheHillLiveState,
  sanitizeKingOfTheHillStyle,
  sanitizeLastViewerLiveState,
  sanitizeLastViewerStyle,
  sanitizeLeaderConfig,
  sanitizeLeaderListStyle,
  sanitizeLeaderLiveState,
  sanitizeLeaderStyle,
  sanitizeNoConfig,
} from "./kinds";
import {
  DEFAULT_LIKE_GOAL_DEFAULT_CONFIG,
  DEFAULT_LIKE_GOAL_LABEL,
  DEFAULT_LIKE_GOAL_STYLE,
  initialLikeGoalState,
  sanitizeLikeGoalDefaultConfig,
  sanitizeLikeGoalGameConfig,
  sanitizeLikeGoalLiveState,
  sanitizeLikeGoalStyle,
} from "./sanitize";
import type {
  LikeGoalGameConfig,
  LikeGoalLiveState,
  StreamOverlayDefaultConfigMap,
  StreamOverlayGameConfigMap,
  StreamOverlayLiveStateMap,
  StreamOverlayStyleMap,
} from "./types";

/**
 * The type registry (core): everything the API needs to store and serve one overlay type without knowing it. A new
 * type adds one entry here (plus its design component in designs/index.tsx, its live engine in desktop main and
 * its editor in the renderer). Per-game settings are optional per type (`perGame`): only the goal types have them.
 */
export type StreamOverlayTypeDefinition<T extends StreamOverlayType> = {
  type: T;
  /** Whether the type has per-game settings (stream_overlay_game_settings rows). */
  perGame: boolean;
  /** Whether per-game settings may name a game event (validated against the game's commands). */
  hasGameEvents: boolean;
  defaultStyle: StreamOverlayStyleMap[T];
  defaultConfig: (label?: string) => StreamOverlayDefaultConfigMap[T];
  sanitizeStyle: (raw: unknown) => StreamOverlayStyleMap[T];
  sanitizeDefaultConfig: (raw: unknown) => StreamOverlayDefaultConfigMap[T];
  sanitizeGameConfig: (raw: unknown) => StreamOverlayGameConfigMap[T];
  sanitizeLiveState: (raw: unknown) => StreamOverlayLiveStateMap[T] | null;
  /** What a page shows before desktop pushed anything. */
  initialState: (config: StreamOverlayDefaultConfigMap[T], visible: boolean) => StreamOverlayLiveStateMap[T];
  /** A hidden state (overlay switched off): same shape, `visible: false`. */
  hiddenState: (state: StreamOverlayLiveStateMap[T]) => StreamOverlayLiveStateMap[T];
  /** The command ids/codes a game config refers to (for the catalog check), or none. */
  gameEventRefs: (config: StreamOverlayGameConfigMap[T]) => Array<{ commandId: string; commandCode: string }>;
  /** The same config with its event's command id/code replaced by the catalog's own (or the event dropped). */
  withResolvedEvent: (
    config: StreamOverlayGameConfigMap[T],
    resolve: (ref: { commandId: string; commandCode: string }) => { id: string; code: string } | null,
  ) => StreamOverlayGameConfigMap[T];
};

/** The goal types all run the like goal's model and designs; only the default goal and words differ. */
function goalDefinition<T extends GoalOverlayType>(
  type: T,
  defaults: { goal: number; label: string },
): StreamOverlayTypeDefinition<T> {
  const def = {
    type,
    perGame: true,
    hasGameEvents: true,
    defaultStyle: DEFAULT_LIKE_GOAL_STYLE,
    defaultConfig: (label?: string) => ({
      ...DEFAULT_LIKE_GOAL_DEFAULT_CONFIG,
      goal: defaults.goal,
      label: label ? sanitizeLikeGoalDefaultConfig({ label }).label : defaults.label,
    }),
    sanitizeStyle: sanitizeLikeGoalStyle,
    sanitizeDefaultConfig: (raw: unknown) => {
      const config = sanitizeLikeGoalDefaultConfig(raw, defaults.goal);
      const hasLabel =
        typeof raw === "object" && raw !== null && typeof (raw as Record<string, unknown>).label === "string";
      return hasLabel ? config : { ...config, label: defaults.label };
    },
    sanitizeGameConfig: (raw: unknown) => sanitizeLikeGoalGameConfig(raw, defaults.label, defaults.goal),
    sanitizeLiveState: sanitizeLikeGoalLiveState,
    initialState: initialLikeGoalState,
    hiddenState: (state: LikeGoalLiveState) => ({ ...state, visible: false }),
    gameEventRefs: (config: LikeGoalGameConfig) =>
      config.event ? [{ commandId: config.event.commandId, commandCode: config.event.commandCode }] : [],
    withResolvedEvent: (
      config: LikeGoalGameConfig,
      resolve: (ref: { commandId: string; commandCode: string }) => { id: string; code: string } | null,
    ) => {
      if (!config.event) return config;
      const found = resolve(config.event);
      return found ? { ...config, event: { ...config.event, commandId: found.id, commandCode: found.code } } : config;
    },
  };
  return def as unknown as StreamOverlayTypeDefinition<T>;
}

/** Shared parts of every non-goal type: no per-game settings, no events. */
function plainDefinition<T extends StreamOverlayType>(
  type: T,
  parts: {
    defaultStyle: StreamOverlayStyleMap[T];
    defaultConfig: StreamOverlayDefaultConfigMap[T];
    sanitizeStyle: (raw: unknown) => StreamOverlayStyleMap[T];
    sanitizeDefaultConfig: (raw: unknown) => StreamOverlayDefaultConfigMap[T];
    sanitizeLiveState: (raw: unknown) => StreamOverlayLiveStateMap[T] | null;
    initialState: StreamOverlayLiveStateMap[T];
  },
): StreamOverlayTypeDefinition<T> {
  const def = {
    type,
    perGame: false,
    hasGameEvents: false,
    defaultStyle: parts.defaultStyle,
    defaultConfig: () => parts.defaultConfig,
    sanitizeStyle: parts.sanitizeStyle,
    sanitizeDefaultConfig: parts.sanitizeDefaultConfig,
    sanitizeGameConfig: () => ({}),
    sanitizeLiveState: parts.sanitizeLiveState,
    initialState: (config: unknown, visible: boolean) => {
      const slots = (config as { count?: unknown } | null)?.count;
      const base = { ...parts.initialState, visible };
      return "slots" in base && typeof slots === "number" ? { ...base, slots } : base;
    },
    hiddenState: (state: StreamOverlayLiveStateMap[T]) => ({ ...state, visible: false }),
    gameEventRefs: () => [],
    withResolvedEvent: (config: unknown) => config,
  };
  return def as unknown as StreamOverlayTypeDefinition<T>;
}

function leaderDefinition<T extends LeaderOverlayType>(type: T, title: string, list: boolean) {
  return plainDefinition<T>(type, {
    defaultStyle: (list ? defaultLeaderListStyle(title) : defaultLeaderStyle(title)) as StreamOverlayStyleMap[T],
    defaultConfig: sanitizeLeaderConfig({}, list) as StreamOverlayDefaultConfigMap[T],
    sanitizeStyle: (raw) =>
      (list ? sanitizeLeaderListStyle(raw, title) : sanitizeLeaderStyle(raw, title)) as StreamOverlayStyleMap[T],
    sanitizeDefaultConfig: (raw) => sanitizeLeaderConfig(raw, list) as StreamOverlayDefaultConfigMap[T],
    sanitizeLiveState: (raw) => sanitizeLeaderLiveState(raw) as StreamOverlayLiveStateMap[T] | null,
    initialState: { entries: [], slots: list ? 3 : 1, visible: true } as unknown as StreamOverlayLiveStateMap[T],
  });
}

function giftSpotDefinition<T extends GiftSpotType>(type: T, title: string, keepForDay: boolean) {
  return plainDefinition<T>(type, {
    defaultStyle: defaultGiftSpotStyle(title, type === "top_gift" ? "halo" : "card") as StreamOverlayStyleMap[T],
    defaultConfig: (keepForDay ? { keepForDay: false } : {}) as StreamOverlayDefaultConfigMap[T],
    sanitizeStyle: (raw) => sanitizeGiftSpotStyle(raw, title) as StreamOverlayStyleMap[T],
    sanitizeDefaultConfig: (raw) =>
      (keepForDay ? sanitizeKeepForDayConfig(raw) : sanitizeNoConfig()) as StreamOverlayDefaultConfigMap[T],
    sanitizeLiveState: (raw) => sanitizeGiftSpotLiveState(raw) as StreamOverlayLiveStateMap[T] | null,
    initialState: { gift: null, viewer: null, visible: true } as unknown as StreamOverlayLiveStateMap[T],
  });
}

function lastViewerDefinition<T extends LastViewerType>(type: T, title: string) {
  return plainDefinition<T>(type, {
    defaultStyle: defaultLastViewerStyle(title) as StreamOverlayStyleMap[T],
    defaultConfig: {} as StreamOverlayDefaultConfigMap[T],
    sanitizeStyle: (raw) => sanitizeLastViewerStyle(raw, title) as StreamOverlayStyleMap[T],
    sanitizeDefaultConfig: () => sanitizeNoConfig() as StreamOverlayDefaultConfigMap[T],
    sanitizeLiveState: (raw) => sanitizeLastViewerLiveState(raw) as StreamOverlayLiveStateMap[T] | null,
    initialState: { viewer: null, visible: true } as unknown as StreamOverlayLiveStateMap[T],
  });
}

/** The English default titles (the desktop writes the streamer's language over them when it creates one). */
export const STREAM_OVERLAY_DEFAULT_TITLES = {
  top_gifter: "Top gifter",
  top_gifters: "Top gifters",
  top_liker: "Top liker",
  top_likers: "Top likers",
  top_gift: "Top gift",
  top_streak: "Top streak",
  last_gifter: "Last gift",
  last_follower: "Last follower",
  last_sharer: "Last share",
  last_liker: "Last like",
  coin_jar: "Coin jar",
  gift_rain: "Gift rain",
  balloon_pop: "Balloon pop",
  king_of_the_hill: "King of the hill",
} as const;

const T = STREAM_OVERLAY_DEFAULT_TITLES;

export const STREAM_OVERLAY_REGISTRY: { [K in StreamOverlayType]: StreamOverlayTypeDefinition<K> } = {
  like_goal: goalDefinition("like_goal", { goal: 1_000, label: DEFAULT_LIKE_GOAL_LABEL }),
  share_goal: goalDefinition("share_goal", { goal: 50, label: "Share goal" }),
  follower_goal: goalDefinition("follower_goal", { goal: 50, label: "Follower goal" }),
  coin_goal: goalDefinition("coin_goal", { goal: 10_000, label: "Coin goal" }),
  follower_alert: plainDefinition("follower_alert", {
    defaultStyle: DEFAULT_FOLLOWER_ALERT_STYLE,
    defaultConfig: {},
    sanitizeStyle: sanitizeFollowerAlertStyle,
    sanitizeDefaultConfig: sanitizeNoConfig,
    sanitizeLiveState: sanitizeFollowerAlertLiveState,
    initialState: { stream: "", seq: 0, recent: [], visible: true },
  }),
  top_gifter: leaderDefinition("top_gifter", T.top_gifter, false),
  top_gifters: leaderDefinition("top_gifters", T.top_gifters, true),
  top_liker: leaderDefinition("top_liker", T.top_liker, false),
  top_likers: leaderDefinition("top_likers", T.top_likers, true),
  top_gift: giftSpotDefinition("top_gift", T.top_gift, true),
  top_streak: giftSpotDefinition("top_streak", T.top_streak, false),
  last_gifter: giftSpotDefinition("last_gifter", T.last_gifter, false),
  last_follower: lastViewerDefinition("last_follower", T.last_follower),
  last_sharer: lastViewerDefinition("last_sharer", T.last_sharer),
  last_liker: lastViewerDefinition("last_liker", T.last_liker),
  coin_jar: plainDefinition("coin_jar", {
    defaultStyle: DEFAULT_COIN_JAR_STYLE,
    defaultConfig: {},
    sanitizeStyle: sanitizeCoinJarStyle,
    sanitizeDefaultConfig: sanitizeNoConfig,
    sanitizeLiveState: sanitizeCoinJarLiveState,
    initialState: INITIAL_COIN_JAR_STATE,
  }),
  gift_rain: plainDefinition("gift_rain", {
    defaultStyle: DEFAULT_GIFT_RAIN_STYLE,
    defaultConfig: {},
    sanitizeStyle: sanitizeGiftRainStyle,
    sanitizeDefaultConfig: sanitizeNoConfig,
    sanitizeLiveState: sanitizeGiftRainLiveState,
    initialState: INITIAL_GIFT_RAIN_STATE,
  }),
  balloon_pop: plainDefinition("balloon_pop", {
    defaultStyle: DEFAULT_BALLOON_POP_STYLE,
    defaultConfig: DEFAULT_BALLOON_POP_CONFIG,
    sanitizeStyle: sanitizeBalloonPopStyle,
    sanitizeDefaultConfig: sanitizeBalloonPopConfig,
    sanitizeLiveState: sanitizeBalloonPopLiveState,
    initialState: INITIAL_BALLOON_POP_STATE,
  }),
  king_of_the_hill: plainDefinition("king_of_the_hill", {
    defaultStyle: DEFAULT_KING_OF_THE_HILL_STYLE,
    defaultConfig: {},
    sanitizeStyle: sanitizeKingOfTheHillStyle,
    sanitizeDefaultConfig: sanitizeNoConfig,
    sanitizeLiveState: sanitizeKingOfTheHillLiveState,
    initialState: INITIAL_KING_OF_THE_HILL_STATE,
  }),
};

export function streamOverlayDefinition<T extends StreamOverlayType>(type: T): StreamOverlayTypeDefinition<T> {
  return STREAM_OVERLAY_REGISTRY[type];
}
