import type { SharedRuntimeId } from "@hms/game-manifest";
import type { GameEngine } from "../shared/game-connection-types";
import type { ConflictRecoveryResult, Game, InstallConflict } from "../shared/game-types";

/**
 * Store/launcher an install was detected under. Machine token — never a display label.
 * "rockstar" = Rockstar Games Launcher (GTA titles only); it carries no anti-cheat gate of its own —
 * GTA's BattlEye opt-out disclosure is renderer policy for every store.
 */
export type InstallStore = "steam" | "xbox" | "epic" | "rockstar";

/** A detected on-disk install of a game, surfaced to the setup wizard. */
export type EngineInstallation = {
  /** DB game id this install belongs to. */
  gameId: string;
  path: string;
  label: string;
  details: string[];
  /**
   * Which store the install was detected under. Machine token — the renderer translates its own
   * labels and must never parse the display `label`. Absent ⇒ "steam" (true for every handler that
   * predates this field).
   */
  source?: InstallStore;
};

/**
 * Launching an Xbox app (Game Pass) install from our side is unreliable (MSIXVC licensing wants the
 * Xbox app to start the game), so handlers throw this instead of firing a Steam URI at a store that
 * doesn't own the install. The IPC layer forwards `code` so the renderer can show a translated,
 * friendly message; the English message here is only the fallback.
 */
export class XboxLaunchUnsupportedError extends Error {
  readonly code = "XBOX_LAUNCH_UNSUPPORTED";
  constructor(gameName: string) {
    super(
      `${gameName} is installed through the Xbox app — start it from the Xbox app and it will connect automatically.`,
    );
    this.name = "XboxLaunchUnsupportedError";
  }
}

/**
 * A game with `engine_config.antiCheat` on a path under an Xbox gaming root. The anti-cheat
 * machinery is Steam-shaped (direct-exe + SteamAppId env, Steam launch flags) and unvalidated on
 * GDK builds — and, worse than launch, INSTALLING loader DLLs into an EAC-protected Game Pass
 * build risks the anti-cheat flagging the user's account when they later start the game normally
 * from the Xbox app. So both install and launch refuse with this error until the game's manifest
 * declares a validated Xbox strategy. The message deliberately does NOT suggest launching from
 * the Xbox app.
 */
export class XboxAntiCheatUnsupportedError extends Error {
  readonly code = "XBOX_ANTICHEAT_UNSUPPORTED";
  constructor(gameName: string) {
    super(
      `The Game Pass version of ${gameName} is protected by anti-cheat and isn't supported yet — use the Steam version to play with mods.`,
    );
    this.name = "XboxAntiCheatUnsupportedError";
  }
}

/**
 * A declared `stores.epic` block with `launch: "launcher-only"` — a validated no-anti-cheat Epic
 * SKU the user starts from the Epic launcher themselves; the mod connects once it is running.
 */
export class EpicLaunchUnsupportedError extends Error {
  readonly code = "EPIC_LAUNCH_UNSUPPORTED";
  constructor(gameName: string) {
    super(
      `${gameName} is installed through the Epic Games Launcher — start it from there and it will connect automatically.`,
    );
    this.name = "EpicLaunchUnsupportedError";
  }
}

/**
 * A game with `engine_config.antiCheat` on a path under an Epic launcher install. Same reasoning
 * as the Xbox gate: the anti-cheat machinery is Steam-shaped (direct-exe + SteamAppId env) and
 * unvalidated on Epic builds, and installing loader DLLs into an anti-cheat-protected build risks
 * flagging the user's account when they later start the game from the Epic launcher. Both install
 * and launch refuse until the game's manifest declares a validated `stores.epic` block.
 */
export class EpicAntiCheatUnsupportedError extends Error {
  readonly code = "EPIC_ANTICHEAT_UNSUPPORTED";
  constructor(gameName: string) {
    super(
      `The Epic Games version of ${gameName} is protected by anti-cheat and isn't supported yet — use the Steam version to play with mods.`,
    );
    this.name = "EpicAntiCheatUnsupportedError";
  }
}

/**
 * The game folder is not writable for the current user (typical Epic/Rockstar installs under
 * Program Files). The desktop asks Windows for a one-shot UAC grant, then continues unelevated.
 * `code` is forwarded over IPC so the renderer can show translated copy.
 */
export class InstallPathNotWritableError extends Error {
  readonly code: "INSTALL_PATH_NOT_WRITABLE" | "INSTALL_PATH_WRITE_CANCELLED";
  readonly reason: "cancelled" | "failed";
  constructor(reason: "cancelled" | "failed" = "failed") {
    super(
      reason === "cancelled"
        ? "Administrator permission was declined. Accept the Windows prompt to install into this game folder."
        : "This game folder is read-only. Accept the Windows administrator prompt, then try again.",
    );
    this.name = "InstallPathNotWritableError";
    this.reason = reason;
    this.code = reason === "cancelled" ? "INSTALL_PATH_WRITE_CANCELLED" : "INSTALL_PATH_NOT_WRITABLE";
  }
}

