import { LUCKY_COMMAND_ART_PATH, LUCKY_PLAY_CAPS, type LuckyKind, isLuckyCardDesign } from "./constants";
import { buildDeck, luckyDeckSize } from "./deck";
import { formatLuckyOdds, luckyOddsFraction, luckyOddsLabels } from "./odds";
import { luckyPickWeight, luckyTotalWeight, pickWeighted } from "./pick";
import { type LuckyRandomInt, toLuckySeed } from "./prng";
import { sanitizeLuckyStyle } from "./sanitize";
import { type LuckyTimelinePlan, luckyPlayTimeline, planTimeline } from "./timeline";
import { clampPace } from "./timeline/shared";
import type {
  LuckyFireOn,
  LuckyPlayAttribution,
  LuckyPlayItem,
  LuckyPlayLocalize,
  LuckyPlayMessage,
  LuckyPlaySource,
  LuckyPlayStrings,
  LuckyPlayTimeline,
  LuckyStyle,
  LuckyTier,
} from "./types";
import { isRecord, truncateText, utf8ByteLength } from "./util";

/**
 * Assembles the `LUCKY_PLAY` frame. Desktop main calls it with English on-stream text (labels, "Spun by nick",
 * "Next up: …") plus the structured `localize` inputs the API re-renders that text from in the streamer's
 * language; the API contract test feeds it fixtures and asserts its zod schema accepts every result. Every
 * string and array is clamped to LUCKY_PLAY_CAPS, so a 1 000-char nickname or URL can never get a play
 * rejected: long text is truncated, a bad URL becomes null. Pure; never throws.
 */

/**
 * The on-stream chrome in English. Each value is also its i18n key (gettext style: English source = key, in
 * packages/i18n/locales): the API's play route renders them in the streamer's language, desktop main sends them
 * in English as the fallback. Compliance copy: never "win", "prize" or "Lucky" on stream.
 */
export const LUCKY_ON_STREAM_TEXT = {
  /** Wheel attribution. */
  spunBy: "Spun by {name}",
  /** Cards attribution. */
  drawnBy: "Drawn by {name}",
  /** The cards plate title when the streamer set none (the wheel has none). */
  pickedCard: "Picked Card!",
  /** `{names}` is luckyUpNextNames(): "Ann, Bob +4". */
  nextUp: "Next up: {names}",
} as const;

/** Viewer names the "Next up" line spells out; the rest is a count ("Ann, Bob +4"). */
export const LUCKY_UP_NEXT_MAX_NAMES = 2;
/** Upper bound of `localize.upNextMore` (a queue holds at most 500 plays per kind). */
const UP_NEXT_MAX_MORE = 99_999;

/** Fills `{token}` placeholders, leaving unknown ones as they are: the English renderer for LUCKY_ON_STREAM_TEXT. */
export function fillLuckyTemplate(template: string, params: Readonly<Record<string, string>> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? (params[name] as string) : match,
  );
}

/**
 * The `{names}` of "Next up: {names}": "Ann", "Ann, Bob", "Ann, Bob +4"; "" when no name is given. A blank name
 * is a viewer without a printable name: counted into the "+N", as sanitizeLuckyPlayLocalize does.
 */
export function luckyUpNextNames(localize: Pick<LuckyPlayLocalize, "upNextNames" | "upNextMore">): string {
  const names = localize.upNextNames.map((name) => name.trim()).filter((name) => name !== "");
  if (names.length === 0) return "";
  const more = localize.upNextMore + localize.upNextNames.length - names.length;
  return more > 0 ? `${names.join(", ")} +${more}` : names.join(", ");
}

/**
 * The frame's `localize` field, clamped like the rest of the frame, or null when there is none (an object is
 * required). Names are display text ≤ LUCKY_PLAY_CAPS.nickname, at most LUCKY_UP_NEXT_MAX_NAMES; a name past
 * those, or one that is blank once trimmed, is still a viewer waiting, so it is counted into `upNextMore` (a
 * non-string is junk and dropped). `catalogItemIds` keeps ids of `itemIds` only (when given), once each.
 * Idempotent, so the API's schema parses the builder's output to the same value. Pure; never throws.
 */
