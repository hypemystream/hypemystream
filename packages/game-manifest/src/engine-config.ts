import { z } from "zod";

/**
 * Per-game engine configuration, stored as the `engine_config` JSONB column on `games` and
 * surfaced to the desktop app on each catalog row. This is the source of truth that lets one
 * generic engine handler serve every game of that engine — the catalog row carries the
 * game-specific bits (ports, paths, mod folder, dependency variant, launch quirks) so the
 * desktop needs no per-game code.
 *
 * Strict shapes exist for engines whose generic desktop handler needs per-game install or launch
 * details. Other engines store `{}` and keep using their existing typed columns.
 */

const ue4ssSchema = z.object({
  /** "stock" = official UE4SS release; "okaetsu-palworld" = the Palworld-specific fork. */
  variant: z.enum(["stock", "okaetsu-palworld"]),
  /** Override the GitHub repo the release is fetched from (e.g. "Okaetsu/RE-UE4SS"). */
  sourceRepo: z.string().optional(),
  /** Pin a specific release tag (e.g. "experimental-palworld"). */
  sourceTag: z.string().optional(),
  /** Keys to force in UE4SS-settings.ini after install (e.g. { bUseUObjectArrayCache: "false" }). */
  settingsPatch: z.record(z.string()).optional(),
  /** Stock UE4SS developer mods to disable after installing a runtime we own. */
  disabledMods: z.array(z.string().regex(/^[A-Za-z0-9_-]+$/)).optional(),
});

/**
 * Default UE4SS-settings.ini patch our Unreal mods force after the runtime installs — the keys whose
 * UE4SS default would surface a debug console to the end user (`[Debug]`) or crash the game during
 * UObject array access (`[ObjectDumper]`, required for spawn / give-item). The desktop applies these via
 * `engine_config.ue4ss.settingsPatch`, and ONLY on a UE4SS we own. This is the shared default the Unreal
 * game manifests reference from their `engineConfig.ue4ss.settingsPatch` — its single source of truth.
 */
export const UE4SS_SETTINGS_PATCH: Record<string, string> = {
  ConsoleEnabled: "0",
  GuiConsoleEnabled: "0",
  GuiConsoleVisible: "0",
  bUseUObjectArrayCache: "false",
};

/**
 * Anti-cheat handling at launch, manifest-prescribed. Shared across engines (Unreal + GTA). Two
 * mechanisms:
 *
 *   - "launch-flag": a persistent launcher flag (e.g. `-nobattleye` in Steam launch options). We
 *     try to set + verify it; when present it covers EVERY launch (incl. an accidental Steam
 *     launch), so a preverified flag lets the launch skip the confirmation.
 *   - "direct-exe": no flag exists (EAC) — launch the shipping exe directly with SteamAppId set.
 *     There is no persistent protection, so this confirms on every launch.
 *
 * `null` = launch normally, no anti-cheat handling.
 */
export const antiCheatSchema = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("launch-flag"),
      /** The launcher flag to set/verify, e.g. "-nobattleye". */
      flag: z.string().min(1),
      /** Which Steam app's launch options carry the flag. */
      steamAppId: z.string().min(1),
      /** Human name for the confirmation copy, e.g. "BattlEye". */
      label: z.string().min(1),
    }),
    z.object({
      type: z.literal("direct-exe"),
      steamAppId: z.string().min(1),
      label: z.string().min(1),
    }),
  ])
  .nullable();
export type AntiCheatConfig = z.infer<typeof antiCheatSchema>;

/**
 * Every store a game can be installed from. **Steam is the implicit base** — the top-level
 * engine_config fields describe the Steam SKU — so this union names the stores a `stores` block can
 * describe, plus "steam" for code that labels an install's origin. Adding a store (GOG, …) is
 * an edit here, one key in `storesSchema`, and any store-specific launch strategy below.
 */
export const storeIdSchema = z.enum(["steam", "xbox", "epic"]);
export type StoreId = z.infer<typeof storeIdSchema>;

/**
 * How the desktop starts a non-Steam SKU. Strategies are named after the mechanism, not the store,
 * so a future store reuses whichever already fits:
 *  - "gdk-registered-exe": start the executable registered in `MicrosoftGame.config` directly
 *    (preserves Xbox Live and local runtime injection — validated with Wheel World).
 *  - "launcher-only": we never start it; the user launches from the store's own app and the mod
 *    connects on its own once it is running.
 *  - "epic-launcher-uri": open `com.epicgames.launcher://apps/<ns:item:app>?action=launch` so the
 *    Epic launcher starts the game (ownership auth — many Epic titles refuse a bare exe start).
 *    This is also the DEFAULT for undeclared Epic installs (see `storesSchema`); declaring it in an
 *    `epic` block only matters alongside other overrides.
 */
