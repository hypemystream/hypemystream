import type { StreamOverlayAccess } from "./access";
import type {
  BalloonPopDesign,
  CoinJarDesign,
  FollowerAlertDesign,
  GiftRainDesign,
  GiftSpotDesign,
  KingOfTheHillDesign,
  LastViewerDesign,
  LeaderDesign,
  LeaderListDesign,
  LikeGoalDesign,
  LikeGoalOnComplete,
  LikeGoalOutline,
  LikeGoalTextBg,
  LikeGoalWidth,
  OverlayEffect,
  OverlayPaletteId,
  OverlaySize,
  StreamOverlayFontKey,
  StreamOverlayType,
} from "./constants";

/**
 * The wire shapes shared by the API, the OBS page, desktop main and the renderer. Never copied elsewhere.
 * Plan: one overlay = one OBS link; the look is per overlay, the goal / label / when-reached / event per game, with
 * an "Other games" fallback that shows the bar with no event.
 */

/** One overlay's look (`stream_overlays.style_config`). The same look for every game: one OBS source, one look. */
export type LikeGoalStyle = {
  design: LikeGoalDesign;
  /** The words, with tags: {current} {goal} {label} {left} {percent}. */
  template: string;
  font: StreamOverlayFontKey;
  size: OverlaySize;
  /** A preset pair, or "custom" for `customColors`. */
  palette: OverlayPaletteId | "custom";
  /** The custom pair (fill start, fill end), `#rrggbb`. Kept when a preset is picked, so custom comes back. */
  customColors: [string, string];
  /** `#rrggbb`. */
  textColor: string;
  celebrate: OverlayEffect;
  /** The bar's width (#208). */
  width: LikeGoalWidth;
  /** The words' outline; "normal" is the design's own. */
  outline: LikeGoalOutline;
  /** `#rrggbb`, for a thin / thick outline. */
  outlineColor: string;
  /** A dark box behind the words. */
  textBg: LikeGoalTextBg;
  /** Played by the OBS page each time a goal is reached (from the streamer's library); null: silent. */
  sound: OverlaySound | null;
  /** 0–100. */
  volume: number;
};

/** The game event that runs each time a goal is reached. Stored by id AND code (a re-reflect can't orphan it). */
export type LikeGoalEvent = {
  commandId: string;
  commandCode: string;
  commandParams: Record<string, string>;
  /** How many times it runs per goal (1–10), staggered like a gift's recurrence. */
  times: number;
};

/** The goal rule (the shared part of a game's config and the "Other games" fallback). */
export type LikeGoalRule = {
  goal: number;
  onComplete: LikeGoalOnComplete;
  /** "Add more": how many likes the next goal adds. Null = the goal's own size. */
  addAmount: number | null;
};

/** One game's settings (`stream_overlay_game_settings.config`). */
export type LikeGoalGameConfig = LikeGoalRule & {
  /** The {label} tag. */
  label: string;
  event: LikeGoalEvent | null;
};

/** The "Other games" fallback (`stream_overlays.default_config`): every game without its own goal. No event. */
export type LikeGoalDefaultConfig = LikeGoalRule & {
  label: string;
};

/** What the bar shows right now. `current` is TikTok's room total likes. */
export type LikeGoalLiveState = {
  current: number;
  /** The goal being filled (cumulative, like TikTok's total). */
  goal: number;
  /** Where this goal's fill starts (the previous goal), so the bar empties and refills each goal. */
  from: number;
  label: string;
  /** "Stop" mode, goal reached: the bar stays full. */
  reached: boolean;
  /** False hides the bar on stream (overlay off, or a LIVE that can't count likes). */
  visible: boolean;
};

// ─── The other types ─────────────────────────────────────────────────────────

/** The look every non-goal type shares: font, size, a colour pair and the text colour. */
export type OverlayLook = {
  font: StreamOverlayFontKey;
  size: OverlaySize;
  palette: OverlayPaletteId | "custom";
  customColors: [string, string];
  textColor: string;
};

