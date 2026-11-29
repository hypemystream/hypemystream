import { z } from "zod";
import { eventPoolSchema } from "./event-pool";
import { DAY_MS, MINUTE_MS, audioUploadRef, clamped, intIn, nullAsAbsent, platformOrTiktok } from "./shared";

export const TRIGGER_TYPES = ["follower", "gift", "share", "like", "chat_command", "subscribe"] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

/**
 * Product limits for a trigger mapping's integer fields. Every column is a Postgres `integer`, so
 * without an upper bound a typo'd 13-digit value used to reach the DB and 500 (#1558). The limits
 * are generous for real use; the desktop editor imports them and clamps with `clampToLimit` before saving.
 */
export const TRIGGER_MAPPING_LIMITS = {
  likesRequired: { min: 1, max: 10_000 },
  /**
   * Each repetition is a separate staggered command. Production usage (2026-10-18) runs to 5,000 on
   * spawn-type commands, so this bound only rejects overflow and junk; the product limit is deferred
   * to the dispatch rework that collapses repeats into one call (#1573 / #1578).
   */
  recurrence: { min: 1, max: 10_000 },
  delayMs: { min: 0, max: 10 * MINUTE_MS },
  cooldownMs: { min: 0, max: DAY_MS },
  userCooldownMs: { min: 0, max: DAY_MS },
  keyboardDurationMs: { min: 0, max: MINUTE_MS },
} as const;

const L = TRIGGER_MAPPING_LIMITS;

const mappingFields = {
  trigger: z.enum(TRIGGER_TYPES),
  giftId: z.string().nullish(),
  commandId: z.string().nullish(),
  /** A string[] from JS callers, or an already-stringified JSON array; stored as JSON text. */
  keyboardKeys: z
    .union([
      z.array(z.unknown()).transform((keys) => JSON.stringify(keys.map((k) => String(k).toLowerCase()))),
      z.string(),
    ])
    .nullish(),
  /** Nullable column: null clears it. */
  keyboardDurationMs: intIn(L.keyboardDurationMs).nullish(),
  commandParams: z.string().nullish(),
  audioUploadId: audioUploadRef,
  volume: clamped(0, 1, false),
  likesRequired: nullAsAbsent(intIn(L.likesRequired)),
  recurrence: nullAsAbsent(intIn(L.recurrence)),
  delayMs: nullAsAbsent(intIn(L.delayMs)),
  repeatSoundOnCombo: z.boolean().optional(),
  chatCommand: z.string().nullish(),
  cooldownMs: nullAsAbsent(intIn(L.cooldownMs)),
  userCooldownMs: nullAsAbsent(intIn(L.userCooldownMs)),
  priority: clamped(0, 100, true),
  subscribersOnly: z.boolean().optional(),
  /** A random event pool (null clears it back to one event). See `event-pool.ts`. */
  eventPool: eventPoolSchema.nullish(),
};

export const createTriggerMappingSchema = z
  .object({
    gameId: z.string().min(1, "gameId is required."),
    platform: platformOrTiktok,
    ...mappingFields,
  })
  .refine((m) => m.trigger !== "chat_command" || !!m.chatCommand?.trim(), {
    message: "chatCommand is required when trigger is chat_command.",
    path: ["chatCommand"],
  });

export const updateTriggerMappingSchema = z.object({ ...mappingFields, enabled: z.boolean().optional() }).partial();
