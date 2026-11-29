/**
 * Stream overlays v2 (one row = one overlay = one OBS link). The constants every layer shares: the overlay types,
 * the like goal's designs, sizes, colour presets, fonts, goal-reached effects and limits. Pure data: no DOM, Node
 * or React, so desktop main and the API import it too.
 */

/** The overlay types that exist. Each new type is one value here plus its own config shape. */
export const STREAM_OVERLAY_TYPES = [
  "like_goal",
  "share_goal",
  "follower_goal",
  "coin_goal",
  "follower_alert",
  "top_gifter",
  "top_gifters",
  "top_liker",
  "top_likers",
  "top_gift",
  "top_streak",
  "last_follower",
  "last_gifter",
  "last_sharer",
  "last_liker",
  "coin_jar",
  "gift_rain",
  "balloon_pop",
  "king_of_the_hill",
] as const;
export type StreamOverlayType = (typeof STREAM_OVERLAY_TYPES)[number];

export function isStreamOverlayType(value: unknown): value is StreamOverlayType {
  return typeof value === "string" && (STREAM_OVERLAY_TYPES as readonly string[]).includes(value);
}

/**
 * The "Add an overlay" list, in order (data-driven: the desktop maps each id to its name, help and icon). `ready`
 * ids must be in STREAM_OVERLAY_TYPES; `soon` ones are shown as "Coming soon" until their type ships. A new type:
 * add it to STREAM_OVERLAY_TYPES, flip its entry to `ready`, and register its config (registry.ts), its design
 * component (designs/registry.tsx), its live engine (desktop main) and its editor (desktop renderer).
 */
export const STREAM_OVERLAY_CATALOG = [
  { id: "like_goal", group: "goals", status: "ready" },
  { id: "follower_alert", group: "alerts", status: "ready" },
  { id: "top_gifter", group: "leaders", status: "ready" },
  { id: "top_gifters", group: "leaders", status: "ready" },
  { id: "top_liker", group: "leaders", status: "ready" },
  { id: "top_likers", group: "leaders", status: "ready" },
  { id: "top_gift", group: "leaders", status: "ready" },
  { id: "top_streak", group: "leaders", status: "ready" },
  { id: "last_follower", group: "recent", status: "ready" },
  { id: "last_gifter", group: "recent", status: "ready" },
  { id: "last_sharer", group: "recent", status: "ready" },
  { id: "last_liker", group: "recent", status: "ready" },
  { id: "share_goal", group: "goals", status: "ready" },
  { id: "follower_goal", group: "goals", status: "ready" },
  { id: "coin_goal", group: "goals", status: "ready" },
  { id: "coin_jar", group: "gifts", status: "ready" },
  { id: "gift_rain", group: "gifts", status: "ready" },
  { id: "balloon_pop", group: "gifts", status: "ready" },
  { id: "king_of_the_hill", group: "gifts", status: "ready" },
] as const satisfies ReadonlyArray<{ id: string; group: string; status: "ready" | "soon" }>;
export type StreamOverlayCatalogId = (typeof STREAM_OVERLAY_CATALOG)[number]["id"];

/** A sanity cap per user (provider-enforced). Never a plan perk: "more overlays" would be an entitlement. */
export const STREAM_OVERLAY_MAX_PER_USER = 20;

// ─── The shared design system (every type draws with these) ────────────────────

/** The like goal's six designs, basic to beautiful. */
export const LIKE_GOAL_DESIGNS = ["text", "line", "pill", "card", "arcade", "glow"] as const;
export type LikeGoalDesign = (typeof LIKE_GOAL_DESIGNS)[number];

/** How wide the bar is: the design's own width, wider, or as wide as the words (#208). Not used by "Just text". */
export const LIKE_GOAL_WIDTHS = ["normal", "wide", "xwide", "fit"] as const;
export type LikeGoalWidth = (typeof LIKE_GOAL_WIDTHS)[number];

