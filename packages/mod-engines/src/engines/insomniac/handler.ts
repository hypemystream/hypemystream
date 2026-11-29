import * as fs from "node:fs";
import * as path from "node:path";
import { type InsomniacEngineConfig, insomniacEngineConfigSchema } from "@hms/game-manifest";
import { getEngineHost } from "../../host";
import { log } from "../../log";
import { resolveModDownloadUrl } from "../../mod-installer";
import type { ConflictRecoveryResult, Game, InstallConflict } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { pathExists } from "../../store-names";
import { ensureUserWritableInstallPath } from "../ensure-user-writable";
import {
  beginInstall,
  buildFootprintFilesAsync,
  clearFootprint,
  clearInstall,
  completeInstall,
  computeInheritableRels,
  getFootprint,
  hashFileAsync,
  hashSourceUrl,
  reapSupersededFilesAsync,
  removeOwnedFilesAsync,
  setInstall,
} from "../install-state";
import { CONFLICT_BACKUP_DIR, installModArchiveHashed, quarantineConflict } from "../root-archive-install";
import type {
  EngineDescriptor,
  EngineHandler,
  EngineInstallation,
  InstallResult,
  InstallState,
  RemoveResult,
  SimpleResult,
} from "../types";

/**
 * Insomniac engine family (Marvel's Spider-Man Remastered first). The mod is two files dropped into
 * the game root — a `winmm.dll` proxy the exe imports before running a single instruction of its
 * own, and the HMS DLL it loads — talking over a loopback HTTP bridge at the root path with the
 * GTA HMAC session model. No shared runtime: the proxy ships inside the mod archive.
 *
 * Install mirrors GTA San Andreas's native profile (the other winmm.dll proxy): the archive must hold
 * exactly `modFiles`, the footprint is hashed so uninstall removes only our bytes, and a `winmm.dll`
 * we cannot prove is ours is another mod's loader — never overwritten, reported as a recoverable
 * conflict that `recoverConflicts` moves into a backup folder.
 */

const descriptor: EngineDescriptor = {
  engine: "insomniac",
  transport: { kind: "localhost-http", pathPrefix: "" },
};

/** The proxy loader's file name. Other mods (and ASI loaders) commonly ship one too. */
const PROXY_DLL = "winmm.dll";

function cfgOf(game: Game): InsomniacEngineConfig | null {
  const parsed = insomniacEngineConfigSchema.safeParse(game.engineConfig);
  return parsed.success ? parsed.data : null;
}

function requireCfg(game: Game): InsomniacEngineConfig {
  const cfg = cfgOf(game);
  if (!cfg) throw new Error("This game has no Insomniac engine config.");
  return cfg;
}

function modFilesPresent(installPath: string, cfg: InsomniacEngineConfig): boolean {
  return cfg.modFiles.every((file) => fs.existsSync(path.join(installPath, file)));
}

/** The proxy rel as the config spells it, or null when this title ships no winmm.dll. */
function proxyRel(cfg: InsomniacEngineConfig): string | null {
  return cfg.modFiles.find((rel) => rel.toLowerCase() === PROXY_DLL) ?? null;
}

/**
 * Whether the `winmm.dll` on disk is someone else's: present, and not a file our footprint recorded
 * as written by us with the same bytes.
 */
async function foreignProxyDll(dir: string, gameId: string, cfg: InsomniacEngineConfig): Promise<boolean> {
  const rel = proxyRel(cfg);
  if (!rel) return false;
  const abs = path.join(dir, rel);
  if (!(await pathExists(abs))) return false;
  const recorded = getFootprint(dir, gameId)?.files.find((file) => file.rel.toLowerCase() === rel.toLowerCase());
  if (!recorded || recorded.preexisted) return true;
  return (await hashFileAsync(abs)) !== recorded.sha256;
}

async function detectConflicts(dir: string, gameId: string, cfg: InsomniacEngineConfig): Promise<InstallConflict[]> {
  const rel = proxyRel(cfg);
  if (!rel || !(await foreignProxyDll(dir, gameId, cfg))) return [];
  return [
    {
      code: "insomniac-foreign-proxy-dll",
      severity: "blocking",
      // Same copy as GTA San Andreas's proxy conflict (already translated).
      title: "Another mod loader is installed",
      detail:
        "{file} next to the game was not installed by HypeMyStream. It is probably another mod's loader, so it will not be overwritten.",
      detailParams: { file: rel },
      paths: [rel],
      recoverable: true,
      recoveryNotice: "The other loader will be moved to a backup folder inside the game directory.",
    },
  ];
}

