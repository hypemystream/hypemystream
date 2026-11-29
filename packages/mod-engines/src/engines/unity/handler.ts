import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { type SharedRuntimeId, type UnityEngineConfig, parseUnityEngineConfig } from "@hms/game-manifest";
import extract from "extract-zip";
import { epicLaunchUrl, findEpicAppByInstallPath, findEpicGameInstallPath } from "../../epic/library";
import { getEngineHost } from "../../host";
import { downloadFile, resolveModDownloadUrl } from "../../mod-installer";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { pathExists } from "../../store-names";
import { findXboxGameInstallPath, isXboxInstallPath } from "../../xbox/library";
import { resolveXboxRegisteredExecutable } from "../../xbox/registered-exe";
import { assertNoStoreAntiCheatConflict, configuredAntiCheat } from "../anti-cheat-guard";
import {
  beginInstall,
  buildFootprintFilesAsync,
  clearFootprint,
  clearInstall,
  clearRuntimeOwner,
  completeInstall,
  computeInheritableRels,
  gameIdsOnPath,
  getFootprint,
  getRuntimeOwner,
  hashFile,
  hashFileAsync,
  hashSourceUrl,
  reapSupersededFilesAsync,
  removeOwnedFilesAsync,
  setInstall,
  setRuntimeOwner,
} from "../install-state";
import { xboxStoreOverlay } from "../store-overlay";
import {
  type EngineDescriptor,
  type EngineHandler,
  type EngineInstallation,
  type InstallResult,
  type InstallState,
  type InstallStore,
  type RemoveResult,
  type RuntimeResult,
  type SimpleResult,
  XboxAntiCheatUnsupportedError,
  XboxLaunchUnsupportedError,
} from "../types";
import {
  backfillIl2cppStamp,
  il2cppInteropStale,
  readIl2cppStamp,
  stampsDiffer,
  wipeIl2cppGenerated,
} from "./il2cpp-stamp";

/**
 * Unity / BepInEx handler (MOD-NORMALIZATION.md §2,§3). Archetype: SELF-CONTAINED — our mod lives
 * entirely under `BepInEx/plugins/EmbeddedServer/`. BepInEx is the shared runtime; the Unity mod zip
 * ships BepInEx alongside the plugin, so `ensureRuntime` is satisfied by `installMod` and ownership
 * is recorded there (managedByUs only when BepInEx was NOT already on disk before we wrote it).
 *
 * Every deletion is hash-gated against the footprint we captured at install, so we never remove a
 * BepInEx the streamer brought, a third-party plugin, or a config.lua they edited.
 */
const BEPINEX_RUNTIME: SharedRuntimeId = "bepinex";

function nativeUnityConfig(game: Game): UnityEngineConfig | null {
  return parseUnityEngineConfig(game.engineConfig);
}

function gameRelativePath(installPath: string, relativePath: string): string {
  return path.join(installPath, ...relativePath.split("/"));
}

function nativeModFolder(installPath: string, config: UnityEngineConfig): string {
  return gameRelativePath(installPath, config.loader.modFolder);
}

function sharedRuntimeForGame(game: Game): SharedRuntimeId | null {
  return nativeUnityConfig(game) ? null : BEPINEX_RUNTIME;
}

/** Known plugin folders, relative to the install root. Shared with mod-doctor's Unity adapter. */
export const PLUGIN_DIR_RELS = [
  ["BepInEx", "plugins", "EmbeddedServer"],
  ["BepInEx", "plugins", "HypeMyStream"],
];

export function pluginDirs(installPath: string): string[] {
  return PLUGIN_DIR_RELS.map((rel) => path.join(installPath, ...rel));
}

/**
 * Core markers used for runtime presence and fingerprinting. BepInEx 5 ships `BepInEx.dll`;
 * BepInEx 6 (Mono and IL2CPP) ships `BepInEx.Core.dll`. Keep v5 first so a legacy install that
 * happens to contain both files retains its previous fingerprint selection.
 */
const BEPINEX_CORE_DLL_RELS = [
  ["BepInEx", "core", "BepInEx.dll"],
  ["BepInEx", "core", "BepInEx.Core.dll"],
] as const;

