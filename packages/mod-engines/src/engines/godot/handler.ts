import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { type GodotEngineConfig, godotAutoloadLine, parseGodotEngineConfig } from "@hms/game-manifest";
import extract from "extract-zip";
import { getEngineHost } from "../../host";
import { downloadFile, resolveModDownloadUrl } from "../../mod-installer";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { pathExists } from "../../store-names";
import {
  beginInstall,
  buildFootprintFilesAsync,
  clearFootprint,
  clearInstall,
  completeInstall,
  computeInheritableRels,
  getFootprint,
  hashSourceUrl,
  reapSupersededFilesAsync,
  removeOwnedFilesAsync,
  setInstall,
} from "../install-state";
import type {
  EngineDescriptor,
  EngineHandler,
  EngineInstallation,
  InstallResult,
  InstallState,
  RemoveResult,
  SimpleResult,
} from "../types";
import { addAutoloadLine, hasAutoloadLine, removeAutoloadLine } from "./override-cfg";

/**
 * Godot 4 handler. Archetype: SELF-CONTAINED with no shared runtime — Godot loads our GDScript through the
 * game's own `override.cfg` (`[autoload] HmsMod="*mods/hms/hms.gd"`), so the install is our owned folder plus
 * that one line. The zip ships only `<modFolder>/…`; override.cfg is never in the zip or the footprint (it holds
 * the game's renderer settings and other mods' autoloads) — we merge and unmerge our line as text.
 *
 * `inspect` needs both the script and the line: a Steam verify or a game update can restore the shipped
 * override.cfg, leaving the files present but never loaded, and that must surface as Repair.
 */
const OVERRIDE_CFG = "override.cfg";

function godotConfig(game: Game): GodotEngineConfig {
  const config = parseGodotEngineConfig(game.engineConfig);
  if (!config) throw new Error(`${game.name} has no valid Godot engine_config`);
  return config;
}

function gameRelativePath(installPath: string, relativePath: string): string {
  return path.join(installPath, ...relativePath.split("/"));
}

function scriptPath(installPath: string, config: GodotEngineConfig): string {
  return path.join(gameRelativePath(installPath, config.modFolder), config.autoload.script);
}

async function readOverride(installPath: string): Promise<string | null> {
  try {
    return await fs.promises.readFile(path.join(installPath, OVERRIDE_CFG), "utf8");
  } catch {
    return null;
  }
}

async function autoloadRegistered(installPath: string, config: GodotEngineConfig): Promise<boolean> {
  const text = await readOverride(installPath);
  return text !== null && hasAutoloadLine(text, godotAutoloadLine(config));
}

async function registerAutoload(installPath: string, config: GodotEngineConfig): Promise<void> {
  const file = path.join(installPath, OVERRIDE_CFG);
  const before = (await readOverride(installPath)) ?? "";
  const after = addAutoloadLine(before, godotAutoloadLine(config));
  if (after !== before) await fs.promises.writeFile(file, after, "utf8");
}

async function unregisterAutoload(installPath: string, config: GodotEngineConfig): Promise<void> {
  const before = await readOverride(installPath);
  if (before === null) return;
  const after = removeAutoloadLine(before, config.autoload.name);
  if (after !== before) await fs.promises.writeFile(path.join(installPath, OVERRIDE_CFG), after, "utf8");
}

async function hasModAsync(installPath: string, config: GodotEngineConfig): Promise<boolean> {
  return pathExists(scriptPath(installPath, config));
}

function toForwardSlashes(p: string): string {
  return p.replace(/\\/g, "/");
}

/**
 * Download + extract the mod zip into `installPath`, reporting the rels written and which of them were on disk
 * before their entry was written (never ours to delete later unless the prior footprint proves it was).
 */
async function installModArchiveHashed(
  installPath: string,
  zipUrl: string,
): Promise<{ rels: string[]; preexistedRels: Set<string> }> {
  const tmpFile = path.join(getEngineHost().tempDir(), `hms-godot-${Date.now()}.zip`);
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
        if (fileName.endsWith("/")) return;
        if (fileName.startsWith("__MACOSX/")) return;
        const rel = toForwardSlashes(fileName);
        const key = rel.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        rels.push(rel);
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
  engine: "godot",
  // The GDScript autoload serves a localhost HTTP bridge on /api (port from engine_config).
  transport: { kind: "localhost-http", pathPrefix: "/api" },
};

