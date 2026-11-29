import {
  BALLOON_POP_DESIGNS,
  BALLOON_POP_LIMITS,
  type BalloonPopDesign,
  COIN_JAR_DESIGNS,
  COIN_JAR_LIMITS,
  type CoinJarDesign,
  FOLLOWER_ALERT_DESIGNS,
  FOLLOWER_ALERT_LIMITS,
  type FollowerAlertDesign,
  GIFT_RAIN_DESIGNS,
  GIFT_RAIN_LIMITS,
  GIFT_SPOT_DESIGNS,
  type GiftRainDesign,
  type GiftSpotDesign,
  KING_OF_THE_HILL_DESIGNS,
  KING_OF_THE_HILL_LIMITS,
  type KingOfTheHillDesign,
  LAST_VIEWER_DESIGNS,
  LEADER_DESIGNS,
  LEADER_LIMITS,
  LEADER_LIST_DESIGNS,
  type LastViewerDesign,
  type LeaderDesign,
  type LeaderListDesign,
  OVERLAY_NAME_MAX_LENGTH,
  OVERLAY_PALETTES,
  OVERLAY_PALETTE_IDS,
  OVERLAY_SIZES,
  OVERLAY_TITLE_MAX_LENGTH,
  type OverlayPaletteId,
  isStreamOverlayFontKey,
} from "./constants";
import { capText, safeMediaUrl, sanitizeOverlaySound } from "./sanitize";
import type {
  BalloonPopConfig,
  BalloonPopLiveState,
  BalloonPopStyle,
  CoinJarGift,
  CoinJarLiveState,
  CoinJarStyle,
  FollowerAlertItem,
  FollowerAlertLiveState,
  FollowerAlertStyle,
  GiftRainLiveState,
  GiftRainStyle,
  GiftSpotLiveState,
  GiftSpotStyle,
  KeepForDayConfig,
  KingOfTheHillEntry,
  KingOfTheHillLiveState,
  KingOfTheHillStyle,
  LastViewerLiveState,
  LastViewerStyle,
  LeaderConfig,
  LeaderEntry,
  LeaderListStyle,
  LeaderLiveState,
  LeaderStyle,
  NoConfig,
  OverlayGift,
  OverlayLook,
  OverlayViewer,
} from "./types";

/**
 * Defaults and sanitizers for the non-goal types (follower alert, tops, gift spots, last viewer). Same rules as the
 * like goal's: unknown keys dropped, numbers clamped, unknown enums fall back. Pictures and sounds must be https URLs.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return typeof value === "string" && (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
function hexOr(value: unknown, fallback: string): string {
  return typeof value === "string" && HEX_COLOR.test(value.trim()) ? value.trim().toUpperCase() : fallback;
}

export const DEFAULT_OVERLAY_LOOK: OverlayLook = {
  font: "inter",
  size: "m",
  palette: "sunset",
  customColors: ["#FF5C8A", "#F59A3C"],
  textColor: "#FFFFFF",
};

export function sanitizeOverlayLook(raw: Record<string, unknown>, d: OverlayLook = DEFAULT_OVERLAY_LOOK): OverlayLook {
  const custom = Array.isArray(raw.customColors) ? raw.customColors : [];
  return {
    font: isStreamOverlayFontKey(raw.font) ? raw.font : d.font,
    size: oneOf(OVERLAY_SIZES, raw.size, d.size),
    palette: raw.palette === "custom" ? "custom" : oneOf<OverlayPaletteId>(OVERLAY_PALETTE_IDS, raw.palette, "sunset"),
    customColors: [hexOr(custom[0], d.customColors[0]), hexOr(custom[1], d.customColors[1])],
    textColor: hexOr(raw.textColor, d.textColor),
  };
}

/** A look's colour pair. */
export function overlayColors(look: Pick<OverlayLook, "palette" | "customColors">): readonly [string, string] {
  return look.palette === "custom" ? look.customColors : OVERLAY_PALETTES[look.palette];
}

