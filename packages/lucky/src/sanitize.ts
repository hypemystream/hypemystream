import {
  LUCKY_DEFAULT_DESIGN,
  LUCKY_DEFAULT_THEME,
  LUCKY_DESIGNS,
  LUCKY_ENTRY_BOUNDS,
  LUCKY_KINDS,
  LUCKY_MAX_ENTRIES,
  LUCKY_PLATFORMS,
  LUCKY_PLAY_CONFIG_BOUNDS,
  LUCKY_STYLE_BOUNDS,
  LUCKY_THEMES,
  LUCKY_TRIGGER_TYPES,
  type LuckyDesign,
  type LuckyKind,
  type LuckyPlatform,
  type LuckyThemeId,
  type LuckyTriggerType,
} from "./constants";
import type { LuckyChallengeEntry, LuckyCommandEntry, LuckyEntry, LuckyPlayConfig, LuckyStyle } from "./types";
import { clampInt, clampNumber, isRecord, sanitizeBoolean, textLength, truncateText } from "./util";

/**
 * The sanitize-to-default contract (the banner's `sanitizeBannerStyle` pattern). Every function is pure and
 * never throws: unknown or missing input falls back to defaults and unknown keys are dropped, so old saved
 * configs and older OBS pages never crash.
 */

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export const DEFAULT_LUCKY_STYLE: Readonly<Record<LuckyKind, Readonly<LuckyStyle>>> = {
  wheel: {
    design: LUCKY_DEFAULT_DESIGN.wheel,
    theme: LUCKY_DEFAULT_THEME,
    accent: null,
    title: "",
    showAttribution: true,
    showOdds: false,
    holdMs: 2200,
    sound: { enabled: true, volume: 0.5 },
  },
  cards: {
    design: LUCKY_DEFAULT_DESIGN.cards,
    theme: LUCKY_DEFAULT_THEME,
    accent: null,
    title: "",
    showAttribution: true,
    showOdds: true,
    holdMs: 1600,
    sound: { enabled: true, volume: 0.5 },
  },
};

export const DEFAULT_LUCKY_PLAY_CONFIG: Readonly<LuckyPlayConfig> = {
  maxQueue: LUCKY_PLAY_CONFIG_BOUNDS.maxQueue.default,
  overflow: "instant",
  maxInstantBacklog: LUCKY_PLAY_CONFIG_BOUNDS.maxInstantBacklog.default,
  gapMs: LUCKY_PLAY_CONFIG_BOUNDS.gapMs.default,
  fireOn: "land",
  fastMode: true,
};

export function isLuckyKind(value: unknown): value is LuckyKind {
  return (LUCKY_KINDS as readonly unknown[]).includes(value);
}

export function isLuckyPlatform(value: unknown): value is LuckyPlatform {
  return (LUCKY_PLATFORMS as readonly unknown[]).includes(value);
}

export function isLuckyTriggerType(value: unknown): value is LuckyTriggerType {
  return (LUCKY_TRIGGER_TYPES as readonly unknown[]).includes(value);
}

export function isLuckyThemeId(value: unknown): value is LuckyThemeId {
  return (LUCKY_THEMES as readonly unknown[]).includes(value);
}

/**
 * True when `value` is one of `kind`'s shipped designs (a wheel design is not a valid cards design). False,
 * never a throw, for a kind this build does not know: the stage calls it on frames from the wire.
 */
export function isLuckyDesignFor(kind: LuckyKind, value: unknown): value is LuckyDesign {
  return isLuckyKind(kind) && (LUCKY_DESIGNS[kind] as readonly unknown[]).includes(value);
}

/** The design if `kind` ships it, else the kind's default (`classic` / `spotlight`). */
export function luckyDesignOrDefault(kind: LuckyKind, value: unknown): LuckyDesign {
  return isLuckyDesignFor(kind, value) ? value : LUCKY_DEFAULT_DESIGN[kind];
}

