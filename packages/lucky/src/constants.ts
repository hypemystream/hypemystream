/**
 * Lucky (Lucky Wheel + Lucky Cards) constants: the one definition of every id list, bound, cap and default
 * shared by the API, the OBS page, desktop main and the desktop renderer. Nothing here is hand-copied
 * anywhere else. Plan: docs/plans/2026-10-11-lucky-wheel-and-cards.md.
 *
 * This module (and everything exported from "@hms/lucky") must stay free of DOM, Node and React types:
 * desktop main compiles it with lib ESNext only and the API with lib ES2022 (`tsconfig.core.json` checks it).
 */

export const LUCKY_KINDS = ["wheel", "cards"] as const;
export type LuckyKind = (typeof LUCKY_KINDS)[number];

/** No shared LivePlatform type exists in packages/, so Lucky keeps its own list. */
export const LUCKY_PLATFORMS = ["tiktok", "youtube", "twitch", "kick"] as const;
export type LuckyPlatform = (typeof LUCKY_PLATFORMS)[number];

/** Designs whose renderer has shipped. A design is added here only together with its timeline and stage. */
export const LUCKY_WHEEL_DESIGNS = ["classic", "reel", "carousel", "orbit"] as const;
export const LUCKY_CARD_DESIGNS = ["spotlight", "topcard", "fan", "tiles"] as const;
export type LuckyWheelDesign = (typeof LUCKY_WHEEL_DESIGNS)[number];
export type LuckyCardDesign = (typeof LUCKY_CARD_DESIGNS)[number];
export type LuckyDesign = LuckyWheelDesign | LuckyCardDesign;

export const LUCKY_DESIGNS: {
  readonly wheel: readonly LuckyWheelDesign[];
  readonly cards: readonly LuckyCardDesign[];
} = {
  wheel: LUCKY_WHEEL_DESIGNS,
  cards: LUCKY_CARD_DESIGNS,
};

export const LUCKY_DEFAULT_DESIGN: { readonly wheel: LuckyWheelDesign; readonly cards: LuckyCardDesign } = {
  wheel: "classic",
  cards: "spotlight",
};

export const LUCKY_THEMES = ["midnight-gold", "neon-arcade", "clean-glass"] as const;
export type LuckyThemeId = (typeof LUCKY_THEMES)[number];
export const LUCKY_DEFAULT_THEME: LuckyThemeId = "midnight-gold";

/** Entries per profile. Wheel: 12 slices stay legible at phone scale; cards: the deck shown is capped per design. */
export const LUCKY_MAX_ENTRIES: Readonly<Record<LuckyKind, number>> = { wheel: 12, cards: 24 };

/** Cards shown on stream per card design (Decision (j)). Wheel designs show every eligible entry. */
export const LUCKY_DECK_MAX_CARDS: Readonly<Record<LuckyCardDesign, number>> = {
  spotlight: 9,
  topcard: 1,
  fan: 7,
  tiles: 12,
};

/** True for a card design (the play builder deals a deck for these). */
export function isLuckyCardDesign(design: string): design is LuckyCardDesign {
  return (LUCKY_CARD_DESIGNS as readonly string[]).includes(design);
}

/** Quick start seeds this many entries on an empty profile. */
export const LUCKY_QUICK_START_ENTRIES: Readonly<Record<LuckyKind, number>> = { wheel: 8, cards: 6 };

/**
 * Every trigger a streamer can bind, exactly like a normal mapping (owner decision 2026-10-11): all six are
 * live as soon as `lucky.widgets` is on. There is no engagement-trigger flag.
 */
export const LUCKY_TRIGGER_TYPES = ["gift", "follower", "share", "like", "subscribe", "chat_command"] as const;
export type LuckyTriggerType = (typeof LUCKY_TRIGGER_TYPES)[number];

/** The trigger types accepted on write. All of them: the plan's engagement gating was dropped by the owner. */
export function luckyAcceptedTriggerTypes(): readonly LuckyTriggerType[] {
  return LUCKY_TRIGGER_TYPES;
}

