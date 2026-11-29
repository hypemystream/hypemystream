import * as fs from "node:fs";
import { platform } from "node:os";
import * as path from "node:path";
import { log } from "../log";
import { normalizeStoreGameName, pathExists } from "../store-names";

/**
 * Epic Games Launcher install discovery. The launcher records every installed app as a JSON
 * `<guid>.item` manifest under `%ProgramData%\Epic\EpicGamesLauncher\Data\Manifests\`, carrying the
 * install dir (`InstallLocation`), the display name, and the catalog triple
 * (`CatalogNamespace`/`CatalogItemId`/`AppName`) needed to launch the game through the launcher.
 * Epic *usually* grants Users modify on its own library roots so the launcher can patch games.
 * That is not true for every title: Rockstar/Epic GTA copies often live under Program Files
 * (Users: RX). The GTA handler asks Windows for a one-shot ACL grant in that case.
 *
 * Everything here is async for the same reason as `steam/library-folders.ts`: detection runs on the
 * Electron main process and must not block the message pump.
 */

export interface EpicInstalledApp {
  displayName: string;
  installLocation: string;
  /** Epic catalog app name (an opaque hex id for most games) — the launch-URL key. */
  appName: string;
  catalogNamespace: string;
  catalogItemId: string;
  launchExecutable: string;
}

/**
 * Parse one `.item` manifest. Returns null on malformed JSON, missing required fields, or an
 * incomplete install — never throws, the caller skips the file.
 */
export function parseEpicItemManifest(raw: string): EpicInstalledApp | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  if (data.bIsIncompleteInstall === true) return null;
  const displayName = data.DisplayName;
  const installLocation = data.InstallLocation;
  const appName = data.AppName;
  if (typeof displayName !== "string" || displayName.length === 0) return null;
  if (typeof installLocation !== "string" || installLocation.length === 0) return null;
  if (typeof appName !== "string" || appName.length === 0) return null;
  return {
    displayName,
    installLocation,
    appName,
    catalogNamespace: typeof data.CatalogNamespace === "string" ? data.CatalogNamespace : "",
    catalogItemId: typeof data.CatalogItemId === "string" ? data.CatalogItemId : "",
    launchExecutable: typeof data.LaunchExecutable === "string" ? data.LaunchExecutable : "",
  };
}

function defaultManifestsDir(): string {
  const programData = process.env.ProgramData ?? "C:\\ProgramData";
  return path.join(programData, "Epic", "EpicGamesLauncher", "Data", "Manifests");
}

/**
 * Read every `.item` manifest in one directory. Apps whose install dir no longer exists (moved or
 * uninstalled by hand) are skipped. Missing/unreadable dir just yields [] — never rejects.
 */
export async function listEpicAppsInDir(manifestsDir: string): Promise<EpicInstalledApp[]> {
  let entries: string[];
  try {
    entries = await fs.promises.readdir(manifestsDir);
  } catch {
    return [];
  }
  const apps: EpicInstalledApp[] = [];
  const seen = new Set<string>();
  for (const name of entries) {
    if (!name.toLowerCase().endsWith(".item")) continue;
    let raw: string;
    try {
      raw = await fs.promises.readFile(path.join(manifestsDir, name), "utf8");
    } catch {
      continue;
    }
    const app = parseEpicItemManifest(raw);
    if (!app) continue;
    if (seen.has(app.appName)) continue;
    if (!(await pathExists(app.installLocation))) continue;
    seen.add(app.appName);
    apps.push(app);
  }
  return apps;
}

/**
 * The launcher rewrites manifests when installs change, so this uses the same short-TTL +
 * in-flight-dedupe shape as `listSteamCommonGameDirs`: the game-page mount burst shares one scan,
 * but a just-installed game appears within seconds.
 */
const APPS_TTL_MS = 15_000;
let appsCache: { at: number; apps: EpicInstalledApp[] } | null = null;
let appsInFlight: Promise<EpicInstalledApp[]> | null = null;