export function sanitizeLuckyStyle(kind: LuckyKind, value: unknown): LuckyStyle {
  const raw = isRecord(value) ? value : {};
  const sound = isRecord(raw.sound) ? raw.sound : {};
  const fallback = DEFAULT_LUCKY_STYLE[kind];
  return {
    design: luckyDesignOrDefault(kind, raw.design),
    theme: isLuckyThemeId(raw.theme) ? raw.theme : fallback.theme,
    accent: typeof raw.accent === "string" && HEX_COLOR.test(raw.accent) ? raw.accent.toLowerCase() : null,
    title:
      typeof raw.title === "string" ? truncateText(raw.title.trim(), LUCKY_STYLE_BOUNDS.titleMaxLength).trim() : "",
    showAttribution: sanitizeBoolean(raw.showAttribution, fallback.showAttribution),
    showOdds: sanitizeBoolean(raw.showOdds, fallback.showOdds),
    holdMs: clampInt(raw.holdMs, fallback.holdMs, LUCKY_STYLE_BOUNDS.holdMs.min, LUCKY_STYLE_BOUNDS.holdMs.max),
    sound: {
      enabled: sanitizeBoolean(sound.enabled, fallback.sound.enabled),
      volume: clampNumber(
        sound.volume,
        fallback.sound.volume,
        LUCKY_STYLE_BOUNDS.volume.min,
        LUCKY_STYLE_BOUNDS.volume.max,
      ),
    },
  };
}

export function sanitizeLuckyPlayConfig(value: unknown): LuckyPlayConfig {
  const raw = isRecord(value) ? value : {};
  const { maxQueue, maxInstantBacklog, gapMs } = LUCKY_PLAY_CONFIG_BOUNDS;
  return {
    maxQueue: clampInt(raw.maxQueue, maxQueue.default, maxQueue.min, maxQueue.max),
    overflow: raw.overflow === "drop" ? "drop" : "instant",
    maxInstantBacklog: clampInt(
      raw.maxInstantBacklog,
      maxInstantBacklog.default,
      maxInstantBacklog.min,
      maxInstantBacklog.max,
    ),
    gapMs: clampInt(raw.gapMs, gapMs.default, gapMs.min, gapMs.max),
    fireOn: raw.fireOn === "start" ? "start" : "land",
    fastMode: sanitizeBoolean(raw.fastMode, DEFAULT_LUCKY_PLAY_CONFIG.fastMode),
  };
}

/**
 * Sanitizes a saved or submitted entry list:
 * - non-array → `[]`; missing `type` → `"command"`; unknown types are dropped;
 * - a command entry needs a non-empty `commandCode` (≤ 100), a challenge a non-empty label, else dropped;
 * - ids are strings ≤ 64; a missing id becomes `e<index>`, duplicates get a deterministic `-2`, `-3`… suffix;
 * - weight, recurrence and delay are clamped to LUCKY_ENTRY_BOUNDS; params become string → string;
 * - the list is truncated at LUCKY_MAX_ENTRIES[kind].
 */
export function sanitizeLuckyEntries(kind: LuckyKind, value: unknown): LuckyEntry[] {
  if (!Array.isArray(value)) return [];
  const max = LUCKY_MAX_ENTRIES[kind];
  const used = new Set<string>();
  const entries: LuckyEntry[] = [];
  for (let index = 0; index < value.length && entries.length < max; index++) {
    const entry = sanitizeEntry(value[index], index);
    if (!entry) continue;
    entry.id = uniqueId(entry.id, used);
    used.add(entry.id);
    entries.push(entry);
  }
  return entries;
}

/** A new command entry with the default weight, one repetition and no delay. */
export function createLuckyCommandEntry(input: {
  id: string;
  commandId: string | null;
  commandCode: string;
  commandParams?: Record<string, string>;
  weight?: number;
}): LuckyCommandEntry {
  const { weight, recurrence, delayMs } = LUCKY_ENTRY_BOUNDS;
  return {
    type: "command",
    id: input.id,
    weight: clampInt(input.weight, weight.default, weight.min, weight.max),
    label: null,
    enabled: true,
    commandId: input.commandId,
    commandCode: input.commandCode,
    commandParams: sanitizeParams(input.commandParams),
    keyboardKeys: null,
    keyboardDurationMs: null,
    recurrence: recurrence.default,
    delayMs: delayMs.default,
  };
}

