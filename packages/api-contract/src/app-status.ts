import { z } from "zod";

export const APP_STATUS_LIMITS = {
  message: { maxLength: 500 },
} as const;

/**
 * Desktop versions: `0.3.141` in production, `0.3.141-staging.2` on staging. Same pattern as
 * `isValidAppVersion` in @hms/feature-flags (the server compares versions with that package).
 */
const APP_VERSION_PATTERN = /^\d+(?:\.\d+){0,3}(?:-[0-9A-Za-z.-]+)?$/;

/** An ISO timestamp, normalised to UTC `toISOString()`; `""` / `null` clear it. */
const clearableTimestamp = z
  .union([
    z.literal(""),
    z.null(),
    z
      .string()
      .max(40)
      .refine((v) => Number.isFinite(Date.parse(v)), { message: "must be an ISO timestamp" })
      .transform((v) => new Date(v).toISOString()),
  ])
  .transform((v) => (v === "" ? null : v));

/**
 * PUT /api/admin/app-status — maintenance mode and the minimum supported desktop version. A patch: an omitted
 * section is left as it is.
 *
 * - `maintenance.active`: required when `maintenance` is sent. The server stamps `startedAt` when it turns on.
 * - `maintenance.message`: optional text for the maintenance screen (max 500); `null` / `""` clears it.
 * - `maintenance.until`: the announced end (display only, it never ends maintenance by itself); `null` / `""` clears it.
 * - `minDesktopVersion`: e.g. `0.3.141`; `null` / `""` clears it (no minimum).
 */
export const updateAppStatusSchema = z
  .object({
    maintenance: z
      .object({
        active: z.boolean(),
        message: z.string().max(APP_STATUS_LIMITS.message.maxLength).nullable().optional(),
        until: clearableTimestamp.optional(),
      })
      .strict()
      .optional(),
    minDesktopVersion: z
      .union([
        z.literal(""),
        z.null(),
        z.string().trim().regex(APP_VERSION_PATTERN, { message: "must be a version like 0.3.141" }),
      ])
      .transform((v) => (v === "" ? null : v))
      .optional(),
  })
  .strict();

export type UpdateAppStatusInput = z.input<typeof updateAppStatusSchema>;
export type UpdateAppStatusPatch = z.output<typeof updateAppStatusSchema>;
