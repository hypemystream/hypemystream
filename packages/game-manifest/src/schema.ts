import { z } from "zod";
import { engineConfigSchema, parseGodotEngineConfig } from "./engine-config";

/** Canonical engine list for the whole product. The desktop `GameEngine` type and the API's
 *  catalog validation both derive from this — author engines here, nowhere else. */
export const EngineSchema = z.enum([
  "unity",
  "minecraft",
  "gta",
  "unreal",
  "roblox",
  "call_of_duty_zombies",
  "insomniac",
  "godot",
  "http_webhook",
  "keyboard",
  "hms-internal",
  "hms-remote",
]);
export type Engine = z.infer<typeof EngineSchema>;

/** Stable user-facing labels for engine ids. Keep UI copy out of ad-hoc title-casing so brand names
 * and phrases such as "Call of Duty" remain correct everywhere the engine is shown. */
export const ENGINE_LABELS: Record<Engine, string> = {
  unity: "Unity",
  minecraft: "Minecraft",
  gta: "GTA",
  unreal: "Unreal (UE4SS)",
  roblox: "Roblox",
  call_of_duty_zombies: "Call of Duty Zombies",
  insomniac: "Insomniac",
  godot: "Godot",
  http_webhook: "HTTP Webhook",
  keyboard: "Keyboard Controls",
  "hms-internal": "HMS Internal",
  "hms-remote": "HMS Remote",
};

export function getEngineLabel(engine: string): string {
  const parsed = EngineSchema.safeParse(engine);
  if (parsed.success) return ENGINE_LABELS[parsed.data];
  return engine;
}

/**
 * Engines hosted in-app via the loopback webhook server, with manifest-driven gift routing: every
 * command declares a `webhook { path }`, and `webhook_url` + `webhook_gift_name` are reflected from the
 * manifest (NOT admin-owned). The single source of truth for "is this engine webhook-routed?" — used by
 * the manifest validation below and by the staging→prod release reconcile (lib/release/drift.ts).
 */
export const WEBHOOK_ROUTED_ENGINES = ["hms-internal", "hms-remote"] as const;
export function isWebhookRoutedEngine(engine: string): boolean {
  return (WEBHOOK_ROUTED_ENGINES as readonly string[]).includes(engine);
}

// "both" = a field that accepts a literal value OR the gifter's {nickname} token (e.g. a username
// field). It's a real type the live catalog already uses; manifests must be able to express it.
export const FieldTypeSchema = z.enum(["string", "number", "boolean", "text", "select", "both"]);
export type FieldType = z.infer<typeof FieldTypeSchema>;

export const FieldUiSchema = z.object({
  /** Optional editor hint; the field type and wire value remain authoritative. */
  control: z.enum(["input", "slider", "select", "segmented"]),
  /** Compact value suffix shown by the app, for example "seconds" or "%". */
  suffix: z.string().min(1).max(24).optional(),
});
export type FieldUi = z.infer<typeof FieldUiSchema>;

export const FieldSchema = z
  .object({
    name: z.string().min(1),
    /** Optional player-facing label; `name` remains the stable wire parameter key. */
    label: z.string().min(1).optional(),
    type: FieldTypeSchema,
    defaultValue: z.string().optional(),
    exampleValue: z.string().optional(),
    minimum: z.number().finite().optional(),
    maximum: z.number().finite().optional(),
    step: z.number().positive().finite().optional(),
    options: z.array(z.object({ label: z.string().min(1), value: z.string().min(1) })).optional(),
    ui: FieldUiSchema.optional(),
  })
  .refine((f) => f.type !== "select" || (Array.isArray(f.options) && f.options.length > 0), {
    message: "Select fields must have at least one option",
  })
  .refine((f) => f.type === "number" || (f.minimum === undefined && f.maximum === undefined && f.step === undefined), {
    message: "minimum, maximum, and step are valid only for number fields",
  })
  .refine((f) => f.minimum === undefined || f.maximum === undefined || f.minimum <= f.maximum, {
    message: "minimum must be less than or equal to maximum",
  })
  .refine(
    (f) => f.ui?.control !== "slider" || (f.type === "number" && f.minimum !== undefined && f.maximum !== undefined),
    {
      message: "slider controls require a bounded number field",
    },
  )
  .refine((f) => f.ui?.control !== "segmented" || f.type === "select", {
    message: "segmented controls require a select field",
  })
  .refine((f) => f.ui?.control !== "select" || f.type === "select", {
    message: "select controls require a select field",
  });
export type Field = z.infer<typeof FieldSchema>;