/** A viewer as an overlay draws them: the nickname and their profile picture (null: a coloured initial). */
export type OverlayViewer = { name: string; avatar: string | null };

/** A sound from the streamer's library (audio_uploads), played by the OBS page. */
export type OverlaySound = { id: string; url: string; name: string };

export type FollowerAlertStyle = OverlayLook & {
  design: FollowerAlertDesign;
  /** The words, with the {name} tag. */
  template: string;
  /** How long each alert stays (seconds). Alerts queue: they never overlap. */
  displaySeconds: number;
  sound: OverlaySound | null;
  /** 0–100. */
  volume: number;
};

/** One alert. `seq` grows by one per new follower this stream (the page plays each seq once, in order). */
export type FollowerAlertItem = { seq: number; viewer: OverlayViewer };
export type FollowerAlertLiveState = {
  /**
   * Which LIVE this state belongs to (desktop makes one per Go LIVE; "" offline or from an older desktop). The page
   * tells a new stream from a late or replayed push by it, so it never plays an old alert twice.
   */
  stream?: string;
  /** The newest alert's seq (0: none yet this stream). */
  seq: number;
  /** The last few alerts, oldest first, so a page that missed a push still queues them. */
  recent: FollowerAlertItem[];
  visible: boolean;
};

export type CoinJarStyle = OverlayLook & {
  design: CoinJarDesign;
  /** The clink as gifts land. */
  sound: boolean;
  /** Its volume, 0–100. */
  volume: number;
  /** Every gift's size, % of normal (70–130). */
  giftSize: number;
  /** How big the biggest gifts get, % of normal (100–200): gifts of 199+ coins grow towards it, a Lion reaches it. */
  bigGiftSize: number;
};

/** A gift picture and one gift's coin value (sets its size in the jar). */
export type CoinJarGift = { image: string | null; value: number };
/**
 * The jar's gifts this LIVE, as an append-only log: each drop is [seq, index into `gifts`], oldest first. The page
 * drops each seq once (in order), and on a reload replays them all, so the pile comes back the same.
 */
export type CoinJarLiveState = {
  /** Which LIVE this belongs to (a new stream starts an empty jar). */
  stream: string;
  /** The newest drop's seq (0: none yet). */
  seq: number;
  gifts: CoinJarGift[];
  drops: Array<[number, number]>;
  visible: boolean;
};

export type GiftRainStyle = OverlayLook & {
  design: GiftRainDesign;
  /** Every gift's size, % of normal (70–130). */
  giftSize: number;
  /** How big the biggest gifts get, % of normal (100–200). */
  bigGiftSize: number;
  /** How fast they fall, % of normal (50–150). */
  speed: number;
};
/**
 * The gifts this LIVE as a short log ([seq, index into `gifts`], oldest first). The page drops each NEW seq once; the
 * ones already in its first state never fall (rain doesn't pile up, so a reload starts clear).
 */
export type GiftRainLiveState = CoinJarLiveState;

export type BalloonPopStyle = OverlayLook & {
  design: BalloonPopDesign;
  /** A pop sound when it bursts. */
  sound: boolean;
  volume: number;
  /** The gifts flying in, % of normal (70–130). */
  giftSize: number;
};
export type BalloonPopConfig = {
  /** How big the balloon is, in Roses (the engine adds 1 + √coins air per gift; a Rose adds 2). */
  popRoses: number;
  /** Likes add air too (BALLOON_POP_LIMITS.likesPerRose likes = a Rose). */
  likes: boolean;
};
/**
 * One balloon overlay's progress. Each drop is [seq, gift index or -1 for likes, how full after it (0–1000),
 * 1 if it popped the balloon]. The page flies new drops in and pops on a popping one; a reload shows `level` with the
 * gifts since the last pop floating inside.
 */
export type BalloonPopLiveState = {
  stream: string;
  seq: number;
  /** Balloons popped this LIVE. */
  pops: number;
  /** How full it is now, 0–1000. */
  level: number;
  gifts: CoinJarGift[];
  drops: Array<[number, number, number, number]>;
  visible: boolean;
};