export function sanitizeLuckyPlayLocalize(value: unknown, itemIds?: Iterable<string>): LuckyPlayLocalize | null {
  if (!isRecord(value)) return null;
  const given = (Array.isArray(value.upNextNames) ? value.upNextNames : []).filter(
    (name): name is string => typeof name === "string",
  );
  const names = given.map((name) => clampText(name, LUCKY_PLAY_CAPS.nickname)).filter((name) => name !== "");
  const more =
    typeof value.upNextMore === "number" && Number.isFinite(value.upNextMore)
      ? Math.max(0, Math.floor(value.upNextMore))
      : 0;
  const blank = given.length - names.length;
  const extra = blank + Math.max(0, names.length - LUCKY_UP_NEXT_MAX_NAMES);
  const allowed = itemIds === undefined ? null : new Set(itemIds);
  const catalogItemIds = new Set<string>();
  for (const raw of Array.isArray(value.catalogItemIds) ? value.catalogItemIds : []) {
    const id = clampId(raw);
    if (id && (allowed === null || allowed.has(id))) catalogItemIds.add(id);
    if (catalogItemIds.size >= LUCKY_PLAY_CAPS.items) break;
  }
  return {
    upNextNames: names.slice(0, LUCKY_UP_NEXT_MAX_NAMES),
    upNextMore: Math.min(UP_NEXT_MAX_MORE, more + extra),
    catalogItemIds: [...catalogItemIds],
  };
}

export type LuckyPlayItemInput = {
  id: string;
  label: string;
  weight: number;
  /** True profile odds, pre-formatted. Computed from `totalWeight` when omitted. */
  oddsLabel?: string;
  imageUrl?: string | null;
  tier?: LuckyTier | null;
};

export type LuckyPlayBuildInput = {
  playId: string;
  replacesPlayId?: string | null;
  kind: LuckyKind;
  profileGameId: string;
  /** Re-sanitized for `kind`, so the snapshot (and `design` / `theme`) is always valid. */
  style: LuckyStyle;
  /** Wheel/reel: segments in entry order. Cards: the deck in slot order. */
  items: readonly LuckyPlayItemInput[];
  winnerId: string;
  seed: number;
  pace: number;
  timeline: LuckyPlayTimeline;
  /** Σ eligible PROFILE weights (cards show a subset): the denominator for computed odds. Default Σ items. */
  totalWeight?: number;
  strings?: Partial<LuckyPlayStrings>;
  attribution?: LuckyPlayAttribution | null;
  manual?: boolean;
  /** The API's localization inputs (LuckyPlayLocalize). Omitted from the frame when absent or not an object. */
  localize?: LuckyPlayLocalize | null;
};

/** No whitespace, quotes, angle brackets, backslashes or control characters anywhere in the URL. */
const HTTPS_URL = /^https:\/\/[^\s"'<>\\\p{Cc}]+$/iu;
const TIERS: readonly LuckyTier[] = ["common", "rare", "epic", "legendary"];
const SOURCES: readonly LuckyPlaySource[] = [
  "gift",
  "follow",
  "share",
  "like",
  "subscribe",
  "chat",
  "streamer",
  "test",
];

/** An https URL of at most LUCKY_PLAY_CAPS.url chars, else null. */
export function sanitizeLuckyHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  return url.length <= LUCKY_PLAY_CAPS.url && HTTPS_URL.test(url) ? url : null;
}

/** Item art: an https URL or a same-origin `/banner-overlays/commands/…` path (LUCKY_COMMAND_ART_PATH), else null. */
export function sanitizeLuckyImageUrl(value: unknown): string | null {
  if (typeof value === "string" && LUCKY_COMMAND_ART_PATH.test(value.trim())) return value.trim();
  return sanitizeLuckyHttpsUrl(value);
}