export const storeLaunchStrategySchema = z.enum(["gdk-registered-exe", "launcher-only", "epic-launcher-uri"]);
export type StoreLaunchStrategy = z.infer<typeof storeLaunchStrategySchema>;

/**
 * Per-store declaration of ONE non-Steam SKU: how that store's build differs from the Steam build
 * this config otherwise describes. Store builds MAY ship different binaries dirs (`WinGDK` vs
 * `Win64`), different exe names, different install folder names, and a different anti-cheat story.
 * How much a store demands per game depends on how far its builds diverge from Steam's:
 *
 *   - **Xbox (GDK)** builds always diverge (WinGDK binaries), so a game supports Xbox by DECLARING
 *     its SKU here after validating on real hardware (issue #1004).
 *   - **Epic** ships the same Win64 packaging as Steam, so Epic support is ENGINE-LEVEL: detection
 *     probes Epic installs with the base (Steam-shaped) config and the exe-exists gate is the
 *     per-machine layout validation; launch is keyed on install provenance (an install under an
 *     Epic launcher dir starts via the launcher URI). An `epic` block here is an EXCEPTION
 *     declaration — only needed when the Epic build deviates (exe name, UE4SS settings) or to
 *     make an anti-cheat statement for a game whose base config carries one.
 *
 * The shape is store-agnostic on purpose: the same overlay serves GOG when it arrives.
 * The safety default needs no block at all:
 *
 *   - no block + base `antiCheat` set  → that store's installs are refused (install AND launch)
 *   - no block + no anti-cheat         → that store's installs inherit the base fields as-is
 *
 * `antiCheat: null` is REQUIRED (not optional): writing the block is the explicit, validated
 * statement that this SKU carries no anti-cheat obstacle FOR MODDING — either the build ships no
 * anti-cheat at all (the Hogwarts Legacy GDK build), or it ships one with a persistent USER-set
 * opt-out in that store's own launcher (`-nobattleye` in the Epic launcher's per-game launch
 * options for GTA V Legacy). Which disclosure/confirmation UI a copy gets is RENDERER POLICY keyed
 * on the game profile and the copy's store — never encoded here.
 *
 * ⚠️ WIRE-FORMAT FREEZE: this shape is validated by the zod schemas BUNDLED IN SHIPPED DESKTOP
 * CLIENTS, and the engine parsers (`parseGtaEngineConfig` etc.) fail the WHOLE engine_config when
 * any part fails — so a catalog row using a shape an old client doesn't know can brick every SKU
 * of that game for the entire un-upgraded fleet, Steam copies included. This overlay is `.strict()`
 * in every shipped client: do NOT add keys here or new `antiCheat` arms and reflect them into the
 * catalog until the fleet's parsers tolerate them (the desktop's GTA handler now degrades an
 * unparseable `stores` block to "undeclared" — extend that pattern before evolving this shape).
 */
export const storeOverlaySchema = z
  .object({
    /** Override the install-relative binaries dir, e.g. "Pal/Binaries/WinGDK". */
    binariesPath: z.string().min(1).optional(),
    /** Override the shipping exe name, e.g. "Palworld-WinGDK-Shipping.exe". */
    exeName: z.string().min(1).optional(),
    /** Override the store's install folder name when it differs from the display name. */
    folderName: z.string().min(1).optional(),
    /** UE4SS settings required only by this store build, merged over the base settings patch. */
    ue4ssSettingsPatch: z.record(z.string()).optional(),
    /** Explicit statement that THIS SKU has no anti-cheat obstacle for modding (see above). */
    antiCheat: z.null(),
    launch: storeLaunchStrategySchema,
  })
  .strict();
export type StoreOverlay = z.infer<typeof storeOverlaySchema>;

/**
 * Per-store SKU declarations, keyed by store. Only non-Steam stores appear (Steam is the base).
 * Adding a store (GOG, …) is one optional key — every consumer reads this generically by store id.
 */
export const storesSchema = z
  .object({ xbox: storeOverlaySchema.optional(), epic: storeOverlaySchema.optional() })
  .strict();
export type Stores = z.infer<typeof storesSchema>;

