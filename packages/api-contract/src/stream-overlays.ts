import { z } from "zod";

/**
 * Request schemas for the Overlays v2 routes (`/api/stream-overlays/*`). These check the request's SHAPE; the
 * per-type config contents (style, default config, a game's config, a live state) are sanitized by the overlay
 * type's definition in @hms/stream-overlays (`STREAM_OVERLAY_REGISTRY`), so a new type needs no change here.
 */

export const STREAM_OVERLAY_REQUEST_LIMITS = {
  nameMaxLength: 40,
  labelMaxLength: 40,
  sortOrder: { min: 0, max: 10_000 },
  /** One progress push carries at most this many overlays (the per-user cap is 20). */
  progressMaxItems: 25,
} as const;

const objectRecord = z.record(z.string(), z.unknown());

/** POST /api/stream-overlays — `type` must be a shipped type (checked by the route against the registry). */
export const createStreamOverlaySchema = z
  .object({
    type: z.string().min(1).max(40),
    name: z.string().max(200).optional(),
    label: z.string().max(200).optional(),
  })
  .strict();
export type CreateStreamOverlayInput = z.input<typeof createStreamOverlaySchema>;

/** PATCH /api/stream-overlays/:id — only the keys sent change; style / defaultConfig merge over the stored value. */
export const updateStreamOverlaySchema = z
  .object({
    name: z.string().max(200).optional(),
    enabled: z.boolean().optional(),
    sortOrder: z
      .number()
      .int()
      .min(STREAM_OVERLAY_REQUEST_LIMITS.sortOrder.min)
      .max(STREAM_OVERLAY_REQUEST_LIMITS.sortOrder.max)
      .optional(),
    style: objectRecord.optional(),
    defaultConfig: objectRecord.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "Send at least one field." });
export type UpdateStreamOverlayInput = z.input<typeof updateStreamOverlaySchema>;

/** POST /api/stream-overlays/:id/duplicate — an optional name (the desktop sends a localized one; capped by the route). */
export const duplicateStreamOverlaySchema = z.object({ name: z.string().max(200).optional() }).strict();
export type DuplicateStreamOverlayInput = z.input<typeof duplicateStreamOverlaySchema>;

/** PUT /api/stream-overlays/:id/games/:gameId — the whole game config (the editor autosaves the full value). */
export const putStreamOverlayGameSchema = z.object({ config: objectRecord }).strict();
export type PutStreamOverlayGameInput = z.input<typeof putStreamOverlayGameSchema>;

/** POST /api/stream-overlays/progress — desktop's live engine; each `state` is validated by its overlay's type. */
export const streamOverlayProgressSchema = z
  .object({
    items: z
      .array(
        z.object({
          overlayId: z.string().min(1).max(200),
          state: objectRecord,
          justCompleted: z.boolean(),
        }),
      )
      .min(1)
      .max(STREAM_OVERLAY_REQUEST_LIMITS.progressMaxItems),
  })
  .strict();
export type StreamOverlayProgressInput = z.input<typeof streamOverlayProgressSchema>;
