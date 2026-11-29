import type { LuckyDesign, LuckyKind, LuckyPlatform, LuckyThemeId, LuckyTriggerType } from "./constants";

/**
 * Lucky shared types: the single definition for the API (row mappers, routes, the overlay message union via
 * `import type`), the OBS page, desktop main and the desktop renderer. The banner overlay drifted because its
 * types were hand-copied; nothing here may be copied.
 */

// ─── Entries ─────────────────────────────────────────────────────────────────

type LuckyEntryBase = {
  /** Client-generated id, stable across edits: attribution, telemetry (`lucky:<kind>:<id>`) and the winner. */
  id: string;
  /** Integer 0..100. 0 = excluded: never shown, never pickable. */
  weight: number;
  /** On-stream label override, at most 32 chars. Required (non-null) for challenges. */
  label: string | null;
  enabled: boolean;
};

/** One game command. Stored by id AND code: ids differ per environment, the code is the durable key. */
export type LuckyCommandEntry = LuckyEntryBase & {
  type: "command";
  /** Environment-specific command id; resolved first. */
  commandId: string | null;
  /** Durable cross-environment key; the fallback resolve. */
  commandCode: string;
  commandParams: Record<string, string>;
  /** Keyboard engine (v2). */
  keyboardKeys: string[] | null;
  keyboardDurationMs: number | null;
  /** 1..10 repetitions, forced to 1 on Roblox at fire time. */
  recurrence: number;
  /** 0..60000 ms after landing. */
  delayMs: number;
};

/** A label-only streamer challenge ("10 star jumps"). Nothing fires; never a reward for a viewer. */
export type LuckyChallengeEntry = LuckyEntryBase & { type: "challenge"; label: string };

export type LuckyEntry = LuckyCommandEntry | LuckyChallengeEntry;

// ─── Widget config (JSONB on lucky_widgets) ─────────────────────────────────

export type LuckyStyle = {
  /** One of the kind's shipped designs (sanitize maps anything else to the kind default). */
  design: LuckyDesign;
  theme: LuckyThemeId;
  /** `#rrggbb` override of the theme accent, or null. */
  accent: string | null;
  /** On-stream title; "" (default) = none. Keep "Lucky" off stream unless the streamer types it. */
  title: string;
  /** Attribution line + avatar + gift icon. Default true. */
  showAttribution: boolean;
  /** True profile odds chips. Default: wheel false (slice size shows odds), cards true (cards would imply 1/N). */
  showOdds: boolean;
  /** 1000..6000; default wheel 2200, cards 1600. */
  holdMs: number;
  /** Synthesized cue set (no audio files). Default { enabled: true, volume: 0.5 }. */
  sound: { enabled: boolean; volume: number };
};

export type LuckyOverflowMode = "instant" | "drop";
export type LuckyFireOn = "land" | "start";

export type LuckyPlayConfig = {
  /** 1..500, default 100. */
  maxQueue: number;
  /** Gift items only; non-gift overflow always drops. Default "instant". */
  overflow: LuckyOverflowMode;
  /** 0..200, default 50. */
  maxInstantBacklog: number;
  /** 800..10000, default 1500. */
  gapMs: number;
  /** Fire when the result lands (default) or as soon as the play starts. */
  fireOn: LuckyFireOn;
  /** Shorten motion phases when the queue is deep (photosafe clamps still apply). Default true. */
  fastMode: boolean;
};

// ─── Triggers (lucky_triggers rows) ─────────────────────────────────────────

export type LuckyTrigger = {
  id: string;
  widgetId: string;
  kind: LuckyKind;
  platform: LuckyPlatform;
  trigger: LuckyTriggerType;
  /** Gift triggers: a specific (canonical) gift id, or null = any gift. */
  giftId: string | null;
  logicalGiftId?: string | null;
  unitsPerPlay: number;
  minUnitValue: number;
  likesRequired: number;
  chatCommand: string | null;
  /** Global per-trigger cooldown, enforced by the Lucky lane for every trigger type. */
  cooldownMs: number;
  /** Per-viewer per-trigger cooldown, enforced for every trigger type. */
  userCooldownMs: number;
  subscribersOnly: boolean;
  enabled: boolean;
  sortOrder: number | null;
  createdAt: string;
  updatedAt: string;
};

/** POST body for a new trigger (the route fills ids, kind and timestamps). */
export type LuckyTriggerInput = Pick<LuckyTrigger, "platform" | "trigger"> &
  Partial<
    Pick<
      LuckyTrigger,
      | "giftId"
      | "unitsPerPlay"
      | "minUnitValue"
      | "likesRequired"
      | "chatCommand"
      | "cooldownMs"
      | "userCooldownMs"
      | "subscribersOnly"
      | "enabled"
      | "sortOrder"
    >
  >;

/** PATCH body: any subset of the writable fields. */
export type LuckyTriggerPatch = Partial<LuckyTriggerInput>;

// ─── API DTOs ───────────────────────────────────────────────────────────────

/** OBS source connection, from overlay_impressions (best-effort: a crashed API can leave a row open). */
export type LuckySourceSeen = { connected: boolean; lastSeenAt: string | null };