export const unrealEngineConfigSchema = z.object({
  engine: z.literal("unreal"),
  /** localhost port the mod's HTTP bridge listens on. Must be unique per concurrently-runnable game. */
  port: z.number().int().positive(),
  /** Install-relative path to the game's Win64 binaries dir, e.g. "Pal/Binaries/Win64". */
  binariesPath: z.string().min(1),
  /** Shipping exe filename, e.g. "Palworld-Win64-Shipping.exe". Used for Steam-library detection. */
  exeName: z.string().min(1),
  /** Install-root stub to launch instead of `exeName` when there is no Steam App ID. Blueprint-only
   *  packaged games ship `<Game>.exe` at the root, which starts `Engine/Binaries/Win64/UE4Game-…`
   *  with the project argument; launching the engine exe bare never loads the project. */
  launcherExe: z
    .string()
    .regex(/^[A-Za-z0-9._-]+$/, "launcherExe must be a safe filename")
    .optional(),
  /** Folder name under <binariesPath>/ue4ss/Mods/ the mod installs into. */
  modFolder: z.string().min(1),
  ue4ss: ue4ssSchema,
  /** Anti-cheat handling at launch (shared shape). Palworld uses `direct-exe`. Optional so an
   *  un-migrated row that predates this field still validates (treated as no anti-cheat). */
  antiCheat: antiCheatSchema.optional(),
  /** Extra dirs (e.g. "%LOCALAPPDATA%/HypeMyStreamPalworld") removed on uninstall. */
  ipcDirs: z.array(z.string()).default([]),
  /** Per-store SKU declarations (Xbox app / Game Pass). See xboxStoreOverlaySchema for semantics. */
  stores: storesSchema.optional(),
});
export type UnrealEngineConfig = z.infer<typeof unrealEngineConfigSchema>;

const unityRelativePathSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[A-Za-z0-9._/-]+$/, "path must contain only safe game-relative characters")
  .refine(
    (value) =>
      !value.startsWith("/") &&
      !/^[A-Za-z]:/.test(value) &&
      !value.split("/").includes("..") &&
      !value.includes("//") &&
      !value.endsWith("/"),
    "path must be game-root-relative without traversal, duplicate separators, or a trailing slash",
  );

/**
 * Per-game Unity config. Legacy Unity games omit the engine discriminator and retain the
 * historical BepInEx lifecycle. A game that opts into a native loader uses the game's own folder,
 * has no shared runtime, and loads the mod without BepInEx. Two native loaders exist:
 *
 *   - "tfp-native": a game whose own Mods loader (7 Days to Die's TFP native mod loader) loads the
 *     mod DLL at startup; the desktop just drops the files and launches the executable directly.
 *   - "none": no supported way to load the mod yet (e.g. a protected IL2CPP build that crashes on any
 *     launch-time loader DLL). The desktop refuses to install it, but still inspects and uninstalls an
 *     existing install of `modFolder` so earlier test installs can be cleaned up.
 */
export const unityEngineConfigSchema = z
  .object({
    engine: z.literal("unity"),
    /** localhost port the mod's HTTP bridge listens on. */
    port: z.number().int().min(1024).max(65535),
    loader: z.discriminatedUnion("kind", [
      z
        .object({
          kind: z.literal("tfp-native"),
          /** Game-root-relative folder wholly owned by this mod, e.g. Mods/Rarvibe. */
          modFolder: unityRelativePathSchema,
          /** Mod-presence marker relative to modFolder. */
          marker: unityRelativePathSchema,
        })
        .strict(),
      z
        .object({
          kind: z.literal("none"),
          /** Game-root-relative folder wholly owned by this mod, e.g. HypeMyStream/LeafItAlone. */
          modFolder: unityRelativePathSchema,
          /** Mod-presence marker relative to modFolder. */
          marker: unityRelativePathSchema,
        })
        .strict(),
    ]),
    /** Direct-launch executable in the game root. Only read for a `direct-exe` anti-cheat launch. */
    exeName: z
      .string()
      .regex(/^[A-Za-z0-9._-]+$/, "exeName must be a safe filename")
      .optional(),
    antiCheat: antiCheatSchema,
    /** Per-store SKU declarations (Xbox app / Game Pass). See xboxStoreOverlaySchema for semantics. */
    stores: storesSchema.optional(),
  })
  .strict()
  .refine((config) => config.antiCheat?.type !== "direct-exe" || Boolean(config.exeName), {
    message: "direct-exe launch requires exeName",
    path: ["exeName"],
  });
export type UnityEngineConfig = z.infer<typeof unityEngineConfigSchema>;

/**
 * Per-game Godot 4 config. Godot games have no third-party loader: the game's own `override.cfg`
 * (next to the exe) gains one `[autoload]` line pointing at our script, and every file we ship lives
 * in one owned folder. The installer merges that single line and never replaces the file — it also
 * carries the game's renderer settings and other mods' autoloads.
 */
export const godotEngineConfigSchema = z
  .object({
    engine: z.literal("godot"),
    /** localhost port the mod's HTTP bridge listens on (must equal the manifest's mod.port). */
    port: z.number().int().min(1024).max(65535),
    /** Executable in the game root; detection requires it and a direct launch starts it. */
    exeName: z.string().regex(/^[A-Za-z0-9._ -]+\.exe$/, "exeName must be a safe .exe filename"),
    /** Game-root-relative folder wholly owned by this mod, e.g. mods/hms. */
    modFolder: unityRelativePathSchema,
    /** The override.cfg `[autoload]` entry: `<name>="*<modFolder>/<script>"`. */
    autoload: z
      .object({
        name: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "autoload name must be a GDScript identifier"),
        script: z.string().regex(/^[A-Za-z0-9_-]+\.gd$/, "autoload script must be a .gd file name inside modFolder"),
      })
      .strict(),
    antiCheat: antiCheatSchema,
  })
  .strict();
