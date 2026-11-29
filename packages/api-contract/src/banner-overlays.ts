import { z } from "zod";

/**
 * Limits for a banner card's per-mapping override. `textOverride` matches the banner editor's input
 * (`maxLength={80}`) and the server sanitiser (`sanitizeMappingOverrides`), which both truncate rather
 * than reject, so a pasted long name is capped the same way on every path.
 */
export const BANNER_MAPPING_OVERRIDE_LIMITS = {
  textOverride: { maxLength: 80 },
} as const;

/**
 * PATCH /api/banner-overlays/:bannerOverlayId/games/:gameId/mappings/:mappingId — set one banner card's
 * name / visibility without rewriting the whole game settings row. Only the keys that are sent change.
 *
 * - `textOverride`: trimmed and capped at 80 characters; `null` or a blank string clears the custom
 *   name (the card falls back to the event's default label).
 * - `showOnBanner` / `showText`: `true` is the default, so it clears the stored key; `false` stores it.
 *
 * Strict: unknown keys (including the image fields, which have their own art route) are a 400, and at
 * least one field must be sent.
 */
export const updateBannerMappingOverrideSchema = z
  .object({
    textOverride: z
      .string()
      .nullable()
      .optional()
      .transform((s) => {
        if (s === undefined) return undefined;
        const trimmed = (s ?? "").trim().slice(0, BANNER_MAPPING_OVERRIDE_LIMITS.textOverride.maxLength);
        return trimmed.length > 0 ? trimmed : null;
      }),
    showOnBanner: z.boolean().optional(),
    showText: z.boolean().optional(),
  })
  .strict()
  .refine((body) => body.textOverride !== undefined || body.showOnBanner !== undefined || body.showText !== undefined, {
    message: "Send at least one of textOverride, showOnBanner, showText.",
  });

export type UpdateBannerMappingOverrideInput = z.input<typeof updateBannerMappingOverrideSchema>;

/** At most this many card ids per "card fired" signal (the desktop batches a burst of gifts into one). */
export const BANNER_FIRED_MAX_IDS = 20;

/**
 * POST /api/banner-overlays/fired — the desktop's live manager tells the signed-in user's banner that these gift
 * events (mapping ids) just fired, so the OBS page can play its trigger effect (pulse / glow) on their cards.
 * Strict: 1-20 ids, each a non-empty string of at most 64 characters, duplicates dropped.
 */
export const bannerCardFiredSchema = z
  .object({
    mappingIds: z
      .array(z.string().min(1).max(64))
      .min(1)
      .max(BANNER_FIRED_MAX_IDS)
      .transform((ids) => [...new Set(ids)]),
  })
  .strict();

export type BannerCardFiredInput = z.input<typeof bannerCardFiredSchema>;