export function sanitizeOverlayViewer(value: unknown): OverlayViewer | null {
  if (!isRecord(value)) return null;
  const name = capText(value.name, OVERLAY_NAME_MAX_LENGTH);
  if (!name) return null;
  return { name, avatar: safeMediaUrl(value.avatar) };
}

function sanitizeGift(value: unknown): OverlayGift | null {
  if (!isRecord(value)) return null;
  const name = capText(value.name, 60);
  if (!name) return null;
  return {
    name,
    image: safeMediaUrl(value.image),
    value: clampInt(value.value, 0, 0, Number.MAX_SAFE_INTEGER),
    count: clampInt(value.count, 1, 1, 1_000_000),
  };
}

// ─── Follower alert ─────────────────────────────────────────────────────────

export const DEFAULT_FOLLOWER_ALERT_TEMPLATE = "{name} just followed!";

export const DEFAULT_FOLLOWER_ALERT_STYLE: FollowerAlertStyle = {
  ...DEFAULT_OVERLAY_LOOK,
  design: "banner",
  template: DEFAULT_FOLLOWER_ALERT_TEMPLATE,
  displaySeconds: FOLLOWER_ALERT_LIMITS.displaySeconds.default,
  sound: null,
  volume: FOLLOWER_ALERT_LIMITS.volume.default,
};

export function sanitizeFollowerAlertStyle(value: unknown): FollowerAlertStyle {
  const raw = isRecord(value) ? value : {};
  const d = DEFAULT_FOLLOWER_ALERT_STYLE;
  const { displaySeconds, volume, templateMaxLength } = FOLLOWER_ALERT_LIMITS;
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<FollowerAlertDesign>(FOLLOWER_ALERT_DESIGNS, raw.design, d.design),
    template: capText(raw.template, templateMaxLength) || d.template,
    displaySeconds: clampInt(raw.displaySeconds, displaySeconds.default, displaySeconds.min, displaySeconds.max),
    sound: sanitizeOverlaySound(raw.sound),
    volume: clampInt(raw.volume, volume.default, volume.min, volume.max),
  };
}

export function sanitizeFollowerAlertLiveState(value: unknown): FollowerAlertLiveState | null {
  if (!isRecord(value)) return null;
  const recent: FollowerAlertItem[] = [];
  if (Array.isArray(value.recent)) {
    for (const item of value.recent.slice(-50)) {
      if (!isRecord(item)) continue;
      const viewer = sanitizeOverlayViewer(item.viewer);
      const seq = clampInt(item.seq, 0, 0, Number.MAX_SAFE_INTEGER);
      if (viewer && seq > 0) recent.push({ seq, viewer });
    }
  }
  recent.sort((a, b) => a.seq - b.seq);
  recent.splice(0, Math.max(0, recent.length - FOLLOWER_ALERT_LIMITS.recent));
  const last = recent[recent.length - 1]?.seq ?? 0;
  return {
    stream: capText(value.stream, 64),
    seq: Math.max(last, clampInt(value.seq, 0, 0, Number.MAX_SAFE_INTEGER)),
    recent,
    visible: value.visible !== false,
  };
}

/**
 * A follower alert push older than the one already remembered for the same LIVE (two pushes that crossed on the way):
 * keeping it would roll the page back and replay the alerts after it. States without a stream id never count as stale.
 */
export function isStaleFollowerAlertState(
  prev: Pick<FollowerAlertLiveState, "stream" | "seq"> | null,
  next: Pick<FollowerAlertLiveState, "stream" | "seq">,
): boolean {
  return Boolean(prev && next.stream && prev.stream === next.stream && next.seq < prev.seq);
}

/** Render the alert's words for one viewer. */
export function renderFollowerAlertWords(template: string, name: string): string {
  return template.replace(/\{(\w+)\}/g, (match, tag: string) => (tag.toLowerCase() === "name" ? name : match));
}

// ─── Coin jar ────────────────────────────────────────────────────────────────

export const DEFAULT_COIN_JAR_STYLE: CoinJarStyle = {
  ...DEFAULT_OVERLAY_LOOK,
  design: "classic",
  sound: true,
  volume: COIN_JAR_LIMITS.volume.default,
  giftSize: COIN_JAR_LIMITS.giftSize.default,
  bigGiftSize: COIN_JAR_LIMITS.bigGiftSize.default,
};