export function listEpicInstalledApps(): Promise<EpicInstalledApp[]> {
  if (platform() !== "win32") return Promise.resolve([]);
  if (appsCache && Date.now() - appsCache.at < APPS_TTL_MS) {
    return Promise.resolve(appsCache.apps);
  }
  if (!appsInFlight) {
    appsInFlight = listEpicAppsInDir(defaultManifestsDir())
      .then((apps) => {
        appsCache = { at: Date.now(), apps };
        if (apps.length > 0) log("info", "Epic launcher installs detected", { count: apps.length });
        return apps;
      })
      .finally(() => {
        appsInFlight = null;
      });
  }
  return appsInFlight;
}

/** Find an app in a list by normalized display-name match against the game's catalog name. */
export function findEpicAppByName(apps: EpicInstalledApp[], gameName: string): EpicInstalledApp | null {
  const wanted = normalizeStoreGameName(gameName);
  if (!wanted) return null;
  return apps.find((app) => normalizeStoreGameName(app.displayName) === wanted) ?? null;
}

/** Find an app by Epic's stable catalog AppName instead of its mutable display name. */
export function findEpicAppByAppName(apps: EpicInstalledApp[], appName: string): EpicInstalledApp | null {
  const wanted = appName.trim().toLowerCase();
  if (!wanted) return null;
  return apps.find((app) => app.appName.toLowerCase() === wanted) ?? null;
}

/**
 * Find a game's Epic install dir by display name, or null. This remains the generic path for games
 * whose engine config does not declare a stable catalog identity; profiles that do should use
 * `findEpicGameInstallPathByAppName` so storefront presentation renames cannot break discovery.
 */
export async function findEpicGameInstallPath(gameName: string): Promise<string | null> {
  const apps = await listEpicInstalledApps();
  const found = findEpicAppByName(apps, gameName);
  if (!found) return null;
  log("info", "Game install auto-detected via Epic launcher manifest", { gameName, path: found.installLocation });
  return found.installLocation;
}

/**
 * Find a game's Epic install dir by its stable catalog AppName. Games whose product name differs
 * from Epic's storefront title use this so a presentation rename cannot silently break discovery.
 */
export async function findEpicGameInstallPathByAppName(appName: string): Promise<string | null> {
  const apps = await listEpicInstalledApps();
  const found = findEpicAppByAppName(apps, appName);
  if (!found) return null;
  log("info", "Game install auto-detected via Epic catalog identity", {
    appName,
    path: found.installLocation,
  });
  return found.installLocation;
}

/**
 * Match a recorded install path back to its Epic app (exact dir or a subdir of it). Used by launch
 * to decide the game must start through the Epic launcher rather than a `steam://` URI.
 */
export async function findEpicAppByInstallPath(p: string): Promise<EpicInstalledApp | null> {
  const apps = await listEpicInstalledApps();
  const resolved = path.resolve(p).toLowerCase();
  return (
    apps.find((app) => {
      const prefix = path.resolve(app.installLocation).toLowerCase();
      return resolved === prefix || resolved.startsWith(prefix + path.sep);
    }) ?? null
  );
}

/**
 * Launcher URI that starts the game under Epic (ownership auth, overlay, playtime). The
 * namespace:itemId:appName triple is the canonical target; AppName alone also works but only for
 * apps the launcher has cached.
 */
export function epicLaunchUrl(app: EpicInstalledApp): string {
  const target =
    app.catalogNamespace && app.catalogItemId
      ? `${app.catalogNamespace}:${app.catalogItemId}:${app.appName}`
      : app.appName;
  return `com.epicgames.launcher://apps/${encodeURIComponent(target)}?action=launch&silent=true`;
}

/** Test hook: drop the memoized scan so a test can point at a fresh fixture dir. */
export function __resetEpicLibraryCacheForTests(): void {
  appsCache = null;
  appsInFlight = null;
}
