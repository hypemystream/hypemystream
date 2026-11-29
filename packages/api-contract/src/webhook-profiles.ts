import { z } from "zod";

/**
 * Webhook profiles: named sets of webhooks with one running at a time (`webhook_profiles`, gated by the
 * `webhooks.profiles` capability). Every user has an implicit default profile — the mappings whose `profileId`
 * is null — which the wire calls `"default"`; its name lives in the user's `webhook:` settings, so no row exists
 * until a second profile is made.
 */
export const DEFAULT_WEBHOOK_PROFILE_ID = "default";

export const WEBHOOK_PROFILE_LIMITS = {
  nameLength: 40,
  /** Profiles per user, the default one included. */
  maxProfiles: 12,
} as const;

/** Trimmed and cut to 40 characters; blank becomes null (unnamed = "Profile N" on the desktop); absent is left alone. */
const profileName = z
  .string()
  .nullish()
  .transform((s) => {
    if (s === undefined) return undefined;
    const trimmed = s?.trim().slice(0, WEBHOOK_PROFILE_LIMITS.nameLength) ?? "";
    return trimmed.length > 0 ? trimmed : null;
  });

export const createWebhookProfileSchema = z.object({ name: profileName });

export const updateWebhookProfileSchema = z
  .object({ name: profileName })
  .refine((m) => m.name !== undefined, { message: "name is required.", path: ["name"] });

/** A profile reference on the wire: `"default"`, null or absent all mean the default profile. */
export const webhookProfileRef = z
  .string()
  .trim()
  .nullish()
  .transform((v) =>
    v === undefined ? undefined : v === null || v === "" || v === DEFAULT_WEBHOOK_PROFILE_ID ? null : v,
  );

export const setActiveWebhookProfileSchema = z.object({
  profileId: z
    .string({ invalid_type_error: "profileId is required.", required_error: "profileId is required." })
    .trim()
    .nullable()
    .transform((v) => (v === null || v === "" || v === DEFAULT_WEBHOOK_PROFILE_ID ? null : v)),
});

export type WebhookProfileDto = {
  /** `"default"` for the implicit default profile, else the row id. */
  id: string;
  /** Null = unnamed: the desktop shows "Profile N" by position. */
  name: string | null;
  isDefault: boolean;
};

/** `GET /api/webhook-profiles`. `locked` is server-shaped (the `webhooks.profiles` capability is missing). */
export type WebhookProfilesResponse = {
  locked: boolean;
  /** `"default"` or a profile id: the set whose webhooks fire. */
  activeProfileId: string;
  profiles: WebhookProfileDto[];
};