const VerifyHandlerOkSchema = z.object({
  kind: z.literal("handler-ok"),
});

const VerifyStateDiffSchema = z.object({
  kind: z.literal("state-diff"),
  settleMs: z.number().int().positive().max(60_000).optional(),
  assert: z.string().min(1),
});

const VerifyLogMatchSchema = z.object({
  kind: z.literal("log-match"),
  settleMs: z.number().int().positive().max(60_000).optional(),
  pattern: z.string().min(1),
});

const VerifyVisualSchema = z.object({
  kind: z.literal("visual"),
  hint: z.string().min(1),
});

const VerifyNoneSchema = z.object({
  kind: z.literal("none"),
  reason: z.string().min(1),
});

export const VerifySchema = z.discriminatedUnion("kind", [
  VerifyHandlerOkSchema,
  VerifyStateDiffSchema,
  VerifyLogMatchSchema,
  VerifyVisualSchema,
  VerifyNoneSchema,
]);
export type Verify = z.infer<typeof VerifySchema>;
export type VerifyKind = Verify["kind"];

/**
 * Why an event exists for the viewer and how disruptive it is for the streamer — the durable record
 * of a `/game-pitch` design decision. Optional so existing manifests still parse and so a command can
 * be authored handler-first before it's been through the design brief. NOT verified at runtime: it's
 * planning intent, surfaced in the per-game `docs/event-design.md` brief and available for later
 * gift-tier / default-opt-in wiring. Keep it lightweight — this is the smallest set of fields that
 * lets "is this good for the viewer AND the streamer?" survive into the manifest.
 */
export const DesignSchema = z.object({
  /** Why a viewer gifts this — the event's value archetype, not a game-specific category. */
  intent: z.enum(["chaos", "help", "hinder", "cosmetic", "social", "challenge"]),
  /** How disruptive to the streamer's run (low → high). Informs default cooldown / gift-tier intuition. */
  intensity: z.enum(["low", "medium", "high"]),
  /** One line: what the VIEWER sees happen on stream when this fires. The legibility test lives here. */
  viewerFacing: z.string().min(1),
  /** True if the event can grief the streamer enough to warrant shipping default-off / opt-in. */
  streamerSensitive: z.boolean().default(false),
});
export type Design = z.infer<typeof DesignSchema>;

/**
 * Artwork shown inside a banner-overlay box when this command fires. Manifest-owned like every other
 * catalog command property: the image is a repo-committed asset under `apps/api/public` (so staging and
 * production serve identical bytes from the same Docker image), and the reflector/fusion-audit own the
 * `game_commands.banner_image_*` columns. Optional — commands without art render the text-only box.
 */
export const CommandBannerSchema = z.object({
  /** Public asset path served by the API, e.g. "/banner-overlays/commands/<slug>/heal.png". */
  image: z
    .string()
    .regex(
      /^\/banner-overlays\/commands\/[a-z0-9][a-z0-9/_.-]*\.(png|webp)$/,
      "banner.image must be a /banner-overlays/commands/... .png or .webp public path",
    ),
  /** Visual size multiplier inside the box. Bounds mirror the overlay renderer's slider range. */
  scale: z.number().min(0.5).max(2.5).default(1),
  /** Pixel nudges to center irregular art inside the box frame. */
  offsetX: z.number().int().min(-30).max(30).default(0),
  offsetY: z.number().int().min(-30).max(30).default(0),
});
export type CommandBanner = z.infer<typeof CommandBannerSchema>;