export type LuckyWidgetDto = {
  id: string;
  kind: LuckyKind;
  /** The streamer's on/off toggle (a user setting, not a flag or an entitlement). */
  enabled: boolean;
  /** Server-shaped capability state (`lucky`); the renderer computes no access. */
  locked: boolean;
  style: LuckyStyle;
  playConfig: LuckyPlayConfig;
  obsUrl: string;
  source: LuckySourceSeen;
};

/** `GET /api/lucky-widgets`. Rows are created on the first write, never on read. */
export type LuckyWidgetsResponse = { widgets: Record<LuckyKind, LuckyWidgetDto | null> };

/** `PUT /api/lucky-widgets/[kind]` body. `{}` just ensures the row exists. Style/config are sanitized. */
export type LuckyUpdateWidgetBody = {
  enabled?: boolean;
  style?: Partial<LuckyStyle>;
  playConfig?: Partial<LuckyPlayConfig>;
};

export type LuckyRegenerateUrlResponse = { obsUrl: string };

/** One profile per (widget, game). */
export type LuckyProfileDto = { gameId: string; enabled: boolean; entries: LuckyEntry[]; updatedAt: string };
export type LuckyProfilesResponse = { profiles: LuckyProfileDto[] };
/** `PUT /api/lucky-widgets/[kind]/profiles/[gameId]` body. Entries are sanitized server-side. */
export type LuckySaveProfileBody = { enabled: boolean; entries: LuckyEntry[] };

export type LuckyLiveWidget = Omit<LuckyWidgetDto, "obsUrl" | "source">;
export type LuckyLiveProfile = {
  widgetId: string;
  kind: LuckyKind;
  gameId: string;
  enabled: boolean;
  entries: LuckyEntry[];
};

/** `GET /api/lucky-widgets/live-config`: everything LiveManager needs, fetched at connect and on every Lucky write. */
export type LuckyLiveConfig = {
  widgets: LuckyLiveWidget[];
  /** All platforms; the manager filters by session platform. */
  triggers: LuckyTrigger[];
  /** Every game's profiles for both kinds, so a game switch needs no refetch. */
  profiles: LuckyLiveProfile[];
};

/** Policy refusals are authoritative: the desktop cancels the fire, clears the kind's queue and refreshes. */
export type LuckyPlayRefusal = "LOCKED" | "DISABLED";
/** `POST /api/lucky-widgets/[kind]/play` response. */
export type LuckyPlayResponse = { dispatched: boolean; reason?: LuckyPlayRefusal };
/** `POST /api/lucky-widgets/[kind]/cancel` body. */
export type LuckyCancelBody = { playId: string };

// ─── Realtime (/ws/overlay frames; the API adds these to OverlayServerMessage with `import type`) ──

export type LuckyTier = "common" | "rare" | "epic" | "legendary";

/** What started a play. `streamer` = Play now while live on the profile's game; `test` = not-live test play. */
export type LuckyPlaySource = "gift" | "follow" | "share" | "like" | "subscribe" | "chat" | "streamer" | "test";

export type LuckyPlayItem = {
  /** Entry id. */
  id: string;
  /**
   * Override ?? command name ?? challenge text. Desktop main sends the catalog's English command name; the API
   * localizes it (see LuckyPlayLocalize.catalogItemIds) before the page sees it.
   */
  label: string;
  weight: number;
  /** True PROFILE odds, pre-formatted ("12%"). Never deck-relative, never 1/N. */
  oddsLabel: string;
  /** https URL or a same-origin `/banner-overlays/commands/…` path (LUCKY_COMMAND_ART_PATH), else null. */
  imageUrl: string | null;
  /** v2 rarity frames; null in MVP. */
  tier: LuckyTier | null;
};

export type LuckyPlayAttribution = {
  nickname: string;
  avatarUrl: string | null;
  source: LuckyPlaySource;
  giftName?: string;
  giftImageUrl?: string | null;
};

/**
 * Pre-rendered on-stream chrome; the page renders these verbatim (the OBS bundle never loads @hms/i18n). Desktop
 * main sends them in English (LUCKY_ON_STREAM_TEXT) and the API's play route renders them again in the
 * streamer's language from the frame itself and `localize`.
 */
export type LuckyPlayStrings = {
  /** "Spun by nick" / "Drawn by nick", or null when attribution is hidden. */
  attribution: string | null;
  /** e.g. "Picked Card!" (cards) or the streamer's title. */
  plateTitle: string | null;
  /** "Next up: a, b +4", or null when nothing is queued. */
  upNext: string | null;
};

/**
 * The structured inputs the API re-renders the on-stream text from, in the streamer's language
 * (`users.language`): desktop main sends complete English `strings` (what an API without this step shows) plus
 * these. The play route localizes the frame, then strips this field before dispatch: it never reaches the page.
 */
export type LuckyPlayLocalize = {
  /**
   * "Next up" viewer display names (no "@"), oldest first, at most LUCKY_UP_NEXT_MAX_NAMES; empty when nothing
   * waits or the streamer hides who triggered.
   */
  upNextNames: string[];
  /** Other viewers waiting past `upNextNames` (the "+4"); desktop main names each viewer once. */
  upNextMore: number;
  /**
   * The items whose label is the catalog's English command name: the API localizes only these, so an override
   * label or a challenge is shown exactly as the streamer typed it.
   */
  catalogItemIds: string[];
};