export type KingOfTheHillStyle = OverlayLook & {
  design: KingOfTheHillDesign;
  /** The heading ("King of the hill"). Empty hides it. */
  title: string;
  /** Show the closest challenger and how near they are. */
  showChallenger: boolean;
};
export type KingOfTheHillEntry = { viewer: OverlayViewer; score: number };
/** The crown this LIVE: who wears it, their coins this reign, the closest challengers, and the newest gifts. */
export type KingOfTheHillLiveState = {
  stream: string;
  /** Bumped by every gift (the page plays the "+coins" of the new ones). */
  seq: number;
  /** Bumped every time the crown changes hands (the page plays the swap). */
  reign: number;
  king: KingOfTheHillEntry | null;
  /** The closest challengers this reign, highest first. */
  challengers: KingOfTheHillEntry[];
  recent: Array<{ seq: number; image: string | null; amount: number }>;
  visible: boolean;
};

export type LeaderStyle = OverlayLook & {
  design: LeaderDesign;
  /** The heading ("Top gifter"). Empty hides it. */
  title: string;
  showValues: boolean;
};
export type LeaderListStyle = OverlayLook & {
  design: LeaderListDesign;
  title: string;
  showValues: boolean;
};
/** Top lists' settings. `count` is 1 for the single-person types. */
export type LeaderConfig = {
  count: number;
  /** Carry the day's best across streams (resets on a new local day). Default off. */
  keepForDay: boolean;
};
export type LeaderEntry = { viewer: OverlayViewer; value: number };
export type LeaderLiveState = {
  /** Highest first, at most the overlay's `count`. */
  entries: LeaderEntry[];
  /** How many places the design draws (the overlay's count; empty places show a dash). */
  slots: number;
  visible: boolean;
};

export type GiftSpotStyle = OverlayLook & {
  design: GiftSpotDesign;
  title: string;
};
export type KeepForDayConfig = { keepForDay: boolean };
/** No settings beyond the look. */
export type NoConfig = Record<string, never>;
export type OverlayGift = {
  name: string;
  image: string | null;
  /** One gift's value (coins on TikTok). */
  value: number;
  /** The combo so far (Top streak's "x40"; 1 for a single gift). */
  count: number;
};
export type GiftSpotLiveState = { gift: OverlayGift | null; viewer: OverlayViewer | null; visible: boolean };

export type LastViewerStyle = OverlayLook & {
  design: LastViewerDesign;
  title: string;
};
export type LastViewerLiveState = { viewer: OverlayViewer | null; visible: boolean };

// ─── Per-type maps (a new type adds one entry to each) ───────────────────────