/**
 * Static transport shape carried on the engine descriptor (MOD-NORMALIZATION.md §2). The *kind*
 * is fixed per engine; per-game params (the actual port for `localhost-http`, the webhook URL for
 * `http-relay`) are resolved from `engine_config` at dispatch time, never baked in here. Dispatch /
 * health / connection then `switch (transport.kind)` and stop knowing engine names.
 *
 *   - localhost-http: a local mod HTTP bridge (Unity/Minecraft/GTA/Unreal). Port from engine_config.
 *   - http-relay:     a cloud engine reached through the API (api-route) or an outbound webhook
 *                     (outbound-url). Collapses the old remote-dispatch + outbound-webhook so a new
 *                     cloud engine is a manifest edit, not a mod-client edit.
 *   - game-inbox:     a game-native local inbox whose concrete files/protocol come from per-game config.
 *   - null:           in-process (keyboard) — no transport; dispatched by the keyboard queue.
 *
 * `game-inbox` is deliberately protocol-scoped; it does not permit arbitrary file or console input.
 */
export type Transport =
  | { kind: "localhost-http"; pathPrefix: string }
  | {
      kind: "http-relay";
      target: "api-route" | "outbound-url";
      route?: string;
      urlFrom?: string;
      method: "POST" | "GET";
      bodyTemplate: "command-envelope" | "query-params";
    }
  | { kind: "game-inbox"; protocol: "cod-zombies-v2" }
  | null;

/** Static, game-independent description of an engine. The only required member of a handler. */
export type EngineDescriptor = {
  engine: GameEngine;
  /** How commands/health reach the mod for this engine (static kind; per-game params resolved later). */
  transport: Transport;
  /** Shared loader/injector this engine's mods depend on, if any (refcounted in the runtime ledger). */
  sharedRuntime?: SharedRuntimeId;
};

/**
 * DISK FACTS ONLY for one install (MOD-NORMALIZATION.md §2). `modVersion`, `updateAvailable`, and
 * runtime-update are derived at the call site (catalog + sourceHash + fetchRuntimeLatest) — never
 * baked into the scan, never read from disk. No-physical engines have no `inspect`, so absence of
 * this is "no physical install", NOT "healthy".
 */
export type InstallState = {
  /** Our mod's owned footprint is present on disk. */
  installed: boolean;
  /** The shared runtime (e.g. UE4SS) is present on disk. */
  runtimePresent: boolean;
  /** We recorded ownership of that runtime at install (it was not already on disk). */
  runtimeManagedByUs: boolean;
  /** Opaque upstream identity recorded after the last successful runtime extraction. */
  runtimeReleaseId?: string | null;
  /** Mandatory explicit update needed before setup/launch can continue (GTA legacy baseline). */
  runtimeBaselineRequired?: boolean;
  /** Required runtime files are partial or no longer match the recorded footprint. */
  runtimeNeedsRepair?: boolean;
  /** Version read from a trustworthy installed package marker, when the engine supplies one. */
  installedVersion?: string | null;
  /** Deterministic shared-loader or mod-stack conflicts found during inspection. */
  conflicts?: InstallConflict[];
  /**
   * Unity IL2CPP only: generated BepInEx interop does not match the shipping UnityPlayer version
   * (or the stamp is missing). Prompt Repair — do not block Launch and do not set runtimeNeedsRepair.
   */
  il2cppInteropStale?: boolean;
};

export type SimpleResult = { success: true };

/** Outcome of ensuring a shared runtime is present + recording/ refreshing ownership in the ledger. */
export type RuntimeResult = { success: true; runtime: SharedRuntimeId; managedByUs: boolean };

/** Upstream runtime identity. releaseId is opaque and compared with exact equality only. */
export type RuntimeRelease = { releaseId: string; displayVersion: string };

/**
 * Outcome of installing the mod: what we captured into the hashed footprint, plus — on an
 * over-the-top update — how many superseded prior files were reaped (hash-gated) and how many
 * could not be deleted (locked; carried into the new footprint so the next pass retries).
 */
export type InstallResult = { success: true; filesWritten: number; reaped?: number; reapFailed?: number };

/** Outcome of an uninstall: the footprint files we removed + any we could not (locked, etc.). */
export type RemoveResult = { removed: string[]; failed: string[] };