/** Authoritative timing, relative to the play's start on the page. The page scales its phases to it. */
export type LuckyPlayTimeline = { durationMs: number; landMs: number; fireMs: number };

export type LuckyPlayMessage = {
  type: "LUCKY_PLAY";
  v: 1;
  /** uuid; the page de-dupes on it. */
  playId: string;
  /** Set on a requeued play: aborts the old animation even if its cancel was lost. */
  replacesPlayId: string | null;
  kind: LuckyKind;
  profileGameId: string;
  /** Free strings, not enums: a newer desktop's design renders FallbackReveal on an older page. */
  design: string;
  theme: string;
  /** Sanitized style snapshot; style edits apply on the next play with no config push. */
  style: LuckyStyle;
  /** Wheel/reel: every eligible segment in entry order. Cards: the deck in slot order. */
  items: LuckyPlayItem[];
  /** Entry id of the outcome. Never an index. */
  winnerId: string;
  /** uint32 seed for the cosmetic PRNG (jitter, laps, slots, reel fillers, selector start). */
  seed: number;
  /** 0.45..1 (fast mode on a deep queue). */
  pace: number;
  timeline: LuckyPlayTimeline;
  strings: LuckyPlayStrings;
  attribution: LuckyPlayAttribution | null;
  /** Streamer Play now or a test play. */
  manual: boolean;
  /** Desktop → API only (see LuckyPlayLocalize). Optional, and absent from every frame the page receives. */
  localize?: LuckyPlayLocalize | null;
};

export type LuckyCancelMessage = { type: "LUCKY_CANCEL"; playId: string };
/** Terminal frame sent to the OLD obsId before Regenerate URL rotates it: the page goes blank and stops reconnecting. */
export type LuckyRevokedMessage = { type: "LUCKY_REVOKED" };
export type LuckyServerMessage = LuckyPlayMessage | LuckyCancelMessage | LuckyRevokedMessage;

/** Passthrough field on the admit-time OVERLAY_CONFIG that marks a Lucky page (re-asserted on every connect). */
export type LuckyOverlayConfigInfo = { v: 1; kind: LuckyKind };

// ─── Desktop queue state (main → renderer push, LUCKY_QUEUE_STATE) ──────────

export type LuckyPausedReason = "no_profile" | "mod_failing";

export type LuckyQueuePerson = { nickname: string; source: LuckyPlaySource };

export type LuckyQueueState = {
  kind: LuckyKind;
  state: "idle" | "playing" | "paused";
  pausedReason?: LuckyPausedReason;
  /** This kind's play on stage (the stage is shared: only one play animates across both kinds). */
  inFlight: (LuckyQueuePerson & { playId: string; label?: string }) | null;
  /** The first LUCKY_QUEUE_STATE_LIMIT waiting items, oldest first. */
  queued: LuckyQueuePerson[];
  /** Every waiting item, including those past the listed ones. */
  queuedTotal: number;
  /** Plays dropped this session (queue full, expired, trigger removed). */
  dropped: number;
  /** Queue-full gift plays waiting to fire without animation. */
  instantBacklog: number;
};

// ─── Desktop IPC payloads (shared by main, preload and renderer) ────────────

export type LuckyKindPayload = { kind: LuckyKind };
export type LuckyUpdateWidgetPayload = LuckyKindPayload & LuckyUpdateWidgetBody;
export type LuckyProfilePayload = LuckyKindPayload & { gameId: string };
export type LuckySaveProfilePayload = LuckyProfilePayload & LuckySaveProfileBody;
export type LuckyCreateTriggerPayload = LuckyKindPayload & { trigger: LuckyTriggerInput };
export type LuckyUpdateTriggerPayload = LuckyKindPayload & { triggerId: string; patch: LuckyTriggerPatch };
export type LuckyDeleteTriggerPayload = LuckyKindPayload & { triggerId: string };

/** `LUCKY_PLAY_NOW`: Play now (live on the profile's game) or Test play (otherwise). */
export type LuckyPlayNowPayload = LuckyKindPayload & {
  gameId: string;
  /** "Fire the event in game". Ignored (animation only) while live on a different game. */
  fireEvent: boolean;
};

export type LuckyPlayNowSkipReason =
  /** The `lucky` capability is missing (or the play route answered LOCKED). */
  | "locked"
  /** No profile, profile disabled, or no eligible entries for the game. */
  | "no_eligible"
  /** A not-live test play is already in flight, or the queue is full. */
  | "queue_busy"
  /** The play route refused (DISABLED) or the API was unreachable before anything was queued. */
  | "refused";

export type LuckyPlayNowResult = {
  status: "playing" | "queued" | "skipped";
  /** Plays ahead of this one when queued. */
  ahead?: number;
  reason?: LuckyPlayNowSkipReason;
  /** True when the event will not fire in game (live on another game, or fireEvent off). */
  animationOnly?: boolean;
};
