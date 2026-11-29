import {
  PLAN_GATED_OVERLAY_TYPES,
  type PlanGatedOverlayType,
  STREAM_OVERLAY_MAX_PER_USER,
  type StreamOverlayType,
} from "./constants";
import { STREAM_OVERLAY_REGISTRY } from "./registry";
import type { StreamOverlayStyleMap } from "./types";

/**
 * What a streamer's plan lets them do with overlays. The API resolves it from the entitlements (`overlays.designs`,
 * `overlays.styling`, `overlays.count`) and sends it with the list; the OBS page is sent the look already applied, so
 * it never needs this. Locked choices are KEPT in storage, never deleted: an upgrade brings them straight back.
 *
 * - Without `designs`, every overlay draws its type's basic design (STREAM_OVERLAY_BASIC_DESIGN).
 * - Without `styling`, every overlay uses its type's default font, size, colours and goal-reached effect.
 * - Words, titles, goals, per-game goals, when-reached, game events, sounds and timings are never locked.
 * - `maxOverlays`: how many overlays they can have. Past it after a downgrade, the extra ones (the bottom of their
 *   list) are kept but locked: hidden on stream and never run, until they upgrade or delete some.
 */
export type StreamOverlayAccess = {
  designs: boolean;
  styling: boolean;
  maxOverlays: number;
  /** `overlays.coin_jar`: the coin jar overlay. Without it a coin jar can't be made, and one made before is locked. */
  coinJar: boolean;
  /** `overlays.gift_rain`, `overlays.balloon_pop`, `overlays.king_of_the_hill`: the same rule. Absent (an older API) = allowed. */
  giftRain?: boolean;
  balloonPop?: boolean;
  kingOfTheHill?: boolean;
};

/** Each plan-gated type's flag in StreamOverlayAccess (and its `overlays.<type>` capability). */
export const PLAN_GATED_ACCESS_KEY: Record<
  PlanGatedOverlayType,
  "coinJar" | "giftRain" | "balloonPop" | "kingOfTheHill"
> = {
  coin_jar: "coinJar",
  gift_rain: "giftRain",
  balloon_pop: "balloonPop",
  king_of_the_hill: "kingOfTheHill",
};

/** Everything unlocked (tests, previews, and older APIs that don't send `access`). */
export const FULL_STREAM_OVERLAY_ACCESS: StreamOverlayAccess = {
  designs: true,
  styling: true,
  maxOverlays: STREAM_OVERLAY_MAX_PER_USER,
  coinJar: true,
  giftRain: true,
  balloonPop: true,
  kingOfTheHill: true,
};

/** Nothing unlocked: the free look (the fallback when the plan can't be read). */
export const BASIC_STREAM_OVERLAY_ACCESS: StreamOverlayAccess = {
  designs: false,
  styling: false,
  maxOverlays: STREAM_OVERLAY_MAX_PER_USER,
  coinJar: false,
  giftRain: false,
  balloonPop: false,
  kingOfTheHill: false,
};

/**
 * The one design each type keeps without `overlays.designs`: the simplest one that still does the job. Goals keep
 * the thin line (the "text" design has no bar at all); everything else keeps its plain text design.
 */
export const STREAM_OVERLAY_BASIC_DESIGN: { [T in StreamOverlayType]: StreamOverlayStyleMap[T]["design"] } = {
  like_goal: "line",
  share_goal: "line",
  follower_goal: "line",
  coin_goal: "line",
  follower_alert: "text",
  top_gifter: "text",
  top_gifters: "text",
  top_liker: "text",
  top_likers: "text",
  top_gift: "text",
  top_streak: "text",
  last_gifter: "text",
  last_follower: "text",
  last_sharer: "text",
  last_liker: "text",
  coin_jar: "classic",
  gift_rain: "drift",
  balloon_pop: "party",
  king_of_the_hill: "royal",
};

/** The look keys `overlays.styling` unlocks (`celebrate` only exists on the goal types). */
export const STREAM_OVERLAY_STYLING_KEYS = [
  "font",
  "size",
  "palette",
  "customColors",
  "textColor",
  "celebrate",
  // The like goal's text options (#208).
  "width",
  "outline",
  "outlineColor",
  "textBg",
] as const;
export type StreamOverlayStylingKey = (typeof STREAM_OVERLAY_STYLING_KEYS)[number];