export function buildPlayMessage(input: LuckyPlayBuildInput): LuckyPlayMessage {
  const caps = LUCKY_PLAY_CAPS;
  const winnerId = clampId(input.winnerId);
  const style = sanitizeLuckyStyle(input.kind, input.style);
  const totalWeight = input.totalWeight ?? luckyTotalWeight(input.items);

  const unique = new Map<string, LuckyPlayItemInput>();
  for (const item of input.items) {
    const id = clampId(item.id);
    if (!unique.has(id)) unique.set(id, item);
  }
  let ids = [...unique.keys()];
  if (ids.length > caps.items) {
    // Keep the winner whatever its position; drop from the end otherwise.
    const others = ids.filter((id) => id !== winnerId).slice(0, ids.includes(winnerId) ? caps.items - 1 : caps.items);
    const keep = new Set(ids.includes(winnerId) ? [...others, winnerId] : others);
    ids = ids.filter((id) => keep.has(id));
  }
  const items: LuckyPlayItem[] = ids.map((id) => {
    const item = unique.get(id) as LuckyPlayItemInput;
    const weight = luckyPickWeight(item.weight);
    const oddsLabel =
      typeof item.oddsLabel === "string" && item.oddsLabel.trim()
        ? truncateText(item.oddsLabel.trim(), caps.oddsLabel)
        : formatLuckyOdds(luckyOddsFraction(weight, totalWeight));
    return {
      id,
      label: clampText(item.label, caps.label),
      weight,
      oddsLabel,
      imageUrl: sanitizeLuckyImageUrl(item.imageUrl),
      tier: item.tier && TIERS.includes(item.tier) ? item.tier : null,
    };
  });

  const durationMs = clampMs(input.timeline.durationMs);
  const message: LuckyPlayMessage = {
    type: "LUCKY_PLAY",
    v: 1,
    playId: clampId(input.playId),
    replacesPlayId: input.replacesPlayId ? clampId(input.replacesPlayId) : null,
    kind: input.kind,
    profileGameId: clampId(input.profileGameId),
    design: truncateText(style.design, caps.token),
    theme: truncateText(style.theme, caps.token),
    style,
    items,
    winnerId,
    seed: toLuckySeed(input.seed),
    pace: clampPace(input.pace),
    timeline: {
      durationMs,
      landMs: Math.min(durationMs, clampMs(input.timeline.landMs)),
      fireMs: Math.min(durationMs, clampMs(input.timeline.fireMs)),
    },
    strings: {
      attribution: clampOptional(input.strings?.attribution),
      plateTitle: clampOptional(input.strings?.plateTitle),
      upNext: clampOptional(input.strings?.upNext),
    },
    attribution: input.attribution ? clampAttribution(input.attribution) : null,
    manual: input.manual === true,
  };
  // Only the items that made the frame: a cards deck shows a subset of the entries composeLuckyPlay was given.
  const localize = sanitizeLuckyPlayLocalize(input.localize, ids);
  if (localize) message.localize = localize;

  // Unreachable within the caps (≈ 16 KB worst case); the art is the cheapest thing to lose if it ever is.
  if (utf8ByteLength(JSON.stringify(message)) > caps.bodyBytes) {
    message.items = message.items.map((item) => ({ ...item, imageUrl: null }));
  }
  return message;
}

export type LuckyComposeInput = Omit<
  LuckyPlayBuildInput,
  "items" | "winnerId" | "timeline" | "totalWeight" | "pace"
> & {
  /** The ELIGIBLE entries with their on-stream labels, in entry order (weight 0 never reaches here). */
  entries: readonly LuckyPlayItemInput[];
  /** Picks the outcome: `crypto.randomInt` in desktop main, a seeded or Math.random adapter in previews. */
  randomInt: LuckyRandomInt;
  /** Force the outcome instead (fixtures, tests). Must be one of `entries`. */
  winnerId?: string;
  pace?: number;
  fireOn?: LuckyFireOn;
};

export type LuckyComposedPlay = {
  message: LuckyPlayMessage;
  plan: LuckyTimelinePlan;
  winner: LuckyPlayItemInput;
};

