import { z } from "zod";
import { DAY_MS, audioUploadRef, clampLowRejectHigh, clamped, nullAsAbsent, platformOrTiktok } from "./shared";
import { webhookProfileRef } from "./webhook-profiles";

export const WEBHOOK_TRIGGERS = ["gift", "follower", "share", "chat_command"] as const;
export type WebhookTriggerType = (typeof WEBHOOK_TRIGGERS)[number];
export const WEBHOOK_METHODS = ["POST", "GET"] as const;
export type WebhookMethodType = (typeof WEBHOOK_METHODS)[number];

/**
 * Bounds for `webhook_mappings` (#1574 P2). `cooldownMs` is the only integer column: a negative value is
 * clamped to 0 as before, overflow is a 400. `name` was always cut at 80.
 */
export const WEBHOOK_MAPPING_LIMITS = {
  cooldownMs: { min: 0, max: DAY_MS },
  nameLength: 80,
} as const;

const L = WEBHOOK_MAPPING_LIMITS;

/** `z.string().url()` is `new URL()` under the hood (this package's tsconfig has no DOM lib, so no direct call). */
const httpUrl = (requiredMessage: string) =>
  z
    .string({ invalid_type_error: requiredMessage, required_error: requiredMessage })
    .refine((u) => u.trim().length > 0, requiredMessage)
    .pipe(
      z
        .string()
        .url("url is not a valid URL.")
        .refine((u) => /^\s*https?:/i.test(u), "url must be http or https."),
    );

/** Pre-schema behaviour: trimmed and cut to 80 characters, blank becomes null, absent is left alone. */
const webhookName = z
  .string()
  .nullish()
  .transform((s) => {
    if (s === undefined) return undefined;
    const trimmed = s?.trim().slice(0, L.nameLength) ?? "";
    return trimmed.length > 0 ? trimmed : null;
  });

/** Chat keywords are matched case-insensitively, so they are stored lower-cased. */
const chatKeyword = z
  .string()
  .nullish()
  .transform((s) => {
    if (s === undefined) return undefined;
    const trimmed = s?.trim().toLowerCase() ?? "";
    return trimmed.length > 0 ? trimmed : null;
  });

const fields = {
  name: webhookName,
  giftId: z.string().nullish(),
  chatCommand: chatKeyword,
  method: z.enum(WEBHOOK_METHODS, { errorMap: () => ({ message: "method must be POST or GET." }) }),
  audioUploadId: audioUploadRef,
  volume: clamped(0, 1, false),
  repeatSoundOnCombo: z.boolean().optional(),
  cooldownMs: nullAsAbsent(clampLowRejectHigh(L.cooldownMs)),
  /** The webhook profile it belongs to ("default" / null / absent = the default profile). */
  profileId: webhookProfileRef,
};

export const createWebhookMappingSchema = z
  .object({
    platform: platformOrTiktok,
    trigger: z.enum(WEBHOOK_TRIGGERS, {
      errorMap: () => ({ message: "trigger must be gift, follower, share, or chat_command." }),
    }),
    url: httpUrl("url is required."),
    ...fields,
    method: fields.method.optional(),
  })
  .refine((m) => m.trigger !== "chat_command" || !!m.chatCommand, {
    message: "chatCommand is required when trigger is chat_command.",
    path: ["chatCommand"],
  });

export const updateWebhookMappingSchema = z
  .object({
    trigger: z.enum(WEBHOOK_TRIGGERS, { errorMap: () => ({ message: "Invalid trigger." }) }),
    url: httpUrl("url must be a non-empty string."),
    ...fields,
    enabled: z.boolean().optional(),
  })
  .partial();
