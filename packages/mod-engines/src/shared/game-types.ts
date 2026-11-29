import type { EngineConfig } from "@hms/game-manifest";
import type { TKey } from "@hms/i18n";

/*
 * Catalog/setup types the engine handlers consume. Owned here so @hms/mod-engines has no dependency on
 * the desktop app; apps/desktop/src/shared/game-types.ts re-exports them for the renderer + main.
 */
/**
 * A concrete on-disk condition that can prevent an engine's mod stack from working correctly.
 * Handlers report only deterministic conflicts; ordinary third-party mods are not conflicts merely
 * because they share a loader.
 */
export type InstallConflict = {
  /** Stable, engine-owned identifier used in logs and tests. */
  code: string;
  severity: "warning" | "blocking";
  /** Localizable English source keys; interpolation values stay separate from translated copy. */
  title: TKey;
  detail: TKey;
  detailParams?: Record<string, string | number>;
  /** Game-root-relative files or directories implicated by the detector. */
  paths: string[];
  /** True when the handler can safely resolve this through its targeted recovery capability. */
  recoverable: boolean;
  /** Optional localizable disclosure for side effects of the targeted recovery. */
  recoveryNotice?: TKey;
};

/** Outcome of targeted conflict recovery; original files remain in the relative backup folder. */
export type ConflictRecoveryResult = {
  status: "complete" | "partial";
  quarantined: string[];
  /** Game-root-relative paths that could not be moved into the backup. */
  failed: string[];
  backupPath: string | null;
  /** True when quarantine succeeded but the engine's supported stack could not be restored. */
  repairFailed: boolean;
};

/** Server-computed per-user visibility state (from GET /api/games). The client renders this and never
 *  recomputes locks. Absent only for DEV local-manifest games, which are always unlocked. */
export type GameState = "play" | "alpha" | "beta" | "locked:coming_soon" | "locked:maintenance" | "locked:plan";

export type Game = {
  id: string;
  name: string;
  iconUrl: string | null;
  bannerUrl: string | null;
  posterUrl?: string | null;
  storeLinks?: import("@hms/game-manifest").StoreLinks;
  providers?: string[];
  collections?: { slug: string; name: string; sortOrder: number }[];
  description: string | null;
  engine: string;
  gameLocation: string | null;
  modFileUrl: string | null;
  modVersion: string;
  releaseStatus: string;
  serverOrigin?: string | null;
  /** Kebab-case identifier the Unity-engine mod reports in /api/health. Set in admin. */
  modSlug?: string | null;
  hmacEnabled: boolean;
  displayOrder?: number;
  keyboardGapMs?: number | null;
  /** Steam App ID for auto-detecting the game's install folder on the desktop app. Set for Unity + Unreal games. */
  steamAppId: string | null;
  /** Per-game engine config (JSONB). Drives the unified Unreal handler. Empty `{}` for other engines. */
  engineConfig?: EngineConfig | null;
  /** DEV-only (`bun run dev`): set when this game + its commands come straight from the local manifest
   *  rather than the reflected catalog. Drives the "local manifest" badge. Never set in packaged builds. */
  source?: "local-manifest";
  /** Server-computed visibility state for THIS user (alpha/beta/locked/play). Absent for dev games. */
  state?: GameState;
  createdAt: string;
  updatedAt: string;
};

/**
 * One on-disk copy of a game found by the engine handler's `detect()`, as surfaced on
 * GameSetupStatus. `label` and `details` are handler-provided display strings ("Steam", "Xbox",
 * "BepInEx installed", "no mod"); `source` is the machine token — the renderer must branch on
 * `source`, never parse `label`.
 */
export type DetectedGameInstall = {
  path: string;
  label: string;
  source: "steam" | "xbox" | "epic" | "rockstar";
  details: string[];
};

/** Combined setup state for one game, returned by GAME_CHECK_SETUP and read by the setup wizard. */
export type GameSetupStatus = {
  installPath: string | null;
  /**
   * How installPath was resolved: a detected store install ("steam"/"xbox"/"epic"/"rockstar"), the
   * user's manual folder pick ("manual"), an engine-owned fixed path ("fixed"), or null when no path
   * resolved. Display-only — never gates behavior.
   */
  installSource?: "steam" | "xbox" | "epic" | "rockstar" | "manual" | "fixed" | null;
  /**
   * True when installPath came from the recorded installs.json entry — a copy already committed to
   * by a completed install or an explicit pick. When false and more than one installable copy was
   * detected, the setup wizard asks which copy to use before installing anything
   * (`installChoiceRequired`); a recorded choice is never re-asked.
   */
  installPathRecorded?: boolean;
  /**
   * Every install detect() found — the same list the main process already computes to resolve
   * installPath, surfaced instead of discarded so the install flow can offer a choice when a game
   * exists under more than one store without a second scan. Optional: absent from older/launch-only
   * status shapes, in which case callers treat it as empty.
   */
  detectedInstalls?: DetectedGameInstall[];
  hasDependencies: boolean;
  /** True only when WE installed the shared runtime (UE4SS); false for a pre-existing / shared one. */
  runtimeManagedByUs: boolean;
  hasMod: boolean;
  modVersion: string | null;
  modSourceHash: string | null;
  dependency?: {
    /** Opaque upstream identity; compared with exact equality, never semver ordering. */
    installedReleaseId: string | null;
    /** GTA-only mandatory one-time baseline/repair gate. */
    baselineRequired: boolean;
    needsRepair: boolean;
  } | null;
  /** Deterministic on-disk mod conflicts reported by the engine handler. */
  conflicts?: InstallConflict[];
  /**
   * Unity IL2CPP: generated interop does not match the shipping Unity player (or the stamp is
   * missing). StatusStrip shows Repair; Launch stays enabled.
   */
  il2cppInteropStale?: boolean;
};

/** Latest shared-runtime identity returned by the engine-specific upstream source. */
export type RuntimeRelease = { releaseId: string; displayVersion: string };

// `requestId` on the failure arm is the x-request-id the api-client sent (and the
// server echoed) for that call — quote it to find the request's server-side logs.
export type IpcResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; requestId?: string };