/** A new label-only streamer challenge. The label is trimmed to 32 chars. */
export function createLuckyChallengeEntry(input: { id: string; label: string; weight?: number }): LuckyChallengeEntry {
  const { weight, labelMaxLength } = LUCKY_ENTRY_BOUNDS;
  return {
    type: "challenge",
    id: input.id,
    weight: clampInt(input.weight, weight.default, weight.min, weight.max),
    label: truncateText(input.label.trim(), labelMaxLength).trim(),
    enabled: true,
  };
}

function sanitizeEntry(value: unknown, index: number): LuckyEntry | null {
  if (!isRecord(value)) return null;
  const type = value.type === undefined ? "command" : value.type;
  const bounds = LUCKY_ENTRY_BOUNDS;
  const id = sanitizeId(value.id) ?? `e${index}`;
  const weight = clampInt(value.weight, bounds.weight.default, bounds.weight.min, bounds.weight.max);
  const enabled = sanitizeBoolean(value.enabled, true);
  const label = typeof value.label === "string" ? truncateText(value.label.trim(), bounds.labelMaxLength).trim() : "";

  if (type === "challenge") {
    if (!label) return null;
    return { type, id, weight, label, enabled };
  }
  if (type !== "command") return null;

  const commandCode = typeof value.commandCode === "string" ? value.commandCode.trim() : "";
  if (!commandCode || textLength(commandCode) > bounds.commandCodeMaxLength) return null;
  const commandId =
    typeof value.commandId === "string" &&
    value.commandId.trim() &&
    textLength(value.commandId.trim()) <= bounds.commandIdMaxLength
      ? value.commandId.trim()
      : null;
  const keyboardDurationMs =
    typeof value.keyboardDurationMs === "number" && Number.isFinite(value.keyboardDurationMs)
      ? clampInt(value.keyboardDurationMs, 0, bounds.keyboardDurationMs.min, bounds.keyboardDurationMs.max)
      : null;

  return {
    type,
    id,
    weight,
    label: label || null,
    enabled,
    commandId,
    commandCode,
    commandParams: sanitizeParams(value.commandParams),
    keyboardKeys: sanitizeKeyboardKeys(value.keyboardKeys),
    keyboardDurationMs,
    recurrence: clampInt(value.recurrence, bounds.recurrence.default, bounds.recurrence.min, bounds.recurrence.max),
    delayMs: clampInt(value.delayMs, bounds.delayMs.default, bounds.delayMs.min, bounds.delayMs.max),
  };
}

function sanitizeId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? truncateText(trimmed, LUCKY_ENTRY_BOUNDS.idMaxLength) : null;
}

function uniqueId(id: string, used: ReadonlySet<string>): string {
  if (!used.has(id)) return id;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${truncateText(id, LUCKY_ENTRY_BOUNDS.idMaxLength - suffix.length)}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}

/**
 * string → string, at most 20 keys (key ≤ 64, value ≤ 200). Numbers and booleans are coerced with String;
 * anything else is dropped. A JSON-object string (the mapping rows' storage shape) is parsed first.
 */
function sanitizeParams(value: unknown): Record<string, string> {
  let source = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return {};
    }
  }
  if (!isRecord(source)) return {};
  const { maxKeys, keyMaxLength, valueMaxLength } = LUCKY_ENTRY_BOUNDS.params;
  const params: Record<string, string> = {};
  let count = 0;
  for (const [key, raw] of Object.entries(source)) {
    if (count >= maxKeys) break;
    if (!key || key === "__proto__" || textLength(key) > keyMaxLength) continue;
    let text: string;
    if (typeof raw === "string") text = raw;
    else if ((typeof raw === "number" && Number.isFinite(raw)) || typeof raw === "boolean") text = String(raw);
    else continue;
    params[key] = truncateText(text, valueMaxLength);
    count++;
  }
  return params;
}

function sanitizeKeyboardKeys(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const { maxKeys, keyMaxLength } = LUCKY_ENTRY_BOUNDS.keyboardKeys;
  const keys = value
    .filter((key): key is string => typeof key === "string")
    .map((key) => key.trim())
    .filter((key) => key.length > 0 && textLength(key) <= keyMaxLength)
    .slice(0, maxKeys);
  return keys.length > 0 ? keys : null;
}