export function bepInExCoreDll(installPath: string): string | null {
  for (const rel of BEPINEX_CORE_DLL_RELS) {
    const candidate = path.join(installPath, ...rel);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function hasBepInEx(installPath: string): boolean {
  return bepInExCoreDll(installPath) !== null;
}

// Async twins of the presence checks for detect/inspect, which run on every game-page open in the
// Electron main process; the sync forms stay for the (cold) install/uninstall paths and mod-doctor.
async function hasBepInExAsync(installPath: string): Promise<boolean> {
  const found = await Promise.all(BEPINEX_CORE_DLL_RELS.map((rel) => pathExists(path.join(installPath, ...rel))));
  return found.some(Boolean);
}

/**
 * A Unity game root contains an executable with its matching `<name>_Data` directory. Ignore
 * helper executables such as UnityCrashHandler64.exe, which do not have a matching data folder.
 */
async function isUnityGameRoot(dir: string): Promise<boolean> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  const checks = entries
    .filter((entry) => entry.isFile() && path.extname(entry.name).toLowerCase() === ".exe")
    .map(async (entry) => {
      const dataDir = `${path.basename(entry.name, path.extname(entry.name))}_Data`;
      try {
        return (await fs.promises.stat(path.join(dir, dataDir))).isDirectory();
      } catch {
        return false;
      }
    });
  return (await Promise.all(checks)).some(Boolean);
}

/**
 * Steam/Epic normally return the real Unity root, but some depots wrap it in one extra directory
 * (How to Fish is one example). Discover that shape generically instead of accumulating per-title
 * exceptions. We only descend one level and only when exactly one child has Unity's exe + `_Data`
 * pair; ambiguous launcher/container folders remain untouched for manual selection.
 */
async function normalizeUnityInstallRoot(installPath: string, game: Game): Promise<string> {
  if (await isUnityGameRoot(installPath)) return installPath;

  let candidates: string[];
  try {
    const children = (await fs.promises.readdir(installPath, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(installPath, entry.name));
    const roots = await Promise.all(children.map(isUnityGameRoot));
    candidates = children.filter((_child, index) => roots[index]);
  } catch {
    return installPath;
  }

  if (candidates.length === 1) return candidates[0];
  const named = candidates.filter((candidate) => path.basename(candidate).toLowerCase() === game.name.toLowerCase());
  return named.length === 1 ? named[0] : installPath;
}

export function hasMod(installPath: string, game?: Game): boolean {
  const native = game ? nativeUnityConfig(game) : null;
  if (native) {
    return fs.existsSync(path.join(nativeModFolder(installPath, native), ...native.loader.marker.split("/")));
  }

  // Legacy Unity mods use EmbeddedServer/EmbeddedServerPlugin.dll. Rebranded mods use
  // HypeMyStream/<game-specific>.dll. A leftover non-DLL must not count as installed.
  for (const dir of pluginDirs(installPath)) {
    if (fs.existsSync(path.join(dir, "EmbeddedServerPlugin.dll"))) return true;
    try {
      if (fs.readdirSync(dir).some((f) => f.toLowerCase().endsWith(".dll"))) return true;
    } catch {
      /* directory absent */
    }
  }
  return false;
}

/** Async `hasMod` for detect/inspect: same rules, every plugin dir probed concurrently. */
async function hasModAsync(installPath: string, game?: Game): Promise<boolean> {
  const native = game ? nativeUnityConfig(game) : null;
  if (native) {
    return pathExists(path.join(nativeModFolder(installPath, native), ...native.loader.marker.split("/")));
  }
  const found = await Promise.all(
    pluginDirs(installPath).map(async (dir) => {
      if (await pathExists(path.join(dir, "EmbeddedServerPlugin.dll"))) return true;
      try {
        return (await fs.promises.readdir(dir)).some((f) => f.toLowerCase().endsWith(".dll"));
      } catch {
        return false; // directory absent
      }
    }),
  );
  return found.some(Boolean);
}

/** Content fingerprint of the detected BepInEx core assembly, re-validated before decref. */
export function bepInExFingerprint(installPath: string): string | null {
  const dll = bepInExCoreDll(installPath);
  return dll ? hashFile(dll) : null;
}

/** `bepInExFingerprint` hashed in the worker — for the app's install/uninstall paths (sync kept for mod-doctor). */
export async function bepInExFingerprintAsync(installPath: string): Promise<string | null> {
  const dll = bepInExCoreDll(installPath);
  return dll ? hashFileAsync(dll) : null;
}

function toForwardSlashes(p: string): string {
  return p.split(path.sep).join("/");
}

/**
 * Download + extract the mod zip into `installPath`, reporting the rels written and which of them
 * were on disk BEFORE their entry was written (the Unity zip bundles BepInEx and may overwrite a
 * user's copy — a pre-existing file is never "ours" to delete later, unless the prior footprint
 * proves it already was; the caller resolves that via computeInheritableRels + buildFootprintFiles).
 * Existence is sampled only on the FIRST encounter of a rel — a duplicate entry inside one zip
 * would otherwise see our own first copy and wrongly self-demote to preexisted.
 */
async function installModArchiveHashed(
  installPath: string,
  zipUrl: string,
): Promise<{ rels: string[]; preexistedRels: Set<string> }> {
  const tmpFile = path.join(getEngineHost().tempDir(), `hms-unity-${Date.now()}.zip`);
  const rels: string[] = [];
  const seen = new Set<string>();
  const preexistedRels = new Set<string>();
  try {
    await downloadFile(zipUrl, tmpFile);
    await extract(tmpFile, {
      dir: installPath,
      onEntry: (entry) => {
        const fileName = (entry as { fileName?: unknown }).fileName;
        if (typeof fileName !== "string") return;
        if (fileName.endsWith("/")) return; // directory entry — only track deletable files
        if (fileName.startsWith("__MACOSX/")) return;
        const rel = toForwardSlashes(fileName);
        // Case-insensitive like the reap compare: on Windows a case-variant duplicate lands on the
        // SAME file, so the second encounter would sample our own first write and self-demote.
        const key = rel.toLowerCase();
        if (seen.has(key)) return; // duplicate entry — first encounter already sampled
        seen.add(key);
        rels.push(rel);
        // Sample existence BEFORE this entry is written so we never claim (and later delete) a file
        // the streamer already had at that path.
        if (fs.existsSync(path.join(installPath, ...rel.split("/")))) preexistedRels.add(rel);
      },
    });
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore cleanup failure */
    }
  }
  return { rels, preexistedRels };
}

const descriptor: EngineDescriptor = {
  engine: "unity",
  // The EmbeddedServer plugin exposes a localhost HTTP bridge on /api (port from engine_config/default).
  transport: { kind: "localhost-http", pathPrefix: "/api" },
  sharedRuntime: BEPINEX_RUNTIME,
};

export const unityHandler: EngineHandler = {
  descriptor,

  sharedRuntimeFor: sharedRuntimeForGame,

  async detect(game: Game): Promise<EngineInstallation[]> {
    // Unity games auto-detect via Steam App ID (set in admin), by display name against the Epic
    // Games Launcher's install manifests, and by folder name under the Xbox app's gaming roots
    // (Game Pass installs). Per-game bespoke detectors (valheim, getting-over-it) still exist for
    // their richer install hints; this generic path covers every store-installed Unity game without
    // per-game desktop code. Steam is listed first when several exist, while the setup UI lets the
    // user explicitly select a specific copy.
    const installs: EngineInstallation[] = [];
    const native = nativeUnityConfig(game);
    const entry = async (dir: string, label: string, source: InstallStore): Promise<EngineInstallation> => {
      const root = await normalizeUnityInstallRoot(dir, game);
      const [modPresent, bepInExPresent] = await Promise.all([
        hasModAsync(root, game),
        native ? Promise.resolve(false) : hasBepInExAsync(root),
      ]);
      return {
        gameId: game.id,
        path: root,
        label,
        source,
        details: native
          ? ["Native mod loader", modPresent ? "mod installed" : "no mod"]
          : [bepInExPresent ? "BepInEx installed" : "BepInEx missing", modPresent ? "mod installed" : "no mod"],
      };
    };
    // The three store probes are independent filesystem scans — run them concurrently so a cold
    // navigation pays the slowest probe, not the sum (every Unity game runs all three). Assembly
    // below keeps the deterministic Steam → Epic → Xbox order. A declared stores.xbox block may
    // override the gaming-root folder name when the Game Pass SKU's folder differs from the
    // display name.
    const [steamDir, epicDir, xboxDir] = await Promise.all([
      game.steamAppId ? findSteamGameInstallPath(game.steamAppId) : Promise.resolve(null),
      findEpicGameInstallPath(game.name),
      findXboxGameInstallPath(xboxStoreOverlay(game)?.folderName ?? game.name),
    ]);
    if (steamDir && (await pathExists(steamDir))) installs.push(await entry(steamDir, "Steam", "steam"));
    if (
      epicDir &&
      !installs.some((i) => path.resolve(i.path) === path.resolve(epicDir)) &&
      (await pathExists(epicDir))
    ) {
      installs.push(await entry(epicDir, "Epic Games", "epic"));
    }
    if (xboxDir && (await pathExists(xboxDir))) installs.push(await entry(xboxDir, "Xbox", "xbox"));
    return installs;
  },

  async inspect(installPath: string, game: Game): Promise<InstallState> {
    if (nativeUnityConfig(game)) {
      return {
        installed: await hasModAsync(installPath, game),
        runtimePresent: true,
        runtimeManagedByUs: false,
      };
    }

    const owner = getRuntimeOwner(installPath, BEPINEX_RUNTIME);
    const [installed, runtimePresent] = await Promise.all([
      hasModAsync(installPath, game),
      hasBepInExAsync(installPath),
    ]);
    return {
      installed,
      runtimePresent,
      runtimeManagedByUs: owner?.managedByUs ?? false,
      il2cppInteropStale: await il2cppInteropStale(installPath, installed),
    };
  },

  async installMod(installPath: string, game: Game): Promise<InstallResult> {
    if (!game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);
    if (nativeUnityConfig(game)?.loader.kind === "none") {
      throw new Error(`${game.name} can't be modded from the app yet — there is no supported mod loader for it.`);
    }
    // Never write the mod (or its bundled BepInEx) into an anti-cheat game's Game Pass copy —
    // the user launching it normally from the Xbox app would put injected DLLs in front of a
    // live anti-cheat (see anti-cheat-guard.ts).
    await assertNoStoreAntiCheatConflict(installPath, game);

    const runtime = sharedRuntimeForGame(game);

    // Ownership of BepInEx is decided once, at first install: claim it only if it was NOT already on
    // disk before we extracted (the Unity mod zip bundles BepInEx). Never claim a user's BepInEx.
    // TFP-native games have no shared runtime and never read or write the BepInEx ownership ledger.
    const bepInExWasPresent = runtime ? hasBepInEx(installPath) : false;
    const existingOwner = runtime ? getRuntimeOwner(installPath, runtime) : null;

    // Over-the-top update/reinstall: files the prior footprint owned that are still byte-identical
    // on disk stay OURS (otherwise the pre-write existence sampling demotes them every update and
    // ownership decays to nothing). Resolved before extract — hashing is async there.
    const prior = getFootprint(installPath, game.id);
    const inherited = await computeInheritableRels(installPath, prior);

    // Exchange the identity URL for a fetchable (signed) one BEFORE journalling install intent —
    // an unauthorized user fails here with the prior footprint untouched.
    const zipUrl = await resolveModDownloadUrl(game);

    // Journal with the prior files so a crash mid-install keeps the previous install deletable.
    const previousStamp = runtime ? readIl2cppStamp(installPath) : null;
    beginInstall(installPath, game.id, runtime ?? undefined, prior?.files);
    try {
      const { rels, preexistedRels } = await installModArchiveHashed(installPath, zipUrl);
      const files = await buildFootprintFilesAsync(installPath, rels, { preexistedRels, inheritedRels: inherited });
      // Reap prior-owned files the new zip no longer ships (renamed plugin DLLs would otherwise be
      // double-loaded). Before completeInstall: a crash mid-reap restores the prior journal, and the
      // reaped files then surface as missing → Repair. Failed deletions (locked DLL) carry into the
      // new footprint so the next uninstall/update retries them.
      const { result: reap, carryover } = await reapSupersededFilesAsync(installPath, prior, files);
      completeInstall(installPath, game.id, files.concat(carryover), runtime ?? undefined);

      setInstall(game.id, { path: installPath, sourceHash: hashSourceUrl(game.modFileUrl) });

      if (runtime) {
        // Record BepInEx ownership: preserve a prior claim; otherwise managedByUs iff WE just put it there.
        const managedByUs = existingOwner ? existingOwner.managedByUs : !bepInExWasPresent;
        setRuntimeOwner(installPath, runtime, {
          managedByUs,
          fingerprint: (await bepInExFingerprintAsync(installPath)) ?? "",
        });
        const nextStamp = readIl2cppStamp(installPath) ?? (await backfillIl2cppStamp(installPath));
        if (stampsDiffer(previousStamp, nextStamp)) wipeIl2cppGenerated(installPath);
      }

      return { success: true, filesWritten: files.length, reaped: reap.removed.length, reapFailed: reap.failed.length };
    } catch (err) {
      // Failed (not crashed) install: don't leave the journal "installing" until next boot. Restore
      // the prior footprint (partially-overwritten files then read as modified → Repair) or clear a
      // fresh install's empty journal so the UI reflects reality immediately.
      if (prior) completeInstall(installPath, game.id, prior.files, prior.runtime);
      else clearFootprint(installPath, game.id);
      throw err;
    }
  },

  async uninstall(installPath: string, game: Game): Promise<RemoveResult> {
    const removed: string[] = [];
    const failed: string[] = [];
    const native = nativeUnityConfig(game);

    // Remove exactly our hash-gated footprint. User-edited or replaced files are retained.
    const footprint = getFootprint(installPath, game.id);
    if (footprint) {
      const res = await removeOwnedFilesAsync(installPath, footprint);
      removed.push(...res.removed);
      failed.push(...res.failed);
    }

    // Remove only this mod's now-empty folder. Never remove the shared Mods or plugins parent.
    const modDirs = native ? [nativeModFolder(installPath, native)] : pluginDirs(installPath);
    for (const modDir of modDirs) {
      try {
        if (fs.existsSync(modDir) && fs.readdirSync(modDir).length === 0) fs.rmdirSync(modDir);
      } catch {
        /* non-fatal */
      }
    }

    // Legacy BepInEx installs keep the existing refcounted runtime cleanup. Native games have no
    // runtime ledger entry and must not inspect or mutate a BepInEx installation on the same path.
    if (!native) {
      const owner = getRuntimeOwner(installPath, BEPINEX_RUNTIME);
      const stillReferenced = gameIdsOnPath(installPath).some((id) => id !== game.id);
      const fingerprintMatches = owner ? (await bepInExFingerprintAsync(installPath)) === owner.fingerprint : false;
      if (owner?.managedByUs && fingerprintMatches && !stillReferenced) {
        clearRuntimeOwner(installPath, BEPINEX_RUNTIME);
      }
    }

    clearFootprint(installPath, game.id);
    clearInstall(game.id);
    return { removed, failed };
  },

  async launch(installPath: string, game: Game): Promise<SimpleResult> {
    // Xbox's registered AppsFolder launch can bypass local winhttp.dll/Unity Doorstop injection.
    // Starting the mutable install's registered executable directly preserves Xbox Live while
    // loading the colocated BepInEx runtime (validated with Wheel World, July 2026). For an
    // anti-cheat game, that direct start is an UNVALIDATED bypass — refuse unless the game
    // declares a validated stores.xbox block (see anti-cheat-guard.ts / store-overlay.ts).
    if (await isXboxInstallPath(installPath)) {
      const xbox = xboxStoreOverlay(game);
      if (configuredAntiCheat(game) && !xbox) throw new XboxAntiCheatUnsupportedError(game.name);
      if (xbox?.launch === "launcher-only") throw new XboxLaunchUnsupportedError(game.name);
      const executable = resolveXboxRegisteredExecutable(installPath);
      if (!executable) throw new XboxLaunchUnsupportedError(game.name);
      execFile(executable, [], { cwd: path.dirname(executable) });
      return { success: true };
    }

    const native = nativeUnityConfig(game);
    if (native?.antiCheat?.type === "direct-exe") {
      if (!native.exeName) throw new Error(`${game.name} declares a direct-exe anti-cheat launch but no exeName`);
      const exe = path.join(installPath, native.exeName);
      if (!fs.existsSync(exe)) throw new Error(`${native.exeName} not found at ${exe}`);
      execFile(exe, [], {
        cwd: installPath,
        env: { ...process.env, SteamAppId: native.antiCheat.steamAppId },
      });
      return { success: true };
    }

    // An install under an Epic launcher dir must start through Epic (ownership auth — many Epic
    // games refuse a bare exe launch); everything else launches via the Steam URI so the game
    // starts under Steam (overlay, playtime). Either way BepInEx loads our mod.
    const epicApp = await findEpicAppByInstallPath(installPath);
    if (epicApp) {
      await getEngineHost().openExternal(epicLaunchUrl(epicApp));
      return { success: true };
    }

    // Legacy Unity games continue to launch through Steam.
    if (!game.steamAppId) throw new Error(`No Steam App ID configured for ${game.name} — can't launch from the app`);
    await getEngineHost().openExternal(`steam://run/${game.steamAppId}`);
    return { success: true };
  },
  async openFolder(installPath: string): Promise<void> {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },
};

export { hasBepInEx as unityHasBepInEx, hasMod as unityHasMod };