export const LUCKY_MAX_TRIGGERS_PER_WIDGET = 50;

/** Trigger field bounds, shared by the API validator and the desktop inputs. */
export const LUCKY_TRIGGER_BOUNDS = {
  /** Gift triggers: every N units from one viewer = 1 play. 1 = one play per gift (a 10x combo is 10 plays). */
  unitsPerPlay: { min: 1, max: 1000, default: 1 },
  /** "Any gift" triggers ignore units below this value, in the platform's native unit. */
  minUnitValue: { min: 0, max: 1_000_000, default: 0 },
  likesRequired: { min: 15, max: 100_000, default: 100 },
  /** Roblox's dispatch route allows 60/min per user, so the like lane uses max(this, likesRequired) there. */
  robloxMinLikesRequired: 45,
  cooldownMs: { min: 0, max: 3_600_000 },
  userCooldownMs: { min: 0, max: 86_400_000 },
  chatCommandMaxLength: 50,
} as const;

/** Per-type cooldown defaults for a new trigger. Lucky enforces both cooldowns for every trigger type. */
export const LUCKY_TRIGGER_TYPE_DEFAULTS: Readonly<
  Record<LuckyTriggerType, { readonly cooldownMs: number; readonly userCooldownMs: number }>
> = {
  gift: { cooldownMs: 0, userCooldownMs: 0 },
  follower: { cooldownMs: 0, userCooldownMs: 0 },
  share: { cooldownMs: 0, userCooldownMs: 60_000 },
  like: { cooldownMs: 10_000, userCooldownMs: 0 },
  subscribe: { cooldownMs: 0, userCooldownMs: 0 },
  chat_command: { cooldownMs: 0, userCooldownMs: 30_000 },
};

/** Entry field bounds. The editor's inputs use these too, so autosave never silently clamps. */
export const LUCKY_ENTRY_BOUNDS = {
  /** Integer weight. 0 = excluded: never shown, never pickable. */
  weight: { min: 0, max: 100, default: 10 },
  /** Repeat count; forced to 1 on Roblox at fire time. */
  recurrence: { min: 1, max: 10, default: 1 },
  /** Delay after landing. */
  delayMs: { min: 0, max: 60_000, default: 0 },
  keyboardDurationMs: { min: 0, max: 60_000 },
  labelMaxLength: 32,
  idMaxLength: 64,
  commandIdMaxLength: 100,
  commandCodeMaxLength: 100,
  params: { maxKeys: 20, keyMaxLength: 64, valueMaxLength: 200 },
  keyboardKeys: { maxKeys: 4, keyMaxLength: 32 },
} as const;

export const LUCKY_STYLE_BOUNDS = {
  holdMs: { min: 1000, max: 6000 },
  titleMaxLength: 40,
  volume: { min: 0, max: 1 },
} as const;

export const LUCKY_PLAY_CONFIG_BOUNDS = {
  /** Animated plays waiting per kind. 100 by default so a normal combo never overflows. */
  maxQueue: { min: 1, max: 500, default: 100 },
  /** Gift overflow past maxQueue fires without animation, up to this many at once. */
  maxInstantBacklog: { min: 0, max: 200, default: 50 },
  /** Pause between plays; the floor keeps bursts readable. */
  gapMs: { min: 800, max: 10_000, default: 1500 },
} as const;

/** Payload caps shared by the play builder (clamps) and the API's lenient play schema (truncates). */
export const LUCKY_PLAY_CAPS = {
  items: 12,
  label: 64,
  nickname: 64,
  url: 600,
  strings: 120,
  bodyBytes: 32_768,
  /** playId, replacesPlayId, profileGameId, item ids, winnerId. */
  id: 64,
  /** design, theme. */
  token: 32,
  oddsLabel: 16,
} as const;

/**
 * Same-origin command art the play schema accepts as an item `imageUrl` (the manifest's `bannerImageUrl`
 * shape). The OBS page is served by the API, so the relative path resolves. No `..` segment, so the path
 * cannot climb out of the command-art folder.
 */