export function sanitizeCoinJarStyle(value: unknown): CoinJarStyle {
  const raw = isRecord(value) ? value : {};
  const { volume, giftSize, bigGiftSize } = COIN_JAR_LIMITS;
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<CoinJarDesign>(COIN_JAR_DESIGNS, raw.design, DEFAULT_COIN_JAR_STYLE.design),
    sound: raw.sound !== false,
    volume: clampInt(raw.volume, volume.default, volume.min, volume.max),
    giftSize: clampInt(raw.giftSize, giftSize.default, giftSize.min, giftSize.max),
    bigGiftSize: clampInt(raw.bigGiftSize, bigGiftSize.default, bigGiftSize.min, bigGiftSize.max),
  };
}

export const INITIAL_COIN_JAR_STATE: CoinJarLiveState = { stream: "", seq: 0, gifts: [], drops: [], visible: true };

export function sanitizeCoinJarLiveState(value: unknown): CoinJarLiveState | null {
  if (!isRecord(value)) return null;
  const gifts: CoinJarGift[] = [];
  if (Array.isArray(value.gifts)) {
    for (const gift of value.gifts.slice(0, COIN_JAR_LIMITS.gifts)) {
      const g = isRecord(gift) ? gift : {};
      gifts.push({ image: safeMediaUrl(g.image), value: clampInt(g.value, 1, 0, Number.MAX_SAFE_INTEGER) });
    }
  }
  const drops: Array<[number, number]> = [];
  if (Array.isArray(value.drops)) {
    for (const drop of value.drops.slice(-COIN_JAR_LIMITS.drops)) {
      if (!Array.isArray(drop)) continue;
      const seq = clampInt(drop[0], 0, 0, Number.MAX_SAFE_INTEGER);
      const index = clampInt(drop[1], -1, -1, gifts.length - 1);
      if (seq > 0 && index >= 0) drops.push([seq, index]);
    }
  }
  drops.sort((a, b) => a[0] - b[0]);
  const last = drops[drops.length - 1]?.[0] ?? 0;
  return {
    stream: capText(value.stream, 64),
    seq: Math.max(last, clampInt(value.seq, 0, 0, Number.MAX_SAFE_INTEGER)),
    gifts,
    drops,
    visible: value.visible !== false,
  };
}

/** Gift pictures and values from a push (each sanitized; at most `max`). */
function sanitizeGiftTable(value: unknown, max: number): CoinJarGift[] {
  const gifts: CoinJarGift[] = [];
  if (!Array.isArray(value)) return gifts;
  for (const gift of value.slice(0, max)) {
    const g = isRecord(gift) ? gift : {};
    gifts.push({ image: safeMediaUrl(g.image), value: clampInt(g.value, 1, 0, Number.MAX_SAFE_INTEGER) });
  }
  return gifts;
}

/** A push older than the one remembered for the same LIVE (coin jar, gift rain, balloon, king of the hill). */
export function isStaleSeqState(
  prev: { stream?: unknown; seq?: unknown } | null,
  next: { stream?: unknown; seq?: unknown },
): boolean {
  if (!prev || typeof next.stream !== "string" || !next.stream || prev.stream !== next.stream) return false;
  return typeof prev.seq === "number" && typeof next.seq === "number" && next.seq < prev.seq;
}

// ─── Gift rain ───────────────────────────────────────────────────────────────

export const DEFAULT_GIFT_RAIN_STYLE: GiftRainStyle = {
  ...DEFAULT_OVERLAY_LOOK,
  design: "drift",
  giftSize: GIFT_RAIN_LIMITS.giftSize.default,
  bigGiftSize: GIFT_RAIN_LIMITS.bigGiftSize.default,
  speed: GIFT_RAIN_LIMITS.speed.default,
};