export type GodotEngineConfig = z.infer<typeof godotEngineConfigSchema>;

/** The exact `override.cfg` line a Godot config installs, e.g. `HmsMod="*mods/hms/hms.gd"`. */
export function godotAutoloadLine(config: GodotEngineConfig): string {
  return `${config.autoload.name}="*${config.modFolder}/${config.autoload.script}"`;
}

const gtaRelativePathSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[A-Za-z0-9._/-]+$/, "path must contain only safe game-relative characters")
  .refine(
    (value) =>
      !value.startsWith("/") &&
      !/^[A-Za-z]:/.test(value) &&
      !value.split("/").includes("..") &&
      !value.includes("//") &&
      !value.endsWith("/"),
    "path must be game-root-relative without traversal, duplicate separators, or a trailing slash",
  );

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/i, "sha256 must be a 64-character hexadecimal digest");

const pinnedDownloadUrlSchema = z
  .string()
  .url()
  .refine((value) => value.startsWith("https://"), "runtime download URL must use HTTPS");

/**
 * Per-SKU GTA config — mirrors the Unreal shape so one generic handler serves every GTA mod SKU.
 * Multiple SKUs share ONE physical GTA install, so the fields that keep two mods from colliding
 * are first-class here:
 *   - `port`: localhost bridge port, unique per concurrently-installable SKU (connection is
 *     attributed by port, like Unreal — MOD-NORMALIZATION.md §2).
 *   - `modPlugin`: the SKU's own uniquely-named plugin, so each SKU's hashed footprint is disjoint.
 * ScriptHookV is the shared, refcounted runtime. (ScriptHookVDotNet was retired with the C# mod —
 * both in-house SKUs are native `.asi` plugins.)
 */
/** GTA V editions the desktop can mod. Legacy first: it is the default for rows that declare none. */
export const GTA_V_EDITIONS = ["legacy", "enhanced"] as const;
export type GtaVEdition = (typeof GTA_V_EDITIONS)[number];

export const gtaVEngineConfigSchema = z.object({
  engine: z.literal("gta"),
  /** Optional discriminator keeps every existing GTA V catalog row backward-compatible. */
  profile: z.literal("gta-v").optional(),
  /**
   * Steam app IDs per edition. `edition` below selects which one this SKU detects and launches; the
   * other stays declared so steam-update polling and store facts keep covering both editions.
   */
  steamAppIds: z.object({ legacy: z.string().min(1), enhanced: z.string().min(1) }),
  /**
   * Which GTA V edition this catalog entry targets. Legacy (`GTA5.exe`, Steam 271590) and Enhanced
   * (`GTA5_Enhanced.exe`, Steam 3240220) are separate catalog entries: the desktop detects, validates
   * and installs only into the SKU's own edition, and installs that edition's ASI loader
   * (`dinput8.dll` vs `xinput1_4.dll`) next to the one ScriptHookV.dll both editions share.
   * Optional and defaulting to legacy so every existing row and manifest is unchanged.
   *
   * ⚠️ Desktop builds that predate this field strip it (non-strict object) and would treat an
   * Enhanced row as Legacy, so keep Enhanced rows hidden until the fleet runs a build that reads it.
   */
  edition: z.enum(GTA_V_EDITIONS).optional(),
  /** localhost port this SKU's bridge binds. Must be unique per concurrently-installable SKU. */
  port: z.number().int().positive(),
  /** This SKU's uniquely-named root plugin (e.g. "HypeMyStreamGTA-KotH.asi") — its own footprint. */
  modPlugin: z.string().min(1),
  /**
   * Per-SKU auxiliary runtime declarations (beyond the engine-wide ScriptHookV shared runtime).
   *  - `chaosModV`: pinned prerequisite the desktop AUTO-INSTALLS for SKUs that declare it (the
   *    Chaos Mode bridge needs stock ChaosMod V on disk). Resolved deterministically to
   *    `github.com/<sourceRepo>/releases/download/<tag>/<asset>` — never "latest": the bridge
   *    signature-scans the ChaosMod binary, so `tag` MUST match the build the SKU's shipped
   *    signatures target (games/gta/<SKU>/signatures/active.json `version_tag`); bump both
   *    together via tools/update-signatures. A streamer's own ChaosMod install is respected and
   *    never overwritten (see the desktop gta handler).
   * (Old staging rows may still carry a retired `scriptHookVDotNet` block — SHVDN was retired with
   * the C# mod; the non-strict parse strips it.)
   */
  runtimes: z
    .object({
      chaosModV: z
        .object({
          /** GitHub "owner/repo" hosting the pinned release. */
          sourceRepo: z.string().regex(/^[\w.-]+\/[\w.-]+$/, "sourceRepo must be 'owner/repo'"),
          tag: z.string().min(1),
          asset: z.string().min(1),
          /** Exact ChaosMod.asi build the shipped bridge signatures support. */
          sha256: z
            .string()
            .regex(/^[a-f0-9]{64}$/i, "sha256 must be a 64-character hexadecimal digest")
            .optional(),
        })
        .optional(),
    })
    .optional(),
  antiCheat: antiCheatSchema,
  /** Extra dirs removed on uninstall (e.g. an IPC scratch dir). */
  ipcDirs: z.array(z.string()).default([]),
  /**
   * Per-store SKU declarations. GTA V ships on Game Pass and declares BattlEye, so with no block
   * here its non-Steam copies are refused — the same default that protects the Unreal/Unity
   * anti-cheat titles. `steamAppIds` above stays the Steam-SKU fact it always was.
   */
  stores: storesSchema.optional(),
});
export type GtaVEngineConfig = z.infer<typeof gtaVEngineConfigSchema>;

