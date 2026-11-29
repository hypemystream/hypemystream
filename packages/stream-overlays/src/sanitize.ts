import {
  isStreamOverlayFontKey,
  LIKE_GOAL_DESIGNS,
  LIKE_GOAL_LIMITS,
  LIKE_GOAL_ON_COMPLETE,
  LIKE_GOAL_OUTLINES,
  LIKE_GOAL_TEXT_BGS,
  LIKE_GOAL_WIDTHS,
  OVERLAY_EFFECTS,
  OVERLAY_PALETTE_IDS,
  OVERLAY_PALETTES,
  OVERLAY_SIZES,
  type OverlayPaletteId,
} from "./constants";
import type {
  LikeGoalDefaultConfig,
  LikeGoalEvent,
  LikeGoalGameConfig,
  LikeGoalLiveState,
  LikeGoalRule,
  LikeGoalStyle,
  OverlaySound,
} from "./types";

/**
 * Defaults and sanitizers. Every stored or received value goes through one of these, so a bad or older value never
 * breaks a page: unknown keys are dropped, out-of-range numbers clamped, unknown enums fall back to the default.
 */

export const DEFAULT_LIKE_GOAL_TEMPLATE = "{current} / {goal} - {label}";

export const DEFAULT_LIKE_GOAL_STYLE: LikeGoalStyle = {
  design: "pill",
  template: DEFAULT_LIKE_GOAL_TEMPLATE,
  font: "inter",
  size: "m",
  palette: "sunset",
  customColors: ["#FF5C8A", "#F59A3C"],
  textColor: "#FFFFFF",
  celebrate: "glow",
  width: "normal",
  outline: "normal",
  outlineColor: "#000000",
  textBg: "none",
  sound: null,
  volume: LIKE_GOAL_LIMITS.volume.default,
};

export const DEFAULT_LIKE_GOAL_LABEL = "Like goal";