export const LUCKY_COMMAND_ART_PATH = /^\/banner-overlays\/commands\/(?!.*\.\.)[a-z0-9][a-z0-9/_.-]*\.(png|webp)$/;

/** The square stage every design lays out on. The OBS page contain-fits it to the browser source. */
export const LUCKY_STAGE_SIZE = 1080;

/**
 * The browser source size to recommend for a design (OBS Studio "Browser" source, TikTok LIVE Studio "Link"
 * source): LIVE Studio's Link default, so pasting the link is enough there. Every design lays out on the one
 * square stage and the OBS page contain-fits it; the desktop's copy guide reads this, never a hand-typed number.
 */
export function luckySourceSize(_design?: string): { width: number; height: number } {
  return { width: 800, height: 600 };
}
/** Phone-scale legibility (a 1080 stage shows at about 0.36 on a phone). */
export const LUCKY_MIN_TEXT_PX = 32;
export const LUCKY_PLATE_LABEL_MIN_PX = 56;

/** Queue items older than this expire (paused queues keep items until then). */
export const LUCKY_QUEUE_ITEM_TTL_MS = 300_000;
/** A `streamerSensitive` entry is ineligible for this long after it fires. */
export const LUCKY_SENSITIVE_COOLDOWN_MS = 600_000;
/** Instant (queue-full) fires are staggered per kind; Roblox shares a 60/min dispatch budget with mappings. */
export const LUCKY_INSTANT_STAGGER_MS = { default: 1000, roblox: 2500 } as const;
/** `POST /api/lucky-widgets/[kind]/play` timeout (api-client has no default). */
export const LUCKY_PLAY_POST_TIMEOUT_MS = 4000;
/** The fire anchor is `sentAt + min(rtt / 2, LUCKY_ANCHOR_MAX_MS)`; a failed POST uses the max. */
export const LUCKY_ANCHOR_MAX_MS = 1500;
/** The stage watchdog: `max(durationMs + gapMs, minMs) + slackMs`, armed before the pick. */
export const LUCKY_WATCHDOG = { minMs: 15_000, slackMs: 2000 } as const;
/** Consecutive hard mod failures on the active game before both kinds pause (`mod_failing`). */
export const LUCKY_MOD_FAILURES_TO_PAUSE = 2;
/** The OBS page keeps cancelled playIds this long, so a cancel that beats its play still wins. */
export const LUCKY_CANCEL_TOMBSTONE_MS = 60_000;
/** The OBS page drops the oldest waiting plays beyond this many (they have already fired). */
export const LUCKY_PAGE_MAX_WAITING = 2;
/** `LuckyQueueState.queued` lists at most this many items. */
export const LUCKY_QUEUE_STATE_LIMIT = 20;
/** Drops are logged as one aggregated line per kind per window. */
export const LUCKY_DROP_LOG_WINDOW_MS = 10_000;

/**
 * Engines whose games cannot hold a Lucky profile. Keyboard games only press keys, so a wheel of random key presses
 * makes no sense. Our own web games (hms-internal / hms-remote) were left out of the first release and are allowed
 * since #276: Lucky fires through the same mapping path as gifts, which they already take.
 */
export const LUCKY_UNSUPPORTED_ENGINES = ["keyboard"] as const;

/** Category names that mark a command as run-wiping when the manifest has no `streamerSensitive` flag. */
export const LUCKY_STREAMER_SENSITIVE_CATEGORIES = ["Game Resets", "Reset", "Full Reset Events"] as const;

export function isLuckySensitiveCategory(category: string | null | undefined): boolean {
  if (!category) return false;
  return (LUCKY_STREAMER_SENSITIVE_CATEGORIES as readonly string[]).includes(category.trim());
}

/** `command_executions.mapping_id` for a Lucky fire, and the synthetic mapping id (`lucky:<kind>:<entryId>`). */
export function luckyMappingId(kind: LuckyKind, entryId: string): string {
  return `lucky:${kind}:${entryId}`;
}