export const CommandSchema = z.object({
  // The command code is the verbatim dispatch key the mod emits — opaque on the wire, and the live
  // catalog uses several shapes ("survival:heal", "oneblock add", "casino/hot_tables", bare "jump").
  // We accept any non-empty code rather than enforce 'namespace/action'; tidying live codes to a
  // single shape is a separate, mod-coordinated migration. The dedupe
  // check in superRefine still enforces per-manifest uniqueness.
  code: z.string().min(1).max(100),
  name: z.string().min(1),
  // May be empty: a few live catalog commands (adopted verbatim from production, e.g. GameTik's) have
  // no description, and the manifest must equal the catalog row or a release pull would rewrite it.
  description: z.string(),
  category: z.string().min(1),
  fields: z.array(FieldSchema).default([]),
  enabled: z.boolean().default(true),
  verify: VerifySchema,
  /** Planning intent from the design brief. Optional; see DesignSchema. */
  design: DesignSchema.optional(),
  /** Banner-overlay box artwork. Optional; see CommandBannerSchema. */
  banner: CommandBannerSchema.optional(),
  /**
   * Webhook routing for the in-app-hosted (`hms-internal`) engine. `path` is the obfuscated localhost
   * path the command's `webhook_url` is composed from (`http://127.0.0.1:<engineConfig.webhookPort><path>`),
   * reflected to the catalog like any other manifest-owned field. `giftName` present ⇒ this route emits a
   * `gift` LiveEvent with that name; absent ⇒ a `follow` event. Required on every `hms-internal` command
   * (enforced in the manifest superRefine); omitted for every other engine. The path must stay
   * byte-identical to the game's own webhook routes so the standalone app keeps working unchanged. */
  webhook: z
    .object({
      path: z.string().regex(/^\/[A-Za-z0-9_-]+$/, "webhook.path must be a single '/'-prefixed segment"),
      giftName: z.string().min(1).optional(),
    })
    .optional(),
  /**
   * The full URL an `http_webhook` command fires: the game is an external app (e.g. GameTik's local
   * server on the streamer's PC) and the desktop POSTs the command there. Manifest-owned like the
   * hms-internal `webhook` block — reflected to `game_commands.webhook_url`, compared by drift and copied
   * by a release pull — so a catalog row can never lose the URL its commands fire at. `http_webhook` only
   * (enforced in the manifest superRefine).
   */
  webhookUrl: z
    .string()
    .regex(/^https?:\/\/[^\s/]+(\/\S*)?$/, "webhookUrl must be an absolute http(s) URL")
    .optional(),
});
export type Command = z.infer<typeof CommandSchema>;

export const HandlerSourceSchema = z.object({
  path: z.string().min(1),
  prefix: z.string().regex(/^[a-z][a-z0-9_]*\/$/, "prefix must be 'namespace/' (snake_case + trailing slash)"),
  pattern: z.string().optional(),
});
export type HandlerSource = z.infer<typeof HandlerSourceSchema>;

const ModSourceDirSchema = z
  .string()
  .regex(/^games\/[A-Za-z0-9._/-]+$/, "must be a repo-relative games/ path")
  .refine(
    (value) => !value.split("/").includes("..") && !value.includes("//") && !value.endsWith("/"),
    "must not contain traversal, duplicate separators, or a trailing slash",
  );

export const ModSchema = z.object({
  /** True when the repo lockfile + mod:ship flow is the only authority allowed to publish this binary. */
  stagingAutopublish: z.boolean().optional(),
  port: z.number().int().min(1024).max(65535),
  // Empty string = the mod serves at the root (GTA + Minecraft bridges do); otherwise it must start
  // with "/". Mirrors the desktop's per-engine Transport.pathPrefix, which already allows "".
  pathPrefix: z.string().regex(/^(\/[a-z0-9/_-]*)?$/, "pathPrefix must be empty (root) or start with /"),
  hmacRequired: z.boolean(),
  handlerSources: z.array(HandlerSourceSchema).default([]),
  /** Canonical source/lock directory when handlerSources cannot represent the whole build. */
  sourceDir: ModSourceDirSchema.optional(),
  /** Additional repo directories whose changes require rebuilding this mod artifact. */
  buildInputs: z.array(ModSourceDirSchema).optional(),
  /**
   * gameId of the catalog entry whose lockfile-published binary this entry ships byte-for-byte (e.g.
   * a GTA V Enhanced entry mirrors its Legacy twin). The mirroring entry has no lockfile of its own:
   * staging promotion publishes the source entry's lock to both rows, and every guard keys off the
   * source's lock. The source must be a non-mirroring manifest of the same engine and share this
   * entry's `sourceDir`. See docs/mod-staging-autopublish.md § "Mirrored catalog entries".
   */
  artifactFrom: z
    .string()
    .regex(/^[a-zA-Z0-9_-]+$/, "artifactFrom must be a gameId ([a-zA-Z0-9_-]+)")
    .optional(),
});
export type Mod = z.infer<typeof ModSchema>;

/**
 * Shared runtimes a mod can depend on. These are loaders/injectors that are NOT ours — a
 * pre-existing copy is byte-identical to one we'd install — so the install-state ledger records
 * ownership at install and re-validates by hash before any decref/delete (see install-state.ts +
 * MOD-NORMALIZATION.md §3). The runtimes ledger keys are open strings on the desktop side; adding a
 * new runtime is a one-line addition here plus its detect/install code — no app-data schema change. */
export const SharedRuntimeIdSchema = z.enum(["ue4ss", "bepinex", "scripthookv", "cleo-redux"]);
export type SharedRuntimeId = z.infer<typeof SharedRuntimeIdSchema>;

