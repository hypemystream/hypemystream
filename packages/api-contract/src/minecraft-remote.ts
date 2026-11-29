import { z } from "zod";

/**
 * Minecraft remote games: the contract between the API, the node agent on a Minecraft machine (`/api/mc-fleet/**`,
 * machine key) and the desktop (`/api/minecraft/**`, user session). See docs/plans/minecraft-remote-server.md.
 */

/** A personal address's first label: `<code>.play.hypemystream.com`. Same rule as the front door and the agent. */
export const MC_ADDRESS_CODE_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
/** A gift command as the plugin receives it: `<game>/<command>`, the manifest command code. */
export const MC_COMMAND_PATTERN = /^[a-z0-9_]+\/[a-z0-9_]+$/;

/**
 * The queue command that ends a streamer's session on their machine. Only the admin route queues it: no game has this
 * prefix, and `mcDispatchSchema` refuses it, so a streamer's request can never carry one.
 */
export const MC_END_SESSION_COMMAND = "hmscore/end";
const MC_CONTROL_PREFIX = "hmscore/";

const gameId = z.string().trim().min(1).max(100);

/** `POST /api/minecraft/link`, `POST /api/minecraft/link/reset`. */
export const mcLinkRequestSchema = z.object({ gameId }).strict();
export type McLinkRequest = z.infer<typeof mcLinkRequestSchema>;

/** `POST /api/minecraft/dispatch`. */
export const mcDispatchSchema = z
  .object({
    gameId,
    command: z
      .string()
      .regex(MC_COMMAND_PATTERN)
      .max(100)
      .refine((c) => !c.startsWith(MC_CONTROL_PREFIX), "Reserved command."),
    params: z
      .record(z.string().max(200))
      .refine((p) => Object.keys(p).length <= 20, "Too many params.")
      .optional()
      .default({}),
  })
  .strict();
export type McDispatchRequest = z.infer<typeof mcDispatchSchema>;

/** `POST /api/mc-fleet/route`: the front door asks where a player who joined by address goes. */
export const mcFleetRouteSchema = z
  .object({
    code: z.string().regex(MC_ADDRESS_CODE_PATTERN),
    name: z.string().regex(/^[A-Za-z0-9_]{1,16}$/),
    uuid: z.string().uuid(),
  })
  .strict();
export type McFleetRouteRequest = z.infer<typeof mcFleetRouteSchema>;

/** A player setting's key: `textures`, or `<game id>.<name>`. Same rule as HMS core's PlayerPrefs. */
export const MC_PREF_KEY_PATTERN = /^[a-z0-9_]+(\.[a-z0-9_]+)*$/;
export const MC_PREF_MAX_KEY_LENGTH = 64;
export const MC_PREF_MAX_VALUE_LENGTH = 64;
export const MC_PREF_MAX_KEYS = 32;
/** A whole `POST /api/mc-fleet/prefs` body: a batch of the largest documents fits, far more does not. */
export const MC_PREFS_MAX_BODY_BYTES = 512 * 1024;

export type McPrefs = Record<string, string>;

/** What may be stored from an untrusted machine's document. A bad entry is dropped; the rest are kept. */
export function sanitizeMcPrefs(raw: Record<string, unknown>): { prefs: McPrefs; dropped: number } {
  const prefs: McPrefs = {};
  let kept = 0;
  let dropped = 0;
  for (const [key, value] of Object.entries(raw)) {
    const valid =
      key.length <= MC_PREF_MAX_KEY_LENGTH &&
      MC_PREF_KEY_PATTERN.test(key) &&
      typeof value === "string" &&
      value.length <= MC_PREF_MAX_VALUE_LENGTH;
    if (!valid || kept >= MC_PREF_MAX_KEYS) {
      dropped++;
      continue;
    }
    prefs[key] = value as string;
    kept++;
  }
  return { prefs, dropped };
}

/**
 * `POST /api/mc-fleet/prefs`: the settings files of players on this machine that changed. Each document replaces the
 * stored one. Values are checked one by one with `sanitizeMcPrefs`, so a bad entry costs only itself.
 */