export const insomniacHandler: EngineHandler = {
  descriptor,

  sharedRuntimeFor(): null {
    return null;
  },

  validateInstallPath(installPath, game): string | null {
    const cfg = cfgOf(game);
    if (!cfg) return "This game has no Insomniac engine config.";
    if (!fs.existsSync(path.join(installPath, cfg.exeName))) {
      return `Select the folder containing ${cfg.exeName}.`;
    }
    return null;
  },

  async detect(game): Promise<EngineInstallation[]> {
    const cfg = cfgOf(game);
    if (!cfg) return [];
    const steamDir = await findSteamGameInstallPath(cfg.steamAppId);
    if (!steamDir || !fs.existsSync(path.join(steamDir, cfg.exeName))) return [];
    return [
      {
        gameId: game.id,
        path: steamDir,
        label: "Steam",
        source: "steam",
        details: [modFilesPresent(steamDir, cfg) ? "mod installed" : "no mod"],
      },
    ];
  },

  async inspect(installPath, game): Promise<InstallState> {
    const cfg = cfgOf(game);
    if (!cfg) return { installed: false, runtimePresent: true, runtimeManagedByUs: false, conflicts: [] };
    const conflicts = await detectConflicts(installPath, game.id, cfg);
    return {
      installed: modFilesPresent(installPath, cfg),
      // No separate runtime: the proxy is part of the mod footprint. Report the runtime as present
      // so nothing waits on a runtime step that does not exist.
      runtimePresent: true,
      runtimeManagedByUs: false,
      runtimeReleaseId: null,
      runtimeBaselineRequired: false,
      runtimeNeedsRepair: false,
      conflicts,
    };
  },

  async recoverConflicts(installPath, game): Promise<ConflictRecoveryResult> {
    const cfg = requireCfg(game);
    await ensureUserWritableInstallPath(installPath);
    const conflicts = await detectConflicts(installPath, game.id, cfg);
    if (conflicts.length === 0) {
      return { status: "complete", quarantined: [], failed: [], backupPath: null, repairFailed: false };
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    let backupPath = path.join(CONFLICT_BACKUP_DIR, stamp);
    for (let suffix = 2; fs.existsSync(path.join(installPath, backupPath)); suffix++) {
      backupPath = path.join(CONFLICT_BACKUP_DIR, `${stamp}-${suffix}`);
    }
    const quarantined: string[] = [];
    const failed: string[] = [];
    for (const conflict of conflicts) {
      const result = quarantineConflict(installPath, backupPath, conflict);
      quarantined.push(...result.quarantined);
      failed.push(...result.failed);
    }
    const status = failed.length > 0 ? "partial" : "complete";
    log(status === "partial" ? "warn" : "info", "Mod conflicts: targeted recovery completed", {
      gameId: game.id,
      conflictCodes: conflicts.map((conflict) => conflict.code),
      quarantined,
      failed,
      backupPath: quarantined.length > 0 ? backupPath : null,
    });
    return {
      status,
      quarantined,
      failed,
      backupPath: quarantined.length > 0 ? backupPath : null,
      repairFailed: false,
    };
  },

  async installMod(installPath, game): Promise<InstallResult> {
    const cfg = requireCfg(game);
    const invalidPath = insomniacHandler.validateInstallPath?.(installPath, game);
    if (invalidPath) throw new Error(invalidPath);
    await ensureUserWritableInstallPath(installPath);

    let devModUrl: string | null = null;
    if (getEngineHost().isDev && process.env.HMS_DEV_MOD_BASE_URL) {
      const slug = game.modSlug ?? (await getEngineHost().devManifestSlug?.(game.id));
      if (slug) {
        devModUrl = `${process.env.HMS_DEV_MOD_BASE_URL.replace(/\/$/, "")}/${encodeURIComponent(slug)}.zip`;
      }
    }
    if (!devModUrl && !game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);

    // Over-the-top update: prior-owned files still byte-identical on disk stay ours.
    const prior = getFootprint(installPath, game.id);
    const inherited = await computeInheritableRels(installPath, prior);
    if (await foreignProxyDll(installPath, game.id, cfg)) {
      // Never overwrite (and later claim) another mod's loader. Resolved via recoverConflicts.
      throw new Error(
        `${PROXY_DLL} already exists and was not installed by HypeMyStream. Move it out of the game folder (or use Fix in the app) and try again.`,
      );
    }

    // Exchange the identity URL for a fetchable (signed) one BEFORE journalling install intent, so an
    // unauthorized user fails here with the prior footprint untouched.
    const zipUrl = devModUrl ?? (await resolveModDownloadUrl(game));

    beginInstall(installPath, game.id, undefined, prior?.files);
    try {
      const { rels, preexistedRels } = await installModArchiveHashed(installPath, zipUrl, cfg.modFiles, game.name);
      const files = await buildFootprintFilesAsync(installPath, rels, { preexistedRels, inheritedRels: inherited });
      const { result: reap, carryover } = await reapSupersededFilesAsync(installPath, prior, files);
      completeInstall(installPath, game.id, files.concat(carryover), undefined);
      setInstall(game.id, { path: installPath, sourceHash: hashSourceUrl(devModUrl ?? game.modFileUrl!) });
      return { success: true, filesWritten: files.length, reaped: reap.removed.length, reapFailed: reap.failed.length };
    } catch (err) {
      // Failed (not crashed) install: restore the prior footprint or clear a fresh install's journal.
      if (prior) completeInstall(installPath, game.id, prior.files, prior.runtime);
      else clearFootprint(installPath, game.id);
      throw err;
    }
  },

  async uninstall(installPath, game): Promise<RemoveResult> {
    await ensureUserWritableInstallPath(installPath);
    const footprint = getFootprint(installPath, game.id);
    if (!footprint) {
      clearInstall(game.id);
      return { removed: [], failed: [] };
    }
    // Hash-gated: a file another mod replaced since our install is left alone.
    const { removed, failed } = await removeOwnedFilesAsync(installPath, footprint);
    if (failed.length > 0) {
      // Locked (game running): keep the leftovers on the ledger so the next uninstall retries.
      const failedRels = new Set(failed);
      completeInstall(
        installPath,
        game.id,
        footprint.files.filter((file) => failedRels.has(file.rel)),
        footprint.runtime,
      );
    } else {
      clearFootprint(installPath, game.id);
      clearInstall(game.id);
    }
    return { removed, failed };
  },

  async launch(_installPath, game): Promise<SimpleResult> {
    const cfg = requireCfg(game);
    // Steam keeps the overlay, playtime and the user's launch options.
    await getEngineHost().openExternal(`steam://run/${cfg.steamAppId}`);
    return { success: true };
  },

  async openFolder(installPath): Promise<void> {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },
};