/** The look (`style_config`) per type. */
export type StreamOverlayStyleMap = {
  like_goal: LikeGoalStyle;
  share_goal: LikeGoalStyle;
  follower_goal: LikeGoalStyle;
  coin_goal: LikeGoalStyle;
  follower_alert: FollowerAlertStyle;
  top_gifter: LeaderStyle;
  top_gifters: LeaderListStyle;
  top_liker: LeaderStyle;
  top_likers: LeaderListStyle;
  top_gift: GiftSpotStyle;
  top_streak: GiftSpotStyle;
  last_gifter: GiftSpotStyle;
  last_follower: LastViewerStyle;
  last_sharer: LastViewerStyle;
  last_liker: LastViewerStyle;
  coin_jar: CoinJarStyle;
  gift_rain: GiftRainStyle;
  balloon_pop: BalloonPopStyle;
  king_of_the_hill: KingOfTheHillStyle;
};
/** The overlay-wide settings (`default_config`) per type; for goals, the "Other games" fallback. */
export type StreamOverlayDefaultConfigMap = {
  like_goal: LikeGoalDefaultConfig;
  share_goal: LikeGoalDefaultConfig;
  follower_goal: LikeGoalDefaultConfig;
  coin_goal: LikeGoalDefaultConfig;
  follower_alert: NoConfig;
  top_gifter: LeaderConfig;
  top_gifters: LeaderConfig;
  top_liker: LeaderConfig;
  top_likers: LeaderConfig;
  top_gift: KeepForDayConfig;
  top_streak: NoConfig;
  last_gifter: NoConfig;
  last_follower: NoConfig;
  last_sharer: NoConfig;
  last_liker: NoConfig;
  coin_jar: NoConfig;
  gift_rain: NoConfig;
  balloon_pop: BalloonPopConfig;
  king_of_the_hill: NoConfig;
};
/** One game's settings (`stream_overlay_game_settings.config`) per type (goal types only; the rest have none). */
export type StreamOverlayGameConfigMap = {
  like_goal: LikeGoalGameConfig;
  share_goal: LikeGoalGameConfig;
  follower_goal: LikeGoalGameConfig;
  coin_goal: LikeGoalGameConfig;
  follower_alert: NoConfig;
  top_gifter: NoConfig;
  top_gifters: NoConfig;
  top_liker: NoConfig;
  top_likers: NoConfig;
  top_gift: NoConfig;
  top_streak: NoConfig;
  last_gifter: NoConfig;
  last_follower: NoConfig;
  last_sharer: NoConfig;
  last_liker: NoConfig;
  coin_jar: NoConfig;
  gift_rain: NoConfig;
  balloon_pop: NoConfig;
  king_of_the_hill: NoConfig;
};
/** What the page shows right now (desktop's live engine pushes it) per type. */
export type StreamOverlayLiveStateMap = {
  like_goal: LikeGoalLiveState;
  share_goal: LikeGoalLiveState;
  follower_goal: LikeGoalLiveState;
  coin_goal: LikeGoalLiveState;
  follower_alert: FollowerAlertLiveState;
  top_gifter: LeaderLiveState;
  top_gifters: LeaderLiveState;
  top_liker: LeaderLiveState;
  top_likers: LeaderLiveState;
  top_gift: GiftSpotLiveState;
  top_streak: GiftSpotLiveState;
  last_gifter: GiftSpotLiveState;
  last_follower: LastViewerLiveState;
  last_sharer: LastViewerLiveState;
  last_liker: LastViewerLiveState;
  coin_jar: CoinJarLiveState;
  gift_rain: GiftRainLiveState;
  balloon_pop: BalloonPopLiveState;
  king_of_the_hill: KingOfTheHillLiveState;
};

export type AnyStreamOverlayStyle = StreamOverlayStyleMap[StreamOverlayType];
export type AnyStreamOverlayLiveState = StreamOverlayLiveStateMap[StreamOverlayType];

// ─── DTOs (API ⇄ desktop) ─────────────────────────────────────────────────────

export type StreamOverlayGameDtoOf<T extends StreamOverlayType> = {
  gameId: string;
  config: StreamOverlayGameConfigMap[T];
  updatedAt: string;
};
export type StreamOverlayGameDto = StreamOverlayGameDtoOf<StreamOverlayType>;

/** One overlay as the desktop sees it. Never carries the obs id (the link is fetched on demand). */
export type StreamOverlayDtoOf<T extends StreamOverlayType> = {
  id: string;
  type: T;
  name: string;
  enabled: boolean;
  sortOrder: number;
  style: StreamOverlayStyleMap[T];
  defaultConfig: StreamOverlayDefaultConfigMap[T];
  games: StreamOverlayGameDtoOf<T>[];
  /**
   * Past the plan's overlay limit (`overlays.count`, after a downgrade): kept and editable, but hidden on stream and
   * never run until they upgrade or delete another one. Absent = false.
   */
  locked?: boolean;
  createdAt: string;
  updatedAt: string;
};
/** Discriminated by `type`. */
export type StreamOverlayDto = { [T in StreamOverlayType]: StreamOverlayDtoOf<T> }[StreamOverlayType];

/** `GET /api/stream-overlays`. */
export type StreamOverlaysResponse = {
  overlays: StreamOverlayDto[];
  /** How many overlays this streamer can have (their plan's `overlays.count`, at most STREAM_OVERLAY_MAX_PER_USER). */
  limit: number;
  /** What their plan unlocks (designs, look settings, how many). Absent (an older API) = everything. */
  access?: StreamOverlayAccess;
  /** The link's host + path without the secret part, for the masked link box (`overlay.example.com`). */
  linkBase: string | null;
};