/** The edition a GTA V config targets (`legacy` when the row predates the field). */
export function gtaVEditionOf(config: Pick<GtaVEngineConfig, "edition">): GtaVEdition {
  return config.edition ?? "legacy";
}

const cleoReduxRuntimeSchema = z
  .object({
    version: z.string().regex(/^\d+(?:\.\d+){1,3}$/, "runtime version must be numeric dotted notation"),
    url: pinnedDownloadUrlSchema,
    sha256: sha256Schema,
    runtimeSha256: sha256Schema,
    iniFilesSha256: sha256Schema,
    inputSha256: sha256Schema,
  })
  .strict();

const ultimateAsiLoaderRuntimeSchema = z
  .object({
    version: z.string().regex(/^\d+(?:\.\d+){1,3}$/, "runtime version must be numeric dotted notation"),
    url: pinnedDownloadUrlSchema,
    sha256: sha256Schema,
    loaderSha256: sha256Schema,
  })
  .strict();

/**
 * Store identity + install layout shared by every San Andreas Definitive Edition profile. All SKUs
 * install into the same physical game folder, so each declares its own disjoint `modFiles` under
 * `binariesPath` (the Win64 dir that holds SanAndreas.exe).
 */
const sanAndreasDeLayoutShape = {
  engine: z.literal("gta"),
  steamAppId: z.string().regex(/^[0-9]+$/, "steamAppId must be numeric"),
  baseGameName: z.string().min(1).max(160),
  binariesPath: gtaRelativePathSchema,
  launcherExe: z.string().regex(/^[A-Za-z0-9._-]+$/, "launcherExe must be a safe filename"),
  epicAppName: z.string().regex(/^[a-f0-9]{32}$/i, "epicAppName must be a 32-character hexadecimal id"),
  port: z.number().int().positive(),
  modPlugin: gtaRelativePathSchema,
  modFiles: z
    .array(gtaRelativePathSchema)
    .min(1)
    .refine((paths) => new Set(paths.map((path) => path.toLowerCase())).size === paths.length, {
      message: "modFiles must not contain duplicate paths",
    }),
  antiCheat: antiCheatSchema,
  ipcDirs: z.array(gtaRelativePathSchema),
};

function refineSanAndreasLayout(
  config: { binariesPath: string; modPlugin: string; modFiles: string[]; ipcDirs: string[] },
  ctx: z.RefinementCtx,
): void {
  const binariesPrefix = `${config.binariesPath.toLowerCase()}/`;
  const installPaths = [config.modPlugin, ...config.modFiles, ...config.ipcDirs];
  for (const installPath of installPaths) {
    if (!installPath.toLowerCase().startsWith(binariesPrefix)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "San Andreas mod and IPC paths must live under binariesPath",
        path: ["binariesPath"],
      });
      break;
    }
  }
  if (!config.modFiles.some((path) => path.toLowerCase() === config.modPlugin.toLowerCase())) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "modFiles must include modPlugin",
      path: ["modFiles"],
    });
  }
}

/**
 * GTA Trilogy Definitive Edition profile. Unlike GTA V, this installs a CLEO plugin under the
 * title's Win64 directory and owns one Steam SKU plus an explicit Epic catalog identity.
 */