export const godotHandler: EngineHandler = {
  descriptor,

  sharedRuntimeFor: () => null,

  async detect(game: Game): Promise<EngineInstallation[]> {
    const config = parseGodotEngineConfig(game.engineConfig);
    if (!config || !game.steamAppId) return [];
    const dir = await findSteamGameInstallPath(game.steamAppId);
    if (!dir || !(await pathExists(path.join(dir, config.exeName)))) return [];
    const [modPresent, registered] = await Promise.all([hasModAsync(dir, config), autoloadRegistered(dir, config)]);
    return [
      {
        gameId: game.id,
        path: dir,
        label: "Steam",
        source: "steam",
        details: ["Godot override.cfg loader", modPresent && registered ? "mod installed" : "no mod"],
      },
    ];
  },

  async inspect(installPath: string, game: Game): Promise<InstallState> {
    const config = godotConfig(game);
    const [modPresent, registered] = await Promise.all([
      hasModAsync(installPath, config),
      autoloadRegistered(installPath, config),
    ]);
    return { installed: modPresent && registered, runtimePresent: true, runtimeManagedByUs: false };
  },

  async installMod(installPath: string, game: Game): Promise<InstallResult> {
    const config = godotConfig(game);
    if (!game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);
    if (!fs.existsSync(path.join(installPath, config.exeName))) {
      throw new Error(`${config.exeName} not found in ${installPath}`);
    }

    // Over-the-top update: files the prior footprint owned that are still byte-identical stay ours.
    const prior = getFootprint(installPath, game.id);
    const inherited = await computeInheritableRels(installPath, prior);
    const zipUrl = await resolveModDownloadUrl(game);

    beginInstall(installPath, game.id, undefined, prior?.files);
    try {
      const { rels, preexistedRels } = await installModArchiveHashed(installPath, zipUrl);
      const stray = rels.filter((rel) => !rel.toLowerCase().startsWith(`${config.modFolder.toLowerCase()}/`));
      if (stray.length > 0) throw new Error(`Mod zip wrote outside ${config.modFolder}: ${stray.join(", ")}`);
      const files = await buildFootprintFilesAsync(installPath, rels, { preexistedRels, inheritedRels: inherited });
      const { result: reap, carryover } = await reapSupersededFilesAsync(installPath, prior, files);
      await registerAutoload(installPath, config);
      completeInstall(installPath, game.id, files.concat(carryover));
      setInstall(game.id, { path: installPath, sourceHash: hashSourceUrl(game.modFileUrl) });
      return { success: true, filesWritten: files.length, reaped: reap.removed.length, reapFailed: reap.failed.length };
    } catch (err) {
      if (prior) completeInstall(installPath, game.id, prior.files, prior.runtime);
      else clearFootprint(installPath, game.id);
      throw err;
    }
  },

  async uninstall(installPath: string, game: Game): Promise<RemoveResult> {
    const config = godotConfig(game);
    const removed: string[] = [];
    const failed: string[] = [];

    // Unhook first: once the line is gone the game never loads a half-removed mod.
    await unregisterAutoload(installPath, config);

    const footprint = getFootprint(installPath, game.id);
    if (footprint) {
      const res = await removeOwnedFilesAsync(installPath, footprint);
      removed.push(...res.removed);
      failed.push(...res.failed);
    }

    // Remove only our now-empty folder, never the shared mods/ parent other mods use.
    const modDir = gameRelativePath(installPath, config.modFolder);
    try {
      if (fs.existsSync(modDir) && fs.readdirSync(modDir).length === 0) fs.rmdirSync(modDir);
    } catch {
      /* non-fatal */
    }

    clearFootprint(installPath, game.id);
    clearInstall(game.id);
    return { removed, failed };
  },

  async launch(installPath: string, game: Game): Promise<SimpleResult> {
    // Steam first (overlay, playtime); the game reads override.cfg from its own folder either way.
    if (game.steamAppId) {
      await getEngineHost().openExternal(`steam://run/${game.steamAppId}`);
      return { success: true };
    }
    const config = godotConfig(game);
    const exe = path.join(installPath, config.exeName);
    if (!fs.existsSync(exe)) throw new Error(`${config.exeName} not found at ${exe}`);
    execFile(exe, [], { cwd: installPath });
    return { success: true };
  },

  async openFolder(installPath: string): Promise<void> {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },
};