/**
 * What a mod install leaves on the customer's disk, so the desktop can recompute + clean it up
 * (MOD-NORMALIZATION.md §1, §3). Resolution context is `{ installPath, binariesPath, modFolder,
 * localAppData }`; interpolation is exactly `{key}` -> ctx[key], failing closed on an unknown key.
 *
 *   - no-physical:    nothing on disk (Roblox / http_webhook / keyboard). Footprint is ∅.
 *   - self-contained: everything lives under one owned folder we created
 *                     (e.g. "{binariesPath}/ue4ss/Mods/{modFolder}"); deleted hash-gated, then the
 *                     folder is removed only if empty.
 *   - interleaved:    our files are mixed into a game/server dir rooted at `installRootFrom`
 *                     (a ctx key like "installPath", or a literal subpath); deleted hash-gated,
 *                     empty dirs pruned. The catalog zip is never re-listed for deletion. */
const FootprintNoPhysicalSchema = z.object({
  archetype: z.literal("no-physical"),
});

const FootprintSelfContainedSchema = z.object({
  archetype: z.literal("self-contained"),
  /** Install-relative template for the single folder we own, e.g. "{binariesPath}/ue4ss/Mods/{modFolder}". */
  ownedFolder: z.string().min(1),
  sharedRuntime: SharedRuntimeIdSchema.optional(),
});

const FootprintInterleavedSchema = z.object({
  archetype: z.literal("interleaved"),
  /** Root our files interleave into: a FootprintCtx key ("installPath") or a literal install-relative subpath. */
  installRootFrom: z.string().min(1),
  sharedRuntime: SharedRuntimeIdSchema.optional(),
});

export const FootprintSchema = z.discriminatedUnion("archetype", [
  FootprintNoPhysicalSchema,
  FootprintSelfContainedSchema,
  FootprintInterleavedSchema,
]);
export type Footprint = z.infer<typeof FootprintSchema>;

export const DesktopSchema = z.object({
  detector: z.string().optional(),
  ipcChannels: z.array(z.string()).default([]),
});
export type Desktop = z.infer<typeof DesktopSchema>;

