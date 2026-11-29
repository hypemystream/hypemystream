import { z } from "zod";
import {
  DAY_MS,
  audioUploadRef,
  clampLowRejectHigh,
  clamped,
  nullAsAbsent,
  platformOrTiktok,
  trimmedOrNull,
} from "./shared";

/**
 * `gift_value`: any gift whose coin price (one unit) is within `minCoins`..`maxCoins` (support #124). A sound
 * set for one specific gift plays instead of these, and when tiers overlap the highest one plays.
 */
export const SOUNDBOARD_TRIGGERS = ["gift", "follower", "share", "like", "chat_command", "gift_value"] as const;
export type SoundboardTriggerType = (typeof SOUNDBOARD_TRIGGERS)[number];

/**
 * Overflow guards for `soundboard_mappings` integer columns (#1574 P2, same 500 class as #1558).
 * Both bounds mirror the trigger-mapping ones; the desktop editor offers likes up to 300 and a free
 * cooldown field, so nothing a user can type today is rejected. Below-minimum values are clamped as
 * they always were (`likesRequired` 0 → 1, negative `cooldownMs` → 0); only overflow is a 400.
 */
export const SOUNDBOARD_MAPPING_LIMITS = {
  likesRequired: { min: 1, max: 10_000 },
  cooldownMs: { min: 0, max: DAY_MS },
  /** Coin prices for `gift_value` tiers (the dearest TikTok gift is well under this). */
  coins: { min: 1, max: 10_000_000 },
} as const;

const L = SOUNDBOARD_MAPPING_LIMITS;

const fields = {
  giftId: z.string().nullish(),
  audioUploadId: audioUploadRef,
  volume: clamped(0, 1, false),
  likesRequired: nullAsAbsent(clampLowRejectHigh(L.likesRequired)),
  chatCommand: trimmedOrNull,
  cooldownMs: nullAsAbsent(clampLowRejectHigh(L.cooldownMs)),
  minCoins: z.number().int().min(L.coins.min).max(L.coins.max).nullish(),
  /** null = "and up". */
  maxCoins: z.number().int().min(L.coins.min).max(L.coins.max).nullish(),
};

/** A coin range is valid when it has a bottom and its top (if any) isn't below it. */
export function validCoinRange(minCoins: number | null | undefined, maxCoins: number | null | undefined): boolean {
  if (minCoins == null) return false;
  return maxCoins == null || maxCoins >= minCoins;
}

export const createSoundboardMappingSchema = z
  .object({
    platform: platformOrTiktok,
    /** Pre-schema behaviour: an unknown or missing trigger meant "gift". */
    trigger: z
      .unknown()
      .transform(
        (t): SoundboardTriggerType =>
          (SOUNDBOARD_TRIGGERS as readonly unknown[]).includes(t) ? (t as SoundboardTriggerType) : "gift",
      ),
    ...fields,
    audioUploadId: z.string().min(1, "audioUploadId is required."),
  })
  .refine((m) => m.trigger !== "chat_command" || !!m.chatCommand, {
    message: "chatCommand is required for chat_command trigger.",
    path: ["chatCommand"],
  })
  .refine((m) => m.trigger !== "gift_value" || validCoinRange(m.minCoins, m.maxCoins), {
    message: "gift_value needs minCoins, and maxCoins (if set) can't be below it.",
    path: ["minCoins"],
  });

export const updateSoundboardMappingSchema = z
  .object({
    /** Pre-schema behaviour: an unknown trigger on PATCH is ignored, not rejected. */
    trigger: z
      .unknown()
      .transform((t) =>
        (SOUNDBOARD_TRIGGERS as readonly unknown[]).includes(t) ? (t as SoundboardTriggerType) : undefined,
      ),
    ...fields,
    enabled: z.boolean().optional(),
  })
  .partial();