export function sanitizeGiftRainStyle(value: unknown): GiftRainStyle {
  const raw = isRecord(value) ? value : {};
  const { giftSize, bigGiftSize, speed } = GIFT_RAIN_LIMITS;
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<GiftRainDesign>(GIFT_RAIN_DESIGNS, raw.design, DEFAULT_GIFT_RAIN_STYLE.design),
    giftSize: clampInt(raw.giftSize, giftSize.default, giftSize.min, giftSize.max),
    bigGiftSize: clampInt(raw.bigGiftSize, bigGiftSize.default, bigGiftSize.min, bigGiftSize.max),
    speed: clampInt(raw.speed, speed.default, speed.min, speed.max),
  };
}

export const INITIAL_GIFT_RAIN_STATE: GiftRainLiveState = { stream: "", seq: 0, gifts: [], drops: [], visible: true };

export function sanitizeGiftRainLiveState(value: unknown): GiftRainLiveState | null {
  const state = sanitizeCoinJarLiveState(value);
  if (!state) return null;
  const gifts = state.gifts.slice(0, GIFT_RAIN_LIMITS.gifts);
  const drops = state.drops.filter(([, index]) => index < gifts.length).slice(-GIFT_RAIN_LIMITS.drops);
  return { ...state, gifts, drops };
}

// ─── Balloon pop ─────────────────────────────────────────────────────────────

export const DEFAULT_BALLOON_POP_STYLE: BalloonPopStyle = {
  ...DEFAULT_OVERLAY_LOOK,
  design: "party",
  sound: true,
  volume: BALLOON_POP_LIMITS.volume.default,
  giftSize: BALLOON_POP_LIMITS.giftSize.default,
};

export function sanitizeBalloonPopStyle(value: unknown): BalloonPopStyle {
  const raw = isRecord(value) ? value : {};
  const { volume, giftSize } = BALLOON_POP_LIMITS;
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<BalloonPopDesign>(BALLOON_POP_DESIGNS, raw.design, DEFAULT_BALLOON_POP_STYLE.design),
    sound: raw.sound !== false,
    volume: clampInt(raw.volume, volume.default, volume.min, volume.max),
    giftSize: clampInt(raw.giftSize, giftSize.default, giftSize.min, giftSize.max),
  };
}

export const DEFAULT_BALLOON_POP_CONFIG: BalloonPopConfig = {
  popRoses: BALLOON_POP_LIMITS.popRoses.default,
  likes: true,
};

export function sanitizeBalloonPopConfig(value: unknown): BalloonPopConfig {
  const raw = isRecord(value) ? value : {};
  const { popRoses } = BALLOON_POP_LIMITS;
  return {
    popRoses: clampInt(raw.popRoses, popRoses.default, popRoses.min, popRoses.max),
    likes: raw.likes !== false,
  };
}

export const INITIAL_BALLOON_POP_STATE: BalloonPopLiveState = {
  stream: "",
  seq: 0,
  pops: 0,
  level: 0,
  gifts: [],
  drops: [],
  visible: true,
};

export function sanitizeBalloonPopLiveState(value: unknown): BalloonPopLiveState | null {
  if (!isRecord(value)) return null;
  const gifts = sanitizeGiftTable(value.gifts, BALLOON_POP_LIMITS.gifts);
  const drops: BalloonPopLiveState["drops"] = [];
  if (Array.isArray(value.drops)) {
    for (const drop of value.drops.slice(-BALLOON_POP_LIMITS.drops)) {
      if (!Array.isArray(drop)) continue;
      const seq = clampInt(drop[0], 0, 0, Number.MAX_SAFE_INTEGER);
      const index = drop[1];
      // -1 is a like puff; anything else must point into the gift table.
      if (seq <= 0 || typeof index !== "number" || !Number.isInteger(index) || index < -1 || index >= gifts.length)
        continue;
      drops.push([seq, index, clampInt(drop[2], 0, 0, 1000), drop[3] === 1 ? 1 : 0]);
    }
  }
  drops.sort((a, b) => a[0] - b[0]);
  const last = drops[drops.length - 1]?.[0] ?? 0;
  return {
    stream: capText(value.stream, 64),
    seq: Math.max(last, clampInt(value.seq, 0, 0, Number.MAX_SAFE_INTEGER)),
    pops: clampInt(value.pops, 0, 0, Number.MAX_SAFE_INTEGER),
    level: clampInt(value.level, 0, 0, 1000),
    gifts,
    drops,
    visible: value.visible !== false,
  };
}