/** The outline on the words: the design's own ("normal"), or a thin / thick one in `outlineColor`. */
export const LIKE_GOAL_OUTLINES = ["normal", "thin", "thick"] as const;
export type LikeGoalOutline = (typeof LIKE_GOAL_OUTLINES)[number];

/** A dark box behind the words. */
export const LIKE_GOAL_TEXT_BGS = ["none", "soft", "solid"] as const;
export type LikeGoalTextBg = (typeof LIKE_GOAL_TEXT_BGS)[number];

/** The widget's base font size per size choice (px on the OBS page; every design is em-based). */
export const OVERLAY_SIZE_PX = { s: 16, m: 22, l: 30, xl: 40 } as const;

/**
 * The browser source size to tell the streamer, for every type and look: TikTok LIVE Studio's Link source default, so
 * pasting the link is enough there. The page centres the widget and scales it down if it doesn't fit.
 */
export const STREAM_OVERLAY_SOURCE_SIZE = { width: 800, height: 600 } as const;
export type OverlaySize = keyof typeof OVERLAY_SIZE_PX;
export const OVERLAY_SIZES = Object.keys(OVERLAY_SIZE_PX) as OverlaySize[];

/** The bar's colour pairs (fill start, fill end). "custom" uses the style's own pair. */
export const OVERLAY_PALETTES = {
  sunset: ["#FF5C8A", "#F59A3C"],
  aqua: ["#25F4EE", "#2E8BFF"],
  grape: ["#A06BFF", "#FF5CC8"],
  lime: ["#6FD39A", "#D8F36A"],
  gold: ["#FFD25A", "#F08A24"],
} as const satisfies Record<string, readonly [string, string]>;
export type OverlayPaletteId = keyof typeof OVERLAY_PALETTES;
export const OVERLAY_PALETTE_IDS = Object.keys(OVERLAY_PALETTES) as OverlayPaletteId[];

/** Goal-reached effects. All gentle: no flashing (team rule), and none under prefers-reduced-motion. */
export const OVERLAY_EFFECTS = ["glow", "confetti", "bounce", "none"] as const;
export type OverlayEffect = (typeof OVERLAY_EFFECTS)[number];

/** What happens when a goal is reached: stay full, add N more (N defaults to the goal), or double it. */
export const LIKE_GOAL_ON_COMPLETE = ["stop", "add", "double"] as const;
export type LikeGoalOnComplete = (typeof LIKE_GOAL_ON_COMPLETE)[number];

/** The words' tags. `{target}` is also read as `{goal}` (the classic like bar's word). */
export const LIKE_GOAL_TOKENS = ["current", "goal", "label", "left", "percent"] as const;
export type LikeGoalToken = (typeof LIKE_GOAL_TOKENS)[number];

export const LIKE_GOAL_LIMITS = {
  goal: { min: 1, max: 10_000_000 },
  addAmount: { min: 1, max: 10_000_000 },
  labelMaxLength: 40,
  templateMaxLength: 120,
  nameMaxLength: 40,
  times: { min: 1, max: 10 },
  /** commandParams: at most this many keys, each value at most `paramMaxLength` characters. */
  maxParams: 20,
  paramMaxLength: 500,
  /** The goal-reached sound's volume (%). */
  volume: { min: 0, max: 100, default: 80 },
} as const;

// ─── The other types' families ─────────────────────────────────────────────────

/** Goal types: the like goal's model (per game + Other games, Stop / Add more / Double, an optional event). */
export const GOAL_OVERLAY_TYPES = ["like_goal", "share_goal", "follower_goal", "coin_goal"] as const;
export type GoalOverlayType = (typeof GOAL_OVERLAY_TYPES)[number];
/** What a goal type counts (this stream). Likes are TikTok's room total; the others are counted by desktop. */
export const GOAL_METRIC = {
  like_goal: "likes",
  share_goal: "shares",
  follower_goal: "followers",
  coin_goal: "coins",
} as const satisfies Record<GoalOverlayType, string>;
export type GoalMetric = (typeof GOAL_METRIC)[GoalOverlayType];