/**
 * Pick → deck → plan → build, the orchestrator's steps 4-7 in one pure call: the weighted pick over the full
 * eligible list (true odds), the cards deck (winner bound by id), the timeline for the style's design and the
 * clamped frame. Odds labels are computed over all eligible entries, never the deck. Null when nothing is
 * pickable (Σw = 0; `randomInt` is then never called) or a forced `winnerId` is not eligible.
 */
export function composeLuckyPlay(input: LuckyComposeInput): LuckyComposedPlay | null {
  const { entries: given, randomInt, winnerId, pace, fireOn, ...rest } = input;
  // One entry per id (the first, as buildPlayMessage keeps): a duplicate would add its weight to the pick
  // while the frame shows a single slice or card, so the odds on stream would understate the real chance.
  const ids = new Set<string>();
  const entries: LuckyPlayItemInput[] = [];
  for (const entry of given) {
    if (ids.has(entry.id)) continue;
    ids.add(entry.id);
    entries.push(entry);
  }
  const winner =
    winnerId === undefined
      ? pickWeighted(entries, randomInt)
      : (entries.find((entry) => entry.id === winnerId && luckyPickWeight(entry.weight) > 0) ?? null);
  if (!winner) return null;
  const style = sanitizeLuckyStyle(input.kind, input.style);
  const odds = luckyOddsLabels(entries);
  const labelled = entries
    .filter((entry) => luckyPickWeight(entry.weight) > 0)
    .map((entry) => ({ ...entry, oddsLabel: entry.oddsLabel ?? odds.get(entry.id) }));
  const seed = toLuckySeed(input.seed);
  let items: LuckyPlayItemInput[] = labelled;
  if (isLuckyCardDesign(style.design)) {
    const deck = buildDeck({ eligible: labelled, winnerId: winner.id, maxCards: luckyDeckSize(style.design), seed });
    if (!deck) return null;
    items = deck.items;
  }
  const plan = planTimeline({
    kind: input.kind,
    design: style.design,
    items,
    winnerId: winner.id,
    seed,
    pace,
    holdMs: style.holdMs,
    fireOn,
  });
  if (!plan) return null;
  const message = buildPlayMessage({
    ...rest,
    style,
    items,
    winnerId: winner.id,
    seed,
    pace: plan.pace,
    timeline: luckyPlayTimeline(plan),
    totalWeight: luckyTotalWeight(entries),
  });
  return { message, plan, winner };
}

/** The UTF-8 size of a play frame, for the API's body cap and tests. */
export function luckyPlayBytes(message: LuckyPlayMessage): number {
  return utf8ByteLength(JSON.stringify(message));
}

function clampAttribution(attribution: LuckyPlayAttribution): LuckyPlayAttribution {
  const caps = LUCKY_PLAY_CAPS;
  const clamped: LuckyPlayAttribution = {
    nickname: clampText(attribution.nickname, caps.nickname),
    avatarUrl: sanitizeLuckyHttpsUrl(attribution.avatarUrl),
    source: SOURCES.includes(attribution.source) ? attribution.source : "gift",
  };
  if (typeof attribution.giftName === "string" && attribution.giftName.trim()) {
    clamped.giftName = clampText(attribution.giftName, caps.label);
  }
  if (attribution.giftImageUrl !== undefined) clamped.giftImageUrl = sanitizeLuckyHttpsUrl(attribution.giftImageUrl);
  return clamped;
}

function clampId(value: unknown): string {
  return typeof value === "string" ? truncateText(value.trim(), LUCKY_PLAY_CAPS.id) : "";
}

function clampText(value: unknown, max: number): string {
  return typeof value === "string" ? truncateText(value.trim().replace(/\s+/g, " "), max, true) : "";
}

function clampOptional(value: unknown): string | null {
  const text = clampText(value, LUCKY_PLAY_CAPS.strings);
  return text ? text : null;
}

function clampMs(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(120_000, Math.round(value))) : 0;
}