/**
 * Capability-based engine handler (MOD-NORMALIZATION.md §2). A handler is a static `descriptor`
 * plus only the capability methods its archetype needs — every method is optional. The IPC layer
 * asks "has capability X?" rather than assuming. No-physical engines are almost pure descriptors.
 *
 * `EngineKind` is intentionally absent: it is derivable from `footprint.archetype` + which
 * capabilities are present, so it is never stored.
 */
export interface EngineHandler {
  readonly descriptor: EngineDescriptor;
  /**
   * Per-game override for the descriptor's shared runtime. Returning null means this game uses its
   * own native loader and has no runtime dependency; absent preserves the engine-wide default.
   */
  sharedRuntimeFor?(game: Game): SharedRuntimeId | null;
  /** Find on-disk installs (e.g. scan Steam libraries). Absent ⇒ no physical install. */
  detect?(game: Game): Promise<EngineInstallation[]>;
  /** Validate a user-picked install directory before it is recorded or used for setup writes. */
  validateInstallPath?(installPath: string, game: Game): string | null;
  /**
   * True when a user-picked folder is a store copy this engine can't mod (Black Ops III from the Xbox app or
   * Microsoft Store: only Steam's copy loads mods). GAME_SET_INSTALL_DIR refuses it with `STEAM_COPY_REQUIRED`
   * before `validateInstallPath`, so the app can say "Steam version only" in the user's language.
   */
  isUnsupportedStoreCopy?(installPath: string, game: Game): boolean;
  /**
   * Resolve a fixed path this engine owns, independent of disk detection or a user-picked folder
   * (e.g. an app-data dir for an in-app-hosted game). When present, the IPC layer prefers it over
   * `detect`, so install/inspect/launch have a target even before the first install. `hms-internal`
   * is the only engine that implements this today.
   */
  resolvePath?(game: Game): string | null;
  /** Recompute install state from disk. Returns DISK FACTS ONLY. */
  inspect?(installPath: string, game: Game): Promise<InstallState>;
  /** Ensure the shared runtime is present, recording ownership (refcounted). */
  ensureRuntime?(installPath: string, game: Game): Promise<RuntimeResult>;
  /** Install our mod, capturing the hashed footprint of exactly what we wrote. */
  installMod?(installPath: string, game: Game): Promise<InstallResult>;
  /** Remove EXACTLY our hashed footprint + decref the shared runtime. */
  uninstall?(installPath: string, game: Game): Promise<RemoveResult>;
  /**
   * Destructive recovery: blunt-remove the WHOLE runtime layer (loader + every mod in it, ours or
   * not) and this game's ledger records, leaving the path as if the loader was never installed.
   * Only invoked behind an explicit user confirmation (the "Clean & repair" modal names the loss of
   * third-party mods); callers follow it with ensureRuntime + installMod to rebuild fresh.
   */
  deepClean?(installPath: string, game: Game): Promise<RemoveResult>;
  /**
   * Targeted recovery for conflicts returned by `inspect`: quarantine only the implicated paths,
   * then restore any manifest-pinned dependency needed by this game. Unlike `deepClean`, this must
   * not remove an entire shared loader or unrelated third-party mods.
   */
  recoverConflicts?(installPath: string, game: Game): Promise<ConflictRecoveryResult>;
  /** Launch the game (engine-specific: e.g. EAC-bypass direct exe vs Steam URI). */
  launch?(installPath: string, game: Game): Promise<SimpleResult>;
  openFolder?(installPath: string, game: Game): Promise<void>;
  /** Reachability of a no-physical engine (webhook HEAD / Roblox link). Absent ⇒ unknown, not ok. */
  probeLiveness?(game: Game): Promise<{ reachable: boolean }>;
  /** Latest available shared-runtime release, for the "update available" banner. */
  fetchRuntimeLatest?(game: Game): Promise<RuntimeRelease | null>;
}

/** Resolve the runtime dependency for one catalog game, preserving static handlers by default. */
export function resolveSharedRuntime(handler: EngineHandler, game: Game): SharedRuntimeId | null {
  return handler.sharedRuntimeFor ? handler.sharedRuntimeFor(game) : (handler.descriptor.sharedRuntime ?? null);
}

/**
 * Whether install/launch must be refused while the shared runtime is missing or stale. Only engines
 * with a SEPARATE runtime installer (`ensureRuntime`: unreal/UE4SS, gta/ScriptHookV) gate — their
 * wizard has a runtime step that can satisfy the refusal. Engines that bundle the runtime inside
 * the mod zip (unity/BepInEx) declare a sharedRuntime for ownership refcounting only and must never
 * gate: `installMod` IS the runtime install, so `runtimePresent: false` is the normal pre-install
 * state, not an error.
 */
export function runtimeGateApplies(handler: EngineHandler, game: Game): boolean {
  return Boolean(resolveSharedRuntime(handler, game) && handler.ensureRuntime && handler.inspect);
}