export const GameManifestSchema = z
  .object({
    manifestVersion: z.literal(1),
    slug: z.string().regex(/^[a-z][a-z0-9-]*$/, "slug must be kebab-case"),
    // The games table primary key: a seed id (`game-<slug>`) or, for admin-created games, a catalog UUID.
    gameId: z
      .string()
      .regex(
        /^(?:game-[a-z][a-z0-9-]*|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i,
        "gameId must be 'game-<slug>' or a catalog UUID",
      ),
    name: z.string().min(1),
    engine: EngineSchema,
    /**
     * Steam App ID — the authoritative numeric id the `games.steam_app_id` column mirrors. The fusion
     * check enforces parity when this is declared (see apps/api/scripts/fusion-audit.ts); when omitted,
     * a staging steam_app_id is "deferred" (reported, never failed) like engine_config. Used by the
     * desktop to auto-detect the game's install location. Steam games only — omit for non-Steam engines
     * (minecraft/roblox/keyboard/http_webhook). GTA V carries per-edition ids in
     * `engineConfig.steamAppIds`; single-title GTA profiles also declare this top-level id.
     */
    steamAppId: z
      .string()
      .regex(/^[0-9]+$/, "steamAppId must be a numeric Steam App ID")
      .optional(),
    mod: ModSchema,
    /** What the install leaves on the customer's disk, so the desktop can recompute + clean it up.
     *  Optional for now (so a not-yet-authored manifest still parses); authored on every manifest
     *  that exists. See FootprintSchema + MOD-NORMALIZATION.md §1. */
    footprint: FootprintSchema.optional(),
    desktop: DesktopSchema.optional(),
    /**
     * Authoritative per-game engine_config the live `games.engine_config` JSONB MUST mirror (the
     * fusion check enforces this — see apps/api/scripts/fusion-audit.ts, AC-FUSION-CHECK-6). Optional
     * for now: today only `unreal`/`gta` have a strict shape and no manifest declares it yet, so
     * strict-engine engine_config parity is "deferred" until a manifest opts in. Making engineConfig
     * the authoritative source (and dropping the typed `games` columns it would replace) is the
     * open step-1 "manifest contract" decision; this field is only the additive enabler. Non-`unreal`/
     * `gta` engines MUST keep storing `{}`, so they should not declare it. Validated by
     * `engineConfigSchema`. */
    engineConfig: engineConfigSchema.optional(),
    commands: z.array(CommandSchema).min(1),
  })
  .superRefine((manifest, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < manifest.commands.length; i++) {
      const code = manifest.commands[i].code;
      if (seen.has(code)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["commands", i, "code"],
          message: `duplicate command code: ${code}`,
        });
      }
      seen.add(code);
    }

    // `webhookUrl` is the external-app endpoint of an http_webhook command; no other engine fires one.
    if (manifest.engine !== "http_webhook") {
      for (let i = 0; i < manifest.commands.length; i++) {
        if (manifest.commands[i].webhookUrl !== undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["commands", i, "webhookUrl"],
            message: `webhookUrl is only for http_webhook games (this is ${manifest.engine})`,
          });
        }
      }
    }

    // hms-internal AND hms-remote games are manifest-driven for command routing: every command must
    // declare a `webhook { path }` (the host builds its inbound route table from these), paths must be
    // unique, and engineConfig is required.
    if (isWebhookRoutedEngine(manifest.engine)) {
      // engineConfig (with webhookPort) is required — the reflector composes webhook_url from it, so
      // without it the routing would silently no-op (webhook columns stay null, host table empty).
      if (!manifest.engineConfig) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["engineConfig"],
          message: "hms-internal/hms-remote manifest must declare engineConfig (with webhookPort)",
        });
      }
      const seenPaths = new Set<string>();
      for (let i = 0; i < manifest.commands.length; i++) {
        const cmd = manifest.commands[i];
        if (!cmd.webhook) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["commands", i, "webhook"],
            message: `hms-internal command "${cmd.code}" must declare a webhook { path }`,
          });
          continue;
        }
        if (seenPaths.has(cmd.webhook.path)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["commands", i, "webhook", "path"],
            message: `duplicate webhook.path: ${cmd.webhook.path}`,
          });
        }
        seenPaths.add(cmd.webhook.path);
      }
    }

    // Call of Duty Zombies is strict from its first catalog row: the desktop cannot safely choose an
    // install profile or transport from a bare `{}` config, and a profile must never be attached to a
    // row for another engine. Black Ops III is currently the only supported profile and Steam app.
    const isCallOfDutyZombiesConfig = manifest.engineConfig?.engine === "call_of_duty_zombies";
    if (manifest.engine === "call_of_duty_zombies" && !isCallOfDutyZombiesConfig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig"],
        message: "call_of_duty_zombies manifest must declare a matching strict engineConfig",
      });
    }
    if (manifest.engine !== "call_of_duty_zombies" && isCallOfDutyZombiesConfig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig", "engine"],
        message: "call_of_duty_zombies engineConfig may only be used by a call_of_duty_zombies manifest",
      });
    }
    // Godot installs merge one line into the game's shared override.cfg; the desktop cannot know the
    // autoload entry, owned folder or exe from a bare `{}` config, so a godot manifest is strict too.
    const isGodotConfig = manifest.engineConfig?.engine === "godot";
    if (manifest.engine === "godot" && !isGodotConfig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig"],
        message: "godot manifest must declare a matching strict engineConfig",
      });
    }
    if (manifest.engine !== "godot" && isGodotConfig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig", "engine"],
        message: "godot engineConfig may only be used by a godot manifest",
      });
    }
    const godotConfig = isGodotConfig ? parseGodotEngineConfig(manifest.engineConfig) : null;
    if (godotConfig && godotConfig.port !== manifest.mod.port) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig", "port"],
        message: "godot engineConfig.port must equal mod.port",
      });
    }
    // Minecraft is strict too: the desktop picks the Paper version line and the hosting mode from it.
    const isMinecraftConfig = manifest.engineConfig?.engine === "minecraft";
    if (manifest.engine === "minecraft" && !isMinecraftConfig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig"],
        message: "minecraft manifest must declare a matching strict engineConfig",
      });
    }
    if (manifest.engine !== "minecraft" && isMinecraftConfig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["engineConfig", "engine"],
        message: "minecraft engineConfig may only be used by a minecraft manifest",
      });
    }
    if (manifest.engine === "call_of_duty_zombies" && manifest.steamAppId !== "311210") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["steamAppId"],
        message: "the Black Ops III profile requires Steam App ID 311210",
      });
    }
  });
export type GameManifest = z.infer<typeof GameManifestSchema>;

export type ParseResult =
  | { ok: true; manifest: GameManifest }
  | { ok: false; errors: { path: string; message: string }[] };

export function parseManifest(raw: unknown): ParseResult {
  const result = GameManifestSchema.safeParse(raw);
  if (result.success) return { ok: true, manifest: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}
