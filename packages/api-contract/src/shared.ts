import { z } from "zod";
import { LIVE_PLATFORMS, type LivePlatform } from "./platforms";

export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

export type IntLimit = { min: number; max: number };

/** Clamps a parsed number input to a field's limits, rounding and mapping NaN (a cleared input) to `fallback`. */
export function clampToLimit(raw: number, limit: IntLimit, fallback = limit.min): number {
  if (!Number.isFinite(raw)) return fallback;
  return Math.max(limit.min, Math.min(limit.max, Math.round(raw)));
}

/** Rounds (callers derive ms from fractional seconds) and rejects anything outside the range. */
export const intIn = ({ min, max }: IntLimit) =>
  z.number().finite().transform(Math.round).pipe(z.number().int().min(min).max(max));

/**
 * Rounds, lifts anything under `min` to `min` (the pre-schema clamp, which older desktop builds still
 * rely on: they send raw `0` / negative values) and rejects anything over `max` (the overflow guard).
 */
export const clampLowRejectHigh = ({ min, max }: IntLimit) =>
  z
    .number()
    .finite()
    .transform(Math.round)
    .pipe(z.number().int().max(max))
    .transform((v) => Math.max(min, v));

/**
 * A reference to an audio upload. `""` (a cleared picker) means the same as `null`: no sound. Absent
 * stays undefined so PATCH leaves the column alone; the ownership check runs on the id if there is one.
 */
export const audioUploadRef = z
  .string()
  .nullish()
  .transform((s) => (s === undefined ? undefined : s || null));

/**
 * The editor serializes a cleared number input (NaN) as JSON `null`. For NOT NULL columns that has
 * always meant "not provided" (PATCH leaves the column alone, POST uses the default), so keep it.
 */
export const nullAsAbsent = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === null ? undefined : v), schema.optional());

/** A number silently clamped into range (the pre-schema behaviour for fields that always had both bounds). */
export const clamped = (min: number, max: number, round: boolean) =>
  nullAsAbsent(
    z
      .number()
      .finite()
      .transform((v) => Math.max(min, Math.min(max, round ? Math.round(v) : v))),
  );

/** Unrecognized/legacy callers (no platform field) fall back to tiktok, matching the DB default. */
export const platformOrTiktok = z
  .unknown()
  .transform((p): LivePlatform => (LIVE_PLATFORMS.includes(p as LivePlatform) ? (p as LivePlatform) : "tiktok"));

/** A trimmed string; null when sent as null or blank; undefined (left alone on PATCH) when absent. */
export const trimmedOrNull = z
  .string()
  .nullish()
  .transform((s) => {
    if (s === undefined) return undefined;
    const trimmed = s?.trim() ?? "";
    return trimmed.length > 0 ? trimmed : null;
  });

/** First issue as "field: message", so a 400 tells the caller which value to fix. */
export function describeIssue(error: z.ZodError, fallback = "Invalid request body."): string {
  const issue = error.issues[0];
  if (!issue) return fallback;
  return issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message;
}

/** Drops keys a schema left as undefined (absent or null-as-absent) so PATCH only touches sent fields. */
export function definedOnly<T extends Record<string, unknown>>(obj: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}