export const gtaSanAndreasDeEngineConfigSchema = z
  .object({
    ...sanAndreasDeLayoutShape,
    profile: z.literal("san-andreas-de"),
    runtimes: z
      .object({
        cleoRedux: cleoReduxRuntimeSchema,
        ultimateAsiLoader: ultimateAsiLoaderRuntimeSchema,
      })
      .strict(),
  })
  .strict()
  .superRefine(refineSanAndreasLayout);
export type GtaSanAndreasDeEngineConfig = z.infer<typeof gtaSanAndreasDeEngineConfigSchema>;

/**
 * San Andreas DE on HMS's OWN native runtime (Mt Chiliad first): no CLEO Redux, no Ultimate ASI
 * Loader, no shared runtime at all. The mod archive carries a `proxyDll` the game imports at start
 * (e.g. `winmm.dll`, which forwards every export to the system DLL and loads `modPlugin`) plus the
 * mod itself, so the whole stack is this SKU's own hash-gated footprint. A `proxyDll` already on
 * disk that HMS did not write (another mod's loader) is a conflict, never overwritten.
 */
export const gtaSanAndreasDeNativeEngineConfigSchema = z
  .object({
    ...sanAndreasDeLayoutShape,
    profile: z.literal("san-andreas-de-native"),
    /** The loader DLL the game imports (must be one of `modFiles`); foreign copies are never overwritten. */
    proxyDll: gtaRelativePathSchema,
  })
  .strict()
  .superRefine((config, ctx) => {
    refineSanAndreasLayout(config, ctx);
    if (!config.modFiles.some((path) => path.toLowerCase() === config.proxyDll.toLowerCase())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "modFiles must include proxyDll",
        path: ["modFiles"],
      });
    }
    if (config.proxyDll.toLowerCase() === config.modPlugin.toLowerCase()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "proxyDll and modPlugin must be different files",
        path: ["proxyDll"],
      });
    }
  });
export type GtaSanAndreasDeNativeEngineConfig = z.infer<typeof gtaSanAndreasDeNativeEngineConfigSchema>;

/**
 * Per-title GTA config. The optional `gta-v` discriminator preserves existing catalog rows while
 * `san-andreas-de` carries its distinct store, install-layout, and CLEO runtime contract and
 * `san-andreas-de-native` the same store/layout with HMS's own proxy loader instead of a runtime.
 */
export const gtaEngineConfigSchema = z.union([
  gtaSanAndreasDeEngineConfigSchema,
  gtaSanAndreasDeNativeEngineConfigSchema,
  gtaVEngineConfigSchema,
]);
export type GtaEngineConfig = z.infer<typeof gtaEngineConfigSchema>;

const callOfDutyRelativePathSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[A-Za-z0-9._/-]+$/, "path must contain only safe game-relative characters")
  .refine(
    (value) =>
      !value.startsWith("/") &&
      !/^[A-Za-z]:/.test(value) &&
      !value.split("/").includes("..") &&
      !value.includes("//") &&
      !value.endsWith("/"),
    "path must be game-root-relative without traversal, duplicate separators, or a trailing slash",
  );

/**
 * Call of Duty Zombies is a reusable product engine; `profile` selects the concrete game adapter.
 * This first strict arm describes Black Ops III's native `mods/<folder>` layout and config-inbox
 * transport. Future officially-supported Zombies titles add another profile arm rather than
 * scattering title-specific paths through the desktop app.
 */
const blackOps3EngineConfigSchema = z
  .object({
    engine: z.literal("call_of_duty_zombies"),
    profile: z.literal("black-ops-3"),
    exeName: z.literal("BlackOps3.exe"),
    processName: z.literal("BlackOps3"),
    modFolder: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/, "modFolder must be a safe lowercase folder name"),
    install: z
      .object({
        root: z.literal("game"),
        path: callOfDutyRelativePathSchema,
      })
      .strict(),
    transport: z
      .object({
        kind: z.literal("bo3-config-inbox"),
        eventFile: callOfDutyRelativePathSchema,
        logFile: callOfDutyRelativePathSchema,
        triggerKey: z.literal("F8"),
      })
      .strict(),
    /** Arguments are passed to Steam as an argv list, never concatenated into a shell command. */
    launchArgs: z.array(z.string().min(1).max(100)).max(32).default([]),
  })
  .strict()
  .superRefine((config, ctx) => {
    const expectedInstallPath = `mods/${config.modFolder}`;
    if (config.install.path !== expectedInstallPath) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["install", "path"],
        message: `Black Ops III install.path must be ${expectedInstallPath}`,
      });
    }
    const expectedEventFile = `${expectedInstallPath}/hms_event.cfg`;
    if (config.transport.eventFile !== expectedEventFile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["transport", "eventFile"],
        message: `Black Ops III transport.eventFile must be ${expectedEventFile}`,
      });
    }
    if (config.transport.logFile !== "console_mp.log") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["transport", "logFile"],
        message: "Black Ops III transport.logFile must be console_mp.log",
      });
    }
  });