export const mcFleetPrefsSchema = z
  .object({
    players: z.array(z.object({ uuid: z.string().uuid(), prefs: z.record(z.unknown()) }).strict()).max(50),
  })
  .strict();
export type McFleetPrefsRequest = z.infer<typeof mcFleetPrefsSchema>;

/** `POST /api/mc-fleet/sessions`: which of this machine's streamers are in the game right now. */
export const mcFleetPresenceSchema = z.object({ streamers: z.array(z.string().min(1).max(100)).max(1000) }).strict();
export type McFleetPresenceRequest = z.infer<typeof mcFleetPresenceSchema>;

const statCount = z.number().int().min(0).max(1_000_000);
const statValue = z.number().min(0).max(100_000_000).nullable();
const serverName = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/);

/**
 * `POST /api/mc-fleet/stats`: how this machine is doing, every 15 s. The machine is untrusted, so everything is typed
 * and bounded; the admin page shows it as plain text and links a streamer's numbers only through their own session.
 */
export const mcFleetStatsSchema = z
  .object({
    environment: z.string().regex(/^[a-z0-9-]{1,32}$/),
    /** The release this machine is rolling out to. Optional: older agents do not send it. */
    release: z
      .string()
      .regex(/^[0-9a-f]{12}$/)
      .optional(),
    limits: z.object({ arenasPerServer: statCount, maxServers: statCount }).strict(),
    container: z
      .object({
        cpuPercent: z.number().min(0).max(100).nullable(),
        cpuCores: statValue,
        memoryUsedMb: statValue,
        memoryLimitMb: statValue,
        diskUsedMb: statValue,
        diskTotalMb: statValue,
      })
      .strict(),
    servers: z
      .array(
        z
          .object({
            name: serverName,
            pool: z
              .string()
              .regex(/^[a-z0-9-]{1,16}$/)
              .optional(),
            release: z
              .string()
              .regex(/^[0-9a-f]{12}$/)
              .optional(),
            /** On its way out after an update: its streamers finish, new ones go elsewhere. */
            retiring: z.boolean().optional(),
            /** This server's own streamer limit: pools can differ. */
            slots: statCount.optional(),
            state: z.enum(["starting", "ready", "stopping", "stopped"]),
            arenas: statCount,
            players: statCount,
            draining: z.boolean(),
            tps: statValue,
            mspt: statValue,
            heapUsedMb: statValue,
            heapMaxMb: statValue,
          })
          .strict(),
      )
      .max(64),
    arenas: z
      .array(
        z
          .object({
            streamer: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
            server: serverName,
            game: z.string().regex(/^[a-z0-9_-]{1,32}$/),
            online: z.boolean(),
            startedAt: z.string().datetime(),
            gifts: statCount,
            errors: statCount,
            progress: z
              .string()
              .regex(/^[\w ./-]{1,32}$/)
              .nullable(),
          })
          .strict(),
      )
      .max(1000),
  })
  .strict();
export type McFleetStats = z.infer<typeof mcFleetStatsSchema>;

/** `POST /api/admin/minecraft/sessions/end`, `POST /api/admin/minecraft/links/reset`. */
export const mcAdminUserActionSchema = z.object({ userId: z.string().trim().min(1).max(100) }).strict();
export type McAdminUserAction = z.infer<typeof mcAdminUserActionSchema>;

/** `POST /api/mc-fleet/commands/claim`: collect this machine's pending gifts. */
export const mcFleetClaimSchema = z.object({ limit: z.number().int().min(1).max(100).optional() }).strict();
export type McFleetClaimRequest = z.infer<typeof mcFleetClaimSchema>;

/** `POST /api/mc-fleet/commands/result`: how the gifts it collected went. */
export const mcFleetResultsSchema = z
  .object({
    results: z
      .array(z.object({ id: z.string().min(1).max(100), ok: z.boolean(), reply: z.string().max(500) }).strict())
      .max(200),
  })
  .strict();
export type McFleetResultsRequest = z.infer<typeof mcFleetResultsSchema>;