/** `GET /api/stream-overlays/:id/obs-url` and `POST …/regenerate-url`. */
export type StreamOverlayUrlResponse = { obsUrl: string };

/** `POST /api/stream-overlays` body. `label` seeds a goal type's "Other games" label (the desktop localizes it). */
export type StreamOverlayCreateBody = { type: StreamOverlayType; name?: string; label?: string };

/** `PATCH /api/stream-overlays/:id` body: every key optional; style / defaultConfig are partial patches for the type. */
export type StreamOverlayPatchBody = {
  name?: string;
  enabled?: boolean;
  sortOrder?: number;
  style?: Record<string, unknown>;
  defaultConfig?: Record<string, unknown>;
};

/** `PUT /api/stream-overlays/:id/games/:gameId` body (validated by the overlay's type). */
export type StreamOverlayGameBody = { config: Record<string, unknown> };

/** `GET /api/stream-overlays/live-config`: what desktop main runs on (no look, no names). */
export type StreamOverlayLiveItemOf<T extends StreamOverlayType> = {
  id: string;
  type: T;
  enabled: boolean;
  defaultConfig: StreamOverlayDefaultConfigMap[T];
  games: Array<{ gameId: string; config: StreamOverlayGameConfigMap[T] }>;
};
export type StreamOverlayLiveItem = { [T in StreamOverlayType]: StreamOverlayLiveItemOf<T> }[StreamOverlayType];
export type StreamOverlayLiveConfig = { overlays: StreamOverlayLiveItem[] };

/**
 * `POST /api/stream-overlays/progress` (desktop → OBS pages): one item per overlay whose state changed. `state` is the
 * overlay type's live state (validated against the stored overlay's type on the server).
 */
export type StreamOverlayProgressItem = {
  overlayId: string;
  state: AnyStreamOverlayLiveState;
  /** Something worth celebrating happened in this sample (a goal reached): the page plays the type's effect. */
  justCompleted: boolean;
};
export type StreamOverlayProgressBody = { items: StreamOverlayProgressItem[] };

// ─── Realtime frames (the /ws/overlay pipe) ─────────────────────────────────

/**
 * `OVERLAY_CONFIG.streamOverlay`: present only for a stream overlay page (the admission's stream-overlay fallback).
 * Re-sent on every connect, so a page reloaded mid-LIVE comes back with the right numbers.
 */
/** The fixed words designs draw (localized by the caller; each design falls back to English). */
export type StreamOverlayWords = {
  toGo?: string;
  /** King of the hill, nobody crowned yet. */
  kingEmpty?: string;
  /** King of the hill, no challenger yet. */
  kingNoChallenger?: string;
  /** King of the hill: the label over the closest challenger. */
  kingNext?: string;
};

export type StreamOverlayConfigInfoOf<T extends StreamOverlayType> = {
  v: 1;
  type: T;
  style: StreamOverlayStyleMap[T];
  state: StreamOverlayLiveStateMap[T];
  /** Fixed words a design draws, in the streamer's app language (the goal Card's "{left} to go"). */
  words?: StreamOverlayWords;
};
export type StreamOverlayConfigInfo = { [T in StreamOverlayType]: StreamOverlayConfigInfoOf<T> }[StreamOverlayType];

export type StreamOverlayStateMessage = {
  type: "STREAM_OVERLAY_STATE";
  state: AnyStreamOverlayLiveState;
  justCompleted: boolean;
};

export type StreamOverlayStyleMessage = { type: "STREAM_OVERLAY_STYLE"; style: AnyStreamOverlayStyle };

/** The link was regenerated or the overlay deleted: the page goes blank and stops reconnecting. */
export type StreamOverlayRevokedMessage = { type: "STREAM_OVERLAY_REVOKED" };

export type StreamOverlayServerMessage =
  | StreamOverlayStateMessage
  | StreamOverlayStyleMessage
  | StreamOverlayRevokedMessage;