export const callOfDutyZombiesEngineConfigSchema = blackOps3EngineConfigSchema;
export type CallOfDutyZombiesEngineConfig = z.infer<typeof callOfDutyZombiesEngineConfigSchema>;

/**
 * Per-game config for the `hms-internal` engine — HMS-owned games hosted *inside* the desktop app.
 * Unlike the mod engines there is no customer game install: the desktop downloads the game's static
 * web bundle (the catalog `mod_file_url` zip), extracts it under our app-data, and serves it to a
 * sandboxed BrowserWindow. The catalog row carries the per-game window + entry + inbound-bridge port
 * so one generic handler serves every hms-internal game.
 */
export const hmsInternalEngineConfigSchema = z.object({
  engine: z.literal("hms-internal"),
  /** Entry document inside the extracted bundle, relative to its root (e.g. "index.html"). Constrained
   *  to a safe relative path — no absolute paths, no ".." segments — so it can't escape the bundle dir
   *  when appended to the `hms-game://` URL (defence-in-depth alongside the protocol handler's guard). */
  entry: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9._\-/]+$/, "entry must be a relative path of [a-zA-Z0-9._-/]")
    .refine((s) => !s.startsWith("/") && !s.split("/").includes(".."), "entry must be relative and contain no '..'"),
  /**
   * localhost port the host binds for this game's inbound command bridge — the game's existing
   * outbound-webhook contract is preserved, with the listener re-provided in the host process. The
   * per-command webhook URLs point at `127.0.0.1:<webhookPort>/<path>`.
   */
  webhookPort: z.number().int().min(1024).max(65535),
  /** Initial hosted-window size (px). */
  window: z.object({
    width: z.number().int().min(320).max(7680),
    height: z.number().int().min(240).max(4320),
  }),
});
export type HmsInternalEngineConfig = z.infer<typeof hmsInternalEngineConfigSchema>;

/**
 * Per-game config for the `hms-remote` engine — HMS-owned games hosted on a remote server
 * and rendered in a sandboxed BrowserWindow in the desktop app. Unlike hms-internal, the
 * game is not bundled with the desktop app but is accessed via a remote URL. The catalog row
 * carries the per-game gameKey, entry, and window configuration so one generic handler serves
 * every hms-remote game.
 */
export const hmsRemoteEngineConfigSchema = z.object({
  engine: z.literal("hms-remote"),
  /** Slug used in the remote URL path: `${GAME_HOST_URL}/<gameKey>/<entry>`. Kebab-case. */
  gameKey: z.string().regex(/^[a-z][a-z0-9-]*$/, "gameKey must be kebab-case"),
  /** Entry document, relative to the game root. Same safe-relative-path guard as hms-internal. */
  entry: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9._\-\/]+$/, "entry must be a relative path of [a-zA-Z0-9._-/]")
    .refine((s) => !s.startsWith("/") && !s.split("/").includes(".."), "entry must be relative and contain no '..'"),
  /** Loopback port the host binds for this game's inbound command bridge (same outbound-webhook contract
   *  as hms-internal). Per-command webhook URLs point at `127.0.0.1:<webhookPort>/<path>`. Use a value
   *  distinct from any concurrently-open hms-internal game (whose default is 7311) — the loopback server
   *  registry is keyed by port and shared across both engines. */
  webhookPort: z.number().int().min(1024).max(65535),
  /** Initial hosted-window size (px), plus an optional launch presentation. */
  window: z.object({
    width: z.number().int().min(320).max(7680),
    height: z.number().int().min(240).max(4320),
    fullscreen: z.boolean().optional(),
  }),
});
export type HmsRemoteEngineConfig = z.infer<typeof hmsRemoteEngineConfigSchema>;

/**
 * Per-game config for the `minecraft` engine. The desktop hosts the game's server itself, so the
 * catalog row carries where it runs and which Minecraft version the game's plugin is built for.
 * `serverVersion` picks the Paper version line (newest STABLE build of it); bump it in the same PR
 * that re-ships a plugin built for a new version. `hosting` is "local" (a private server the app runs
 * on the streamer's own PC) or "remote" (HMS-hosted: the streamer joins by personal address, and there is no local
 * server, plugin install or mod binary; docs/plans/minecraft-remote-server.md). `map: true` marks a game mode that ships its own world (`hms-map/` in
 * its pack, see minecraft-pack.ts); most games omit it and play on a normally generated world.
 */
export const minecraftEngineConfigSchema = z
  .object({
    engine: z.literal("minecraft"),
    hosting: z.enum(["local", "remote"]),
    serverVersion: z.string().regex(/^\d+\.\d+(?:\.\d+)?$/, "serverVersion must look like 26.3 or 1.21.4"),
    map: z.boolean().optional(),
  })
  .strict();
