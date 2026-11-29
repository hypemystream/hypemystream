import { z } from "zod";
import {
  DAY_MS,
  MINUTE_MS,
  audioUploadRef,
  clampLowRejectHigh,
  clamped,
  nullAsAbsent,
  platformOrTiktok,
  trimmedOrNull,
} from "./shared";

export const JUMPSCARE_TRIGGERS = ["gift", "follower", "share", "like", "chat_command"] as const;
export type JumpscareTriggerType = (typeof JUMPSCARE_TRIGGERS)[number];

/**
 * Bounds for `jumpscare_mappings` integer columns (#1574 P2, same 500 class as #1558).
 *
 * `likesRequired` and `mediaSize` always had both bounds and were silently clamped; that stays.
 * `displayDurationMs` and `cooldownMs` only had a lower clamp, so an oversized value reached the DB.
 * The lower clamp stays (older desktop builds send raw values: < 100 ms → 100, negative → 0); the
 * desktop slider stops at 15 s, so a 5 min duration cap only rejects overflow and junk.
 */
export const JUMPSCARE_MAPPING_LIMITS = {
  likesRequired: { min: 1, max: 1_000 },
  displayDurationMs: { min: 100, max: 5 * MINUTE_MS },
  mediaSize: { min: 10, max: 250 },
  cooldownMs: { min: 0, max: DAY_MS },
} as const;

const L = JUMPSCARE_MAPPING_LIMITS;

const fields = {
  giftId: z.string().nullish(),
  audioUploadId: audioUploadRef,
  mediaUrl: z.string().nullish(),
  /** Only images are supported; any value a caller sends is normalised to "image". */
  mediaType: z.unknown().transform((): "image" => "image"),
  volume: clamped(0, 1, false),
  displayDurationMs: nullAsAbsent(clampLowRejectHigh(L.displayDurationMs)),
  mediaSize: clamped(L.mediaSize.min, L.mediaSize.max, true),
  cooldownMs: nullAsAbsent(clampLowRejectHigh(L.cooldownMs)),
  likesRequired: clamped(L.likesRequired.min, L.likesRequired.max, true),
  chatCommand: trimmedOrNull,
};

export const createJumpscareMappingSchema = z
  .object({
    platform: platformOrTiktok,
    trigger: z.enum(JUMPSCARE_TRIGGERS, {
      errorMap: () => ({ message: "trigger must be gift, follower, share, like, or chat_command." }),
    }),
    ...fields,
  })
  .refine((m) => m.trigger !== "chat_command" || !!m.chatCommand, {
    message: "chatCommand is required when trigger is chat_command.",
    path: ["chatCommand"],
  });

export const updateJumpscareMappingSchema = z
  .object({
    trigger: z.enum(JUMPSCARE_TRIGGERS, { errorMap: () => ({ message: "Invalid trigger." }) }),
    ...fields,
    enabled: z.boolean().optional(),
  })
  .partial();