export function isGoalOverlayType(value: unknown): value is GoalOverlayType {
  return typeof value === "string" && (GOAL_OVERLAY_TYPES as readonly string[]).includes(value);
}

/** The quick goal picks per metric (likes keep LIKE_GOAL_QUICK_GOALS). */
export const GOAL_QUICK_PICKS: Record<GoalMetric, readonly number[]> = {
  likes: [500, 1_000, 2_000, 5_000, 10_000],
  shares: [10, 25, 50, 100, 250],
  followers: [10, 25, 50, 100, 500],
  coins: [1_000, 5_000, 10_000, 50_000, 100_000],
};

/** Top lists (one person, or a list of 1–10). */
export const LEADER_OVERLAY_TYPES = ["top_gifter", "top_gifters", "top_liker", "top_likers"] as const;
export type LeaderOverlayType = (typeof LEADER_OVERLAY_TYPES)[number];
export const LEADER_LIST_TYPES = ["top_gifters", "top_likers"] as const;

/** Single-person top designs, basic to beautiful. */
export const LEADER_DESIGNS = ["text", "badge", "card", "spotlight"] as const;
export type LeaderDesign = (typeof LEADER_DESIGNS)[number];
/** List designs (up to 10 people), basic to beautiful. */
export const LEADER_LIST_DESIGNS = ["text", "row", "list", "podium"] as const;
export type LeaderListDesign = (typeof LEADER_LIST_DESIGNS)[number];

export const LEADER_LIMITS = { count: { min: 1, max: 10, default: 3 } } as const;

/** Top gift, top streak and last gifter: a gift picture with its sender. */
export const GIFT_SPOT_TYPES = ["top_gift", "top_streak", "last_gifter"] as const;
export type GiftSpotType = (typeof GIFT_SPOT_TYPES)[number];
/** Basic to beautiful. `float` and `halo` move the gift gently (a slow bob, a soft halo); never a flash. */
export const GIFT_SPOT_DESIGNS = ["text", "badge", "card", "float", "halo"] as const;
export type GiftSpotDesign = (typeof GIFT_SPOT_DESIGNS)[number];

/** Last follower / sharer / liker: one viewer. */
export const LAST_VIEWER_TYPES = ["last_follower", "last_sharer", "last_liker"] as const;
export type LastViewerType = (typeof LAST_VIEWER_TYPES)[number];
export const LAST_VIEWER_DESIGNS = ["text", "pill", "badge", "card"] as const;
export type LastViewerDesign = (typeof LAST_VIEWER_DESIGNS)[number];

/** Follower alert designs, basic to beautiful (banner, card and glow show the follower's picture). */
/** The coin jar's designs (premium: `overlays.coin_jar`). Gifts fall in, pile up and overflow down the sides. */
export const COIN_JAR_DESIGNS = ["classic"] as const;
export type CoinJarDesign = (typeof COIN_JAR_DESIGNS)[number];

export const COIN_JAR_LIMITS = {
  volume: { min: 0, max: 100, default: 50 },
  /** Every gift's size, in % of its normal size. */
  giftSize: { min: 70, max: 130, default: 100 },
  /** How big the biggest gifts get, in % of their normal size (100 = no bigger than the rest; 200 = twice, at a Lion). */
  bigGiftSize: { min: 100, max: 200, default: 200 },
  /** Gifts carried in each push: the jar replays them on a reload, so its pile comes back the same. */
  drops: 300,
  /** Different gift pictures in one push (the drops point into this table). */
  gifts: 200,
} as const;

/**
 * The overlay types a plan has to include (each is its own `overlays.<type>` capability on the Access page). Without
 * it the type can't be added, and one made before is kept but locked (hidden on stream, never run).
 */