export type MinecraftEngineConfig = z.infer<typeof minecraftEngineConfigSchema>;

/**
 * Validates a game's `engine_config`. Strict for every engine with a schema arm below;
 * permissive for every other engine (including the empty `{}` default), so adding engine_config to a
 * Unity game — or a GTA row that hasn't been migrated to the strict shape yet — never has to satisfy
 * them.
 */
/**
 * Insomniac engine family (Marvel's Spider-Man Remastered first; Miles Morales / SM2 later). Native
 * x64, no anti-cheat. The mod is a `winmm.dll` proxy plus the HMS DLL dropped into the game root
 * (interleaved footprint, same two-file shape `gtaModZipSpec` packages), talking over a loopback
 * HTTP bridge with the GTA HMAC session model. One Steam SKU per title.
 */
export const insomniacEngineConfigSchema = z
  .object({
    engine: z.literal("insomniac"),
    steamAppId: z.string().regex(/^[0-9]+$/, "steamAppId must be numeric"),
    /** localhost port the bridge binds. Unique per title so several Insomniac games can coexist. */
    port: z.number().int().min(1024).max(65535),
    /** The title's main executable in the install root (the proxy stays inert in helper exes). */
    exeName: z.string().regex(/^[A-Za-z0-9._-]+\.exe$/, "exeName must be a safe .exe filename"),
    /** Files the install drops into the game root, in the mod archive's order. */
    modFiles: z
      .array(z.string().regex(/^[A-Za-z0-9._-]+$/, "modFiles entries must be safe root-level filenames"))
      .min(1)
      .refine((paths) => new Set(paths.map((path) => path.toLowerCase())).size === paths.length, {
        message: "modFiles must not contain duplicate paths",
      }),
    stores: storesSchema.optional(),
  })
  .strict();
export type InsomniacEngineConfig = z.infer<typeof insomniacEngineConfigSchema>;

export const engineConfigSchema = z.union([
  unrealEngineConfigSchema,
  unityEngineConfigSchema,
  gtaEngineConfigSchema,
  callOfDutyZombiesEngineConfigSchema,
  insomniacEngineConfigSchema,
  godotEngineConfigSchema,
  hmsInternalEngineConfigSchema,
  hmsRemoteEngineConfigSchema,
  minecraftEngineConfigSchema,
  z
    .record(z.unknown())
    .refine(
      (v) =>
        v.engine !== "unreal" &&
        v.engine !== "unity" &&
        v.engine !== "gta" &&
        v.engine !== "call_of_duty_zombies" &&
        v.engine !== "insomniac" &&
        v.engine !== "godot" &&
        v.engine !== "hms-internal" &&
        v.engine !== "hms-remote" &&
        v.engine !== "minecraft",
      {
        message:
          "engine 'unreal'/'unity'/'gta'/'call_of_duty_zombies'/'insomniac'/'godot'/'hms-internal'/'hms-remote'/'minecraft' must match its engine_config shape",
      },
    ),
]);
export type EngineConfig = z.infer<typeof engineConfigSchema>;

/** Parse a raw `engine_config` as an Unreal config; returns null if it isn't a valid Unreal config. */
export function parseUnrealEngineConfig(raw: unknown): UnrealEngineConfig | null {
  const result = unrealEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw engine_config as a Unity config; returns null for legacy BepInEx Unity games. */
export function parseUnityEngineConfig(raw: unknown): UnityEngineConfig | null {
  const result = unityEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw `engine_config` as a GTA config; returns null if it isn't a valid GTA config. */
export function parseGtaEngineConfig(raw: unknown): GtaEngineConfig | null {
  const result = gtaEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw `engine_config` as a Call of Duty Zombies config; returns null if it isn't valid. */
export function parseCallOfDutyZombiesEngineConfig(raw: unknown): CallOfDutyZombiesEngineConfig | null {
  const result = callOfDutyZombiesEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw `engine_config` as a Godot config; returns null if it isn't valid. */
export function parseGodotEngineConfig(raw: unknown): GodotEngineConfig | null {
  const result = godotEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw `engine_config` as an hms-internal config; returns null if it isn't valid. */
export function parseHmsInternalEngineConfig(raw: unknown): HmsInternalEngineConfig | null {
  const result = hmsInternalEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw `engine_config` as an hms-remote config; returns null if it isn't valid. */
export function parseHmsRemoteEngineConfig(raw: unknown): HmsRemoteEngineConfig | null {
  const result = hmsRemoteEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parse a raw `engine_config` as a Minecraft config; returns null if it isn't valid. */
export function parseMinecraftEngineConfig(raw: unknown): MinecraftEngineConfig | null {
  const result = minecraftEngineConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}