/** Air a gift adds to the balloon, in Roses: 1 + √coins, halved (a Rose adds 1, a Lion about 87). */
export function balloonAirOf(coins: number): number {
  return (1 + Math.sqrt(Math.max(0, coins))) / 2;
}

// ─── King of the hill ────────────────────────────────────────────────────────

export const DEFAULT_KING_OF_THE_HILL_TITLE = "King of the hill";

export const DEFAULT_KING_OF_THE_HILL_STYLE: KingOfTheHillStyle = {
  ...DEFAULT_OVERLAY_LOOK,
  design: "royal",
  title: DEFAULT_KING_OF_THE_HILL_TITLE,
  showChallenger: true,
};

export function sanitizeKingOfTheHillStyle(value: unknown): KingOfTheHillStyle {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<KingOfTheHillDesign>(KING_OF_THE_HILL_DESIGNS, raw.design, DEFAULT_KING_OF_THE_HILL_STYLE.design),
    title:
      typeof raw.title === "string" ? capText(raw.title, OVERLAY_TITLE_MAX_LENGTH) : DEFAULT_KING_OF_THE_HILL_TITLE,
    showChallenger: raw.showChallenger !== false,
  };
}

export const INITIAL_KING_OF_THE_HILL_STATE: KingOfTheHillLiveState = {
  stream: "",
  seq: 0,
  reign: 0,
  king: null,
  challengers: [],
  recent: [],
  visible: true,
};

function sanitizeKingEntry(value: unknown): KingOfTheHillEntry | null {
  if (!isRecord(value)) return null;
  const viewer = sanitizeOverlayViewer(value.viewer);
  if (!viewer) return null;
  return { viewer, score: clampInt(value.score, 0, 0, Number.MAX_SAFE_INTEGER) };
}

export function sanitizeKingOfTheHillLiveState(value: unknown): KingOfTheHillLiveState | null {
  if (!isRecord(value)) return null;
  const challengers: KingOfTheHillEntry[] = [];
  if (Array.isArray(value.challengers)) {
    for (const raw of value.challengers.slice(0, KING_OF_THE_HILL_LIMITS.challengers)) {
      const entry = sanitizeKingEntry(raw);
      if (entry) challengers.push(entry);
    }
  }
  const recent: KingOfTheHillLiveState["recent"] = [];
  if (Array.isArray(value.recent)) {
    for (const raw of value.recent.slice(-KING_OF_THE_HILL_LIMITS.recent)) {
      if (!isRecord(raw)) continue;
      const seq = clampInt(raw.seq, 0, 0, Number.MAX_SAFE_INTEGER);
      if (seq === 0) continue;
      recent.push({ seq, image: safeMediaUrl(raw.image), amount: clampInt(raw.amount, 0, 0, Number.MAX_SAFE_INTEGER) });
    }
  }
  recent.sort((a, b) => a.seq - b.seq);
  return {
    stream: capText(value.stream, 64),
    seq: Math.max(recent[recent.length - 1]?.seq ?? 0, clampInt(value.seq, 0, 0, Number.MAX_SAFE_INTEGER)),
    reign: clampInt(value.reign, 0, 0, Number.MAX_SAFE_INTEGER),
    king: sanitizeKingEntry(value.king),
    challengers: challengers.sort((a, b) => b.score - a.score),
    recent,
    visible: value.visible !== false,
  };
}

// ─── Tops ────────────────────────────────────────────────────────────────────

export function defaultLeaderStyle(title: string): LeaderStyle {
  return { ...DEFAULT_OVERLAY_LOOK, design: "card", title, showValues: true };
}
export function defaultLeaderListStyle(title: string): LeaderListStyle {
  return { ...DEFAULT_OVERLAY_LOOK, design: "list", title, showValues: true };
}