export const PLAN_GATED_OVERLAY_TYPES = ["coin_jar", "gift_rain", "balloon_pop", "king_of_the_hill"] as const;
export type PlanGatedOverlayType = (typeof PLAN_GATED_OVERLAY_TYPES)[number];

/** A gift's on-screen scale from its coin value: 1 under 199 coins; from 199 a fifth of `bigMax`'s boost, all of it at a Lion. */
export function bigGiftScale(value: number, bigMax = 2): number {
  if (value < 199) return 1;
  const t = Math.min(1, Math.log(value / 199) / Math.log(29_999 / 199));
  const from = 1 + (bigMax - 1) * 0.2;
  return from + (bigMax - from) * t;
}

/** Gift rain (`overlays.gift_rain`): every gift falls from the top of the screen and fades before the bottom. */
export const GIFT_RAIN_DESIGNS = ["drift"] as const;
export type GiftRainDesign = (typeof GIFT_RAIN_DESIGNS)[number];
export const GIFT_RAIN_LIMITS = {
  giftSize: { min: 70, max: 130, default: 100 },
  bigGiftSize: { min: 100, max: 200, default: 200 },
  /** How fast they fall, % of normal. */
  speed: { min: 50, max: 150, default: 100 },
  /** Gifts carried in each push (only the new ones fall; a reload never replays them). */
  drops: 80,
  gifts: 80,
} as const;

/** Balloon pop (`overlays.balloon_pop`): gifts blow the balloon up until it pops. */
export const BALLOON_POP_DESIGNS = ["party"] as const;
export type BalloonPopDesign = (typeof BALLOON_POP_DESIGNS)[number];
export const BALLOON_POP_LIMITS = {
  volume: { min: 0, max: 100, default: 50 },
  giftSize: { min: 70, max: 130, default: 100 },
  /** How big the balloon is, in Roses (each gift adds 1 + √coins air; a Rose adds 2). */
  popRoses: { min: 1, max: 1000, default: 30 },
  /** Likes that add as much air as a Rose (when likes count). */
  likesPerRose: 50,
  /** Gifts carried in each push: the last few fly in, the ones since the last pop float inside. */
  drops: 40,
  gifts: 40,
} as const;

/** King of the hill (`overlays.king_of_the_hill`): the top gifter wears the crown until someone out-gifts them. */
export const KING_OF_THE_HILL_DESIGNS = ["royal", "ribbon"] as const;
export type KingOfTheHillDesign = (typeof KING_OF_THE_HILL_DESIGNS)[number];
export const KING_OF_THE_HILL_LIMITS = {
  /** Challengers carried (the closest one is drawn). */
  challengers: 3,
  /** Recent gifts carried for the "+coins" pops (only new ones play). */
  recent: 12,
} as const;

export const FOLLOWER_ALERT_DESIGNS = ["text", "pop", "banner", "card", "glow"] as const;
export type FollowerAlertDesign = (typeof FOLLOWER_ALERT_DESIGNS)[number];

export const FOLLOWER_ALERT_LIMITS = {
  displaySeconds: { min: 2, max: 15, default: 5 },
  volume: { min: 0, max: 100, default: 80 },
  templateMaxLength: 80,
  /** Alerts carried in each push, so a page that missed one still queues it. */
  recent: 5,
  /** Alerts waiting on the page at most (a follow burst never plays for minutes). */
  queueMax: 20,
} as const;

/** The title words (top lists, gift spots, last viewer). */
export const OVERLAY_TITLE_MAX_LENGTH = 40;

/** A viewer's nickname as drawn (code points). */
export const OVERLAY_NAME_MAX_LENGTH = 40;

/** Never fire more than this many goals from one sample (a like burst can chain goals). */
export const LIKE_GOAL_FIRES_PER_SAMPLE_CAP = 3;

/** The quick goal picks in the editor. */
export const LIKE_GOAL_QUICK_GOALS = [500, 1_000, 2_000, 5_000, 10_000] as const;