export const DEFAULT_LIKE_GOAL_DEFAULT_CONFIG: LikeGoalDefaultConfig = {
  goal: 1_000,
  onComplete: "add",
  addAmount: null,
  label: DEFAULT_LIKE_GOAL_LABEL,
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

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

/** Trim and cap a string (by code point, so an emoji is never cut in half). */
export function capText(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  // Control characters (newlines, tabs) never belong in a one-line label.
  const cleaned = [...value.replace(/\p{Cc}/gu, " ")].slice(0, max).join("");
  return cleaned.trim();
}

function hexOr(value: unknown, fallback: string): string {
  return typeof value === "string" && HEX_COLOR.test(value.trim()) ? value.trim().toUpperCase() : fallback;
}

/** An https URL for a picture or a sound (no spaces or quotes, at most 2,048 characters), else null. */
export function safeMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (/^data:audio\/(?:mpeg|wav|ogg|webm);base64,(?:[a-z0-9+/]{4})*(?:[a-z0-9+/]{2}==|[a-z0-9+/]{3}=)?$/i.test(url)) {
    return url;
  }
  if (url.length === 0 || url.length > 2048 || /[\s"'<>\\]/.test(url)) return null;
  return /^https:\/\/[^/]+/i.test(url) ? url : null;
}

/** A sound from the streamer's library, or null (not an object, no id, or not an https URL). */
export function sanitizeOverlaySound(value: unknown): OverlaySound | null {
  if (!isRecord(value)) return null;
  const url = safeMediaUrl(value.url);
  const id = typeof value.id === "string" ? value.id.trim().slice(0, 200) : "";
  if (!url || !id) return null;
  return { id, url, name: capText(value.name, 120) || "Sound" };
}

export function sanitizeLikeGoalStyle(value: unknown): LikeGoalStyle {
  const raw = isRecord(value) ? value : {};
  const d = DEFAULT_LIKE_GOAL_STYLE;
  const custom = Array.isArray(raw.customColors) ? raw.customColors : [];
  const template = capText(raw.template, LIKE_GOAL_LIMITS.templateMaxLength);
  return {
    design: oneOf(LIKE_GOAL_DESIGNS, raw.design, d.design),
    // An empty template would draw nothing at all: keep the default words instead.
    template: template || d.template,
    font: isStreamOverlayFontKey(raw.font) ? raw.font : d.font,
    size: oneOf(OVERLAY_SIZES, raw.size, d.size),
    palette: raw.palette === "custom" ? "custom" : oneOf<OverlayPaletteId>(OVERLAY_PALETTE_IDS, raw.palette, "sunset"),
    customColors: [hexOr(custom[0], d.customColors[0]), hexOr(custom[1], d.customColors[1])],
    textColor: hexOr(raw.textColor, d.textColor),
    // The classic bar's `flash` breaks the no-flashing rule: it reads as the gentle glow.
    celebrate: raw.celebrate === "flash" ? "glow" : oneOf(OVERLAY_EFFECTS, raw.celebrate, d.celebrate),
    width: oneOf(LIKE_GOAL_WIDTHS, raw.width, d.width),
    outline: oneOf(LIKE_GOAL_OUTLINES, raw.outline, d.outline),
    outlineColor: hexOr(raw.outlineColor, d.outlineColor),
    textBg: oneOf(LIKE_GOAL_TEXT_BGS, raw.textBg, d.textBg),
    sound: sanitizeOverlaySound(raw.sound),
    volume: clampInt(raw.volume, d.volume, LIKE_GOAL_LIMITS.volume.min, LIKE_GOAL_LIMITS.volume.max),
  };
}

/** The bar's colour pair for a style. */
export function likeGoalColors(style: Pick<LikeGoalStyle, "palette" | "customColors">): readonly [string, string] {
  return style.palette === "custom" ? style.customColors : OVERLAY_PALETTES[style.palette];
}

function sanitizeRule(raw: Record<string, unknown>, fallback: LikeGoalRule): LikeGoalRule {
  const { goal, addAmount } = LIKE_GOAL_LIMITS;
  const onComplete = oneOf(LIKE_GOAL_ON_COMPLETE, raw.onComplete, fallback.onComplete);
  const add =
    raw.addAmount === null || raw.addAmount === undefined
      ? null
      : clampInt(raw.addAmount, Number.NaN, addAmount.min, addAmount.max);
  return {
    goal: clampInt(raw.goal, fallback.goal, goal.min, goal.max),
    // "Start over" (the plan's `restart`) became "Add more" with the goal's own size (user decision).
    ...(raw.onComplete === "restart"
      ? { onComplete: "add" as const, addAmount: null }
      : { onComplete, addAmount: Number.isNaN(add) ? null : add }),
  };
}

export function sanitizeLikeGoalEvent(value: unknown): LikeGoalEvent | null {
  if (!isRecord(value)) return null;
  const commandId = typeof value.commandId === "string" ? value.commandId.trim() : "";
  const commandCode = typeof value.commandCode === "string" ? value.commandCode.trim() : "";
  if (!commandCode && !commandId) return null;
  const params: Record<string, string> = {};
  if (isRecord(value.commandParams)) {
    for (const [key, raw] of Object.entries(value.commandParams).slice(0, LIKE_GOAL_LIMITS.maxParams)) {
      if (!key || key.length > 100) continue;
      if (typeof raw === "string") params[key] = raw.slice(0, LIKE_GOAL_LIMITS.paramMaxLength);
      else if (typeof raw === "number" || typeof raw === "boolean") params[key] = String(raw);
    }
  }
  return {
    commandId: commandId.slice(0, 200),
    commandCode: commandCode.slice(0, 200),
    commandParams: params,
    times: clampInt(value.times, 1, LIKE_GOAL_LIMITS.times.min, LIKE_GOAL_LIMITS.times.max),
  };
}

/** `fallbackGoal`: the type's own default goal (a share goal's 50, not the like goal's 1,000) for a missing value. */
export function sanitizeLikeGoalGameConfig(
  value: unknown,
  fallbackLabel = DEFAULT_LIKE_GOAL_LABEL,
  fallbackGoal = DEFAULT_LIKE_GOAL_DEFAULT_CONFIG.goal,
): LikeGoalGameConfig {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeRule(raw, { ...DEFAULT_LIKE_GOAL_DEFAULT_CONFIG, goal: fallbackGoal }),
    label: capText(raw.label, LIKE_GOAL_LIMITS.labelMaxLength, fallbackLabel),
    event: sanitizeLikeGoalEvent(raw.event),
  };
}

export function sanitizeLikeGoalDefaultConfig(
  value: unknown,
  fallbackGoal = DEFAULT_LIKE_GOAL_DEFAULT_CONFIG.goal,
): LikeGoalDefaultConfig {
  const raw = isRecord(value) ? value : {};
  return {
    ...sanitizeRule(raw, { ...DEFAULT_LIKE_GOAL_DEFAULT_CONFIG, goal: fallbackGoal }),
    label: capText(raw.label, LIKE_GOAL_LIMITS.labelMaxLength, DEFAULT_LIKE_GOAL_LABEL),
  };
}

export function sanitizeOverlayName(value: unknown, fallback: string): string {
  return capText(value, LIKE_GOAL_LIMITS.nameMaxLength) || fallback;
}

/** A received live state (OBS page, progress route). Numbers are clamped to sane, non-negative integers. */
export function sanitizeLikeGoalLiveState(value: unknown): LikeGoalLiveState | null {
  if (!isRecord(value)) return null;
  const max = Number.MAX_SAFE_INTEGER;
  const goal = clampInt(value.goal, Number.NaN, 1, max);
  if (Number.isNaN(goal)) return null;
  const current = clampInt(value.current, 0, 0, max);
  return {
    current,
    goal,
    from: Math.min(clampInt(value.from, 0, 0, max), Math.max(0, goal - 1)),
    label: capText(value.label, LIKE_GOAL_LIMITS.labelMaxLength),
    reached: value.reached === true,
    visible: value.visible !== false,
  };
}

/** The state a page shows before desktop has pushed any numbers: the "Other games" goal at 0. */
export function initialLikeGoalState(config: LikeGoalDefaultConfig, visible: boolean): LikeGoalLiveState {
  return { current: 0, goal: config.goal, from: 0, label: config.label, reached: false, visible };
}