/** The style keys this access can't change (`design` and/or the look keys). */
export function lockedStyleKeys(access: StreamOverlayAccess): string[] {
  return [...(access.designs ? [] : ["design"]), ...(access.styling ? [] : STREAM_OVERLAY_STYLING_KEYS)];
}

/** Whether a design may be picked for a type. */
export function isStreamOverlayDesignAllowed(type: StreamOverlayType, design: string, access: StreamOverlayAccess) {
  return access.designs || STREAM_OVERLAY_BASIC_DESIGN[type] === design;
}

/**
 * The style as it draws for this access: the basic design without `designs`, the type's default look without
 * `styling`. Everything else (words, title, sound…) is the streamer's own. Returns the same object when nothing is
 * locked.
 */
export function effectiveStreamOverlayStyle<T extends StreamOverlayType>(
  type: T,
  style: StreamOverlayStyleMap[T],
  access: StreamOverlayAccess,
): StreamOverlayStyleMap[T] {
  if (access.designs && access.styling) return style;
  const next: Record<string, unknown> = { ...style };
  if (!access.designs) next.design = STREAM_OVERLAY_BASIC_DESIGN[type];
  if (!access.styling) {
    const defaults = STREAM_OVERLAY_REGISTRY[type].defaultStyle as unknown as Record<string, unknown>;
    for (const key of STREAM_OVERLAY_STYLING_KEYS) {
      if (key in defaults) next[key] = defaults[key];
    }
  }
  return next as StreamOverlayStyleMap[T];
}

/**
 * A style patch with the locked keys taken out (the API's save path): the stored choice stays as it was, so a
 * downgrade never loses it and an upgrade brings it back.
 */
export function withoutLockedStyleKeys(
  patch: Record<string, unknown>,
  access: StreamOverlayAccess,
): Record<string, unknown> {
  const locked = lockedStyleKeys(access);
  if (locked.length === 0) return patch;
  return Object.fromEntries(Object.entries(patch).filter(([key]) => !locked.includes(key)));
}

/** A new overlay's starting style: the type's default, on the basic design when designs are locked. */
export function startingStreamOverlayStyle<T extends StreamOverlayType>(
  type: T,
  access: StreamOverlayAccess,
): StreamOverlayStyleMap[T] {
  const style = STREAM_OVERLAY_REGISTRY[type].defaultStyle;
  return access.designs ? style : { ...style, design: STREAM_OVERLAY_BASIC_DESIGN[type] };
}

/**
 * The overlays locked for this plan (kept, hidden on stream, never run): any of a type it doesn't include (a coin jar
 * without `overlays.coin_jar`), and those past its limit, by the list order (sortOrder, then oldest first).
 */
export function lockedStreamOverlayIds(
  overlays: ReadonlyArray<{ id: string; sortOrder: number; createdAt: string; type?: string }>,
  maxOverlays: number,
  lockedTypes: readonly string[] = [],
): Set<string> {
  const locked = new Set(overlays.filter((o) => o.type && lockedTypes.includes(o.type)).map((o) => o.id));
  if (overlays.length <= maxOverlays) return locked;
  const ordered = [...overlays].sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
  for (const overlay of ordered.slice(Math.max(0, maxOverlays))) locked.add(overlay.id);
  return locked;
}

/** The overlay types this access doesn't include (a plan-gated type whose flag is false). */
export function lockedStreamOverlayTypes(
  access: Partial<Pick<StreamOverlayAccess, "coinJar" | "giftRain" | "balloonPop" | "kingOfTheHill">>,
): StreamOverlayType[] {
  return PLAN_GATED_OVERLAY_TYPES.filter((type) => access[PLAN_GATED_ACCESS_KEY[type]] === false);
}

/** Whether this access includes the type (every type that isn't plan-gated always is). */
export function isStreamOverlayTypeIncluded(
  type: StreamOverlayType,
  access: Partial<Pick<StreamOverlayAccess, "coinJar" | "giftRain" | "balloonPop" | "kingOfTheHill">>,
): boolean {
  return !lockedStreamOverlayTypes(access).includes(type);
}