export function sanitizeLeaderStyle(value: unknown, fallbackTitle: string): LeaderStyle {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<LeaderDesign>(LEADER_DESIGNS, raw.design, "card"),
    title: typeof raw.title === "string" ? capText(raw.title, OVERLAY_TITLE_MAX_LENGTH) : fallbackTitle,
    showValues: raw.showValues !== false,
  };
}

export function sanitizeLeaderListStyle(value: unknown, fallbackTitle: string): LeaderListStyle {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<LeaderListDesign>(LEADER_LIST_DESIGNS, raw.design, "list"),
    title: typeof raw.title === "string" ? capText(raw.title, OVERLAY_TITLE_MAX_LENGTH) : fallbackTitle,
    showValues: raw.showValues !== false,
  };
}

export function sanitizeLeaderConfig(value: unknown, list: boolean): LeaderConfig {
  const raw = isRecord(value) ? value : {};
  const { min, max, default: def } = LEADER_LIMITS.count;
  return { count: list ? clampInt(raw.count, def, min, max) : 1, keepForDay: raw.keepForDay === true };
}

export function sanitizeLeaderLiveState(value: unknown): LeaderLiveState | null {
  if (!isRecord(value) || !Array.isArray(value.entries)) return null;
  const entries: LeaderEntry[] = [];
  for (const raw of value.entries.slice(0, LEADER_LIMITS.count.max)) {
    if (!isRecord(raw)) continue;
    const viewer = sanitizeOverlayViewer(raw.viewer);
    if (viewer) entries.push({ viewer, value: clampInt(raw.value, 0, 0, Number.MAX_SAFE_INTEGER) });
  }
  const { min, max } = LEADER_LIMITS.count;
  const slots = clampInt(value.slots, Math.max(min, entries.length), min, max);
  return { entries: entries.slice(0, slots), slots, visible: value.visible !== false };
}

// ─── Gift spots (top gift, top streak, last gifter) ────────────────────────────

export function defaultGiftSpotStyle(title: string, design: GiftSpotDesign = "card"): GiftSpotStyle {
  return { ...DEFAULT_OVERLAY_LOOK, design, title };
}

export function sanitizeGiftSpotStyle(value: unknown, fallbackTitle: string): GiftSpotStyle {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<GiftSpotDesign>(GIFT_SPOT_DESIGNS, raw.design, "card"),
    title: typeof raw.title === "string" ? capText(raw.title, OVERLAY_TITLE_MAX_LENGTH) : fallbackTitle,
  };
}

export function sanitizeGiftSpotLiveState(value: unknown): GiftSpotLiveState | null {
  if (!isRecord(value)) return null;
  const gift = sanitizeGift(value.gift);
  return { gift, viewer: gift ? sanitizeOverlayViewer(value.viewer) : null, visible: value.visible !== false };
}

export function sanitizeKeepForDayConfig(value: unknown): KeepForDayConfig {
  return { keepForDay: isRecord(value) && value.keepForDay === true };
}

export function sanitizeNoConfig(): NoConfig {
  return {};
}

// ─── Last viewer ─────────────────────────────────────────────────────────────

export function defaultLastViewerStyle(title: string): LastViewerStyle {
  return { ...DEFAULT_OVERLAY_LOOK, design: "pill", title };
}

export function sanitizeLastViewerStyle(value: unknown, fallbackTitle: string): LastViewerStyle {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeOverlayLook(raw),
    design: oneOf<LastViewerDesign>(LAST_VIEWER_DESIGNS, raw.design, "pill"),
    title: typeof raw.title === "string" ? capText(raw.title, OVERLAY_TITLE_MAX_LENGTH) : fallbackTitle,
  };
}

export function sanitizeLastViewerLiveState(value: unknown): LastViewerLiveState | null {
  if (!isRecord(value)) return null;
  return { viewer: sanitizeOverlayViewer(value.viewer), visible: value.visible !== false };
}

/** A viewer's initial for the picture fallback (first letter, upper-cased; "?" when none). */
export function viewerInitial(name: string): string {
  const first = [...name.trim().replace(/^@/, "")][0];
  return first ? first.toLocaleUpperCase() : "?";
}