/** Fonts: the classic overlay's 16 plus Luckiest Guy (the banner's font). Loaded from fonts.bunny.net. */
export type StreamOverlayFont = {
  key: string;
  label: string;
  css: string;
  /** fonts.bunny.net family spec (`slug:weights`); null for fonts every system has. */
  bunny: string | null;
  /** A display face that only has one weight (drawn at 400, not bold). */
  display: boolean;
};

export const STREAM_OVERLAY_FONTS = [
  {
    key: "system",
    label: "System default",
    css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    bunny: null,
    display: false,
  },
  { key: "inter", label: "Inter", css: '"Inter", system-ui, sans-serif', bunny: "inter:400,700,800", display: false },
  { key: "poppins", label: "Poppins", css: '"Poppins", sans-serif', bunny: "poppins:400,700,800", display: false },
  {
    key: "montserrat",
    label: "Montserrat",
    css: '"Montserrat", sans-serif',
    bunny: "montserrat:400,700,800",
    display: false,
  },
  { key: "oswald", label: "Oswald", css: '"Oswald", sans-serif', bunny: "oswald:400,700", display: false },
  { key: "bebas", label: "Bebas Neue", css: '"Bebas Neue", sans-serif', bunny: "bebas-neue:400", display: true },
  { key: "anton", label: "Anton", css: '"Anton", sans-serif', bunny: "anton:400", display: true },
  { key: "bungee", label: "Bungee", css: '"Bungee", sans-serif', bunny: "bungee:400", display: true },
  { key: "righteous", label: "Righteous", css: '"Righteous", sans-serif', bunny: "righteous:400", display: true },
  { key: "orbitron", label: "Orbitron", css: '"Orbitron", sans-serif', bunny: "orbitron:400,700", display: false },
  {
    key: "press-start",
    label: "Press Start 2P",
    css: '"Press Start 2P", monospace',
    bunny: "press-start-2p:400",
    display: true,
  },
  { key: "bangers", label: "Bangers", css: '"Bangers", cursive', bunny: "bangers:400", display: true },
  {
    key: "permanent-marker",
    label: "Permanent Marker",
    css: '"Permanent Marker", cursive',
    bunny: "permanent-marker:400",
    display: true,
  },
  { key: "pacifico", label: "Pacifico", css: '"Pacifico", cursive', bunny: "pacifico:400", display: true },
  { key: "lobster", label: "Lobster", css: '"Lobster", cursive', bunny: "lobster:400", display: true },
  { key: "impact", label: "Impact", css: 'Impact, "Arial Narrow Bold", sans-serif', bunny: null, display: true },
  {
    key: "luckiest",
    label: "Luckiest Guy",
    css: '"Luckiest Guy", Impact, "Arial Black", sans-serif',
    bunny: "luckiest-guy:400",
    display: true,
  },
] as const satisfies readonly StreamOverlayFont[];

export type StreamOverlayFontKey = (typeof STREAM_OVERLAY_FONTS)[number]["key"];
export const STREAM_OVERLAY_FONT_KEYS = STREAM_OVERLAY_FONTS.map((font) => font.key) as StreamOverlayFontKey[];

export function isStreamOverlayFontKey(value: unknown): value is StreamOverlayFontKey {
  return typeof value === "string" && (STREAM_OVERLAY_FONT_KEYS as readonly string[]).includes(value);
}

export function streamOverlayFont(key: StreamOverlayFontKey): StreamOverlayFont {
  return STREAM_OVERLAY_FONTS.find((font) => font.key === key) ?? STREAM_OVERLAY_FONTS[0];
}

/** The font's fonts.bunny.net stylesheet, or null when the font needs none. */
export function streamOverlayFontHref(key: StreamOverlayFontKey): string | null {
  const spec = streamOverlayFont(key).bunny;
  return spec ? `https://fonts.bunny.net/css?family=${spec}&display=swap` : null;
}
