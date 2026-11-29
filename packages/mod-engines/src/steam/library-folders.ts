import { execFile } from "node:child_process";
import * as fs from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { log } from "../log";

const execFileAsync = promisify(execFile);

/**
 * Everything in this module is ASYNC on purpose: it runs on the Electron main process, and the
 * previous synchronous shape (`execFileSync("reg", …)` + sync vdf/acf reads + sync library walks)
 * blocked the window message pump on the first game-page navigation of every session — the
 * registry subprocess alone is a blocking spawn with a 5s worst-case timeout. Detection is never
 * latency-critical to the UI (the setup queries render "locating…" and fill in), so nothing here
 * needs to hold the event loop.
 */

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Session-lifetime memo for Steam's install dir only. A FOUND dir is genuinely immutable for the
 * process lifetime, so a non-null resolution is cached forever. A null resolution is retried after
 * a cooldown: it can't distinguish "Steam isn't installed" from a transient failure (AV/EDR
 * interference with the `reg` spawn, a slow first-boot filesystem), and caching the transient case
 * would silently disable Steam auto-detection for the whole session. The memo holds the PROMISE,
 * so concurrent first callers (the game page mounts several setup queries at once) share a single
 * resolution instead of racing duplicate `reg` spawns.
 */
const STEAM_DIR_NULL_RETRY_MS = 60_000;
let steamDirMemo: { promise: Promise<string | null>; nullAt?: number } | undefined;

/**
 * Find Steam's installation directory.
 * On Windows: reads the registry (HKLM then HKCU), falls back to hardcoded paths.
 * On macOS: checks ~/Library/Application Support/Steam
 * On Linux: checks ~/.steam/steam and ~/.local/share/Steam
 *
 * Memoized per the note above: found-forever, not-found retried after a cooldown.
 */
export function findSteamInstallDir(): Promise<string | null> {
  if (
    steamDirMemo &&
    (steamDirMemo.nullAt === undefined || Date.now() - steamDirMemo.nullAt < STEAM_DIR_NULL_RETRY_MS)
  ) {
    return steamDirMemo.promise;
  }
  const entry: { promise: Promise<string | null>; nullAt?: number } = {
    promise: resolveSteamInstallDir().then((dir) => {
      if (dir === null) entry.nullAt = Date.now();
      return dir;
    }),
  };
  steamDirMemo = entry;
  return entry.promise;
}

async function queryRegistryValue(key: string, valueName: string): Promise<string | null> {
  const { stdout } = await execFileAsync("reg", ["query", key, "/v", valueName], {
    encoding: "utf8",
    timeout: 5000,
  });
  const match = stdout.match(new RegExp(`${valueName}\\s+REG_SZ\\s+(.+)`));
  return match ? match[1].trim() : null;
}

async function resolveSteamInstallDir(): Promise<string | null> {
  const os = platform();

  if (os === "win32") {
    // Try Windows Registry first (most reliable)
    try {
      const path = await queryRegistryValue("HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam", "InstallPath");
      if (path) {
        log("info", "Steam install dir detected via HKLM registry", { path });
        return path;
      }
    } catch {
      log("warn", "Steam HKLM registry lookup failed, trying HKCU");
    }

    try {
      const path = await queryRegistryValue("HKCU\\Software\\Valve\\Steam", "SteamPath");
      if (path) {
        log("info", "Steam install dir detected via HKCU registry", { path });
        return path;
      }
    } catch {
      log("warn", "Steam HKCU registry lookup failed, trying hardcoded fallback paths");
    }

    // Hardcoded fallbacks
    const candidates = ["C:\\Program Files (x86)\\Steam", "C:\\Program Files\\Steam", join(homedir(), "Steam")];
    for (const c of candidates) {
      if (await pathExists(join(c, "steamapps"))) {
        log("info", "Steam install dir detected via hardcoded fallback path", { path: c });
        return c;
      }
    }
    log("warn", "Steam installation not found on any checked path (registry + hardcoded fallbacks)");
    return null;
  }

  if (os === "darwin") {
    const candidate = join(homedir(), "Library", "Application Support", "Steam");
    if (await pathExists(join(candidate, "steamapps"))) {
      log("info", "Steam install dir detected on macOS", { path: candidate });
      return candidate;
    }
    log("warn", "Steam installation not found on macOS expected path");
    return null;
  }

  // Linux
  const candidates = [join(homedir(), ".steam", "steam"), join(homedir(), ".local", "share", "Steam")];
  for (const c of candidates) {
    if (await pathExists(join(c, "steamapps"))) {
      log("info", "Steam install dir detected on Linux", { path: c });
      return c;
    }
  }
  log("warn", "Steam installation not found on Linux expected paths");
  return null;
}

/**
 * Parse a VDF file and extract all "path" values from library folder entries.
 * This is a simplified VDF parser targeting the structure of libraryfolders.vdf.
 */
export async function parseLibraryFoldersVdf(vdfPath: string): Promise<string[]> {
  let content: string;
  try {
    content = await fs.promises.readFile(vdfPath, "utf8");
  } catch {
    log("warn", "libraryfolders.vdf not found", { path: vdfPath });
    return [];
  }

  const paths: string[] = [];

  // Match entries like: "path"   "D:\\SteamLibrary"
  const regex = /"path"\s+"([^"]+)"/g;
  for (;;) {
    const match = regex.exec(content);
    if (!match) break;
    paths.push(match[1]);
  }

  return [...new Set(paths)]; // deduplicate
}

/**
 * Parse an appmanifest_<appid>.acf file to extract the installation directory name.
 */
export async function parseAppManifestAcf(acfPath: string): Promise<string | null> {
  let content: string;
  try {
    content = await fs.promises.readFile(acfPath, "utf8");
  } catch {
    return null;
  }
  const match = content.match(/"installdir"\s+"([^"]+)"/);
  return match?.[1] ?? null;
}

/**
 * Is this a folder Steam installed: `<library>/steamapps/common/<installdir>` (or inside one), with an
 * `appmanifest_<id>.acf` in that `steamapps` naming that `installdir`? Steam's own record, so it holds wherever the
 * library sits, including inside a folder the Xbox app also uses as its gaming root (support #159).
 */
export async function isSteamLibraryInstall(installPath: string): Promise<boolean> {
  const match = /^(.*[\\/]steamapps)[\\/]common[\\/]([^\\/]+)/i.exec(installPath);
  if (!match) return false;
  const [, steamappsDir, folder] = match;
  let entries: string[];
  try {
    entries = await fs.promises.readdir(steamappsDir);
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (!/^appmanifest_\d+\.acf$/i.test(entry)) continue;
    const installdir = await parseAppManifestAcf(join(steamappsDir, entry));
    if (installdir && installdir.toLowerCase() === folder.toLowerCase()) return true;
  }
  return false;
}

/** All Steam library folder paths, main install dir included (it is always a library). */
async function listLibraryPaths(steamDir: string): Promise<string[]> {
  const vdfPath = join(steamDir, "steamapps", "libraryfolders.vdf");
  const libraryPaths = await parseLibraryFoldersVdf(vdfPath);
  if (!libraryPaths.includes(steamDir)) libraryPaths.unshift(steamDir);
  return libraryPaths;
}

/**
 * Given a Steam App ID, find the full game install path by scanning all
 * Steam library folders.
 *
 * Steps:
 * 1. Find Steam install directory
 * 2. Read libraryfolders.vdf to discover all library folder paths
 * 3. For each library folder, look for appmanifest_<appid>.acf
 * 4. Parse the manifest to get the installdir (folder name in steamapps/common/)
 * 5. Return the full path if it exists
 */
export async function findSteamGameInstallPath(steamAppId: string): Promise<string | null> {
  const steamDir = await findSteamInstallDir();
  if (!steamDir) {
    log("warn", "Cannot find game install: Steam directory not found", { steamAppId });
    return null;
  }

  const vdfPath = join(steamDir, "steamapps", "libraryfolders.vdf");
  const libraryPaths = await parseLibraryFoldersVdf(vdfPath);
  if (libraryPaths.length === 0) {
    log("warn", "No Steam library folders found in libraryfolders.vdf", { steamAppId });
  }
  if (!libraryPaths.includes(steamDir)) libraryPaths.unshift(steamDir);

  for (const libPath of libraryPaths) {
    const manifestPath = join(libPath, "steamapps", `appmanifest_${steamAppId}.acf`);
    const installdir = await parseAppManifestAcf(manifestPath);
    if (installdir) {
      const fullPath = join(libPath, "steamapps", "common", installdir);
      if (await pathExists(fullPath)) {
        log("info", "Game install auto-detected via Steam library", { steamAppId, path: fullPath, library: libPath });
        return fullPath;
      }
    }
  }

  log("info", "Game not found in any Steam library folder", { steamAppId, libraryCount: libraryPaths.length });
  return null;
}

/**
 * The `steamapps/common` scan result is cached for a short TTL (plus in-flight dedupe) rather than
 * per-session: its contents change when the user installs a game mid-session, so a session memo
 * would hide newly-installed games until an app restart — but with NO cache every navigation to a
 * game whose install path never resolves re-walked every library folder. The TTL collapses the
 * mount-burst (several setup queries per game-page open) and back-to-back navigations into one
 * walk while staying fresh enough that a just-installed game appears within seconds.
 */
const COMMON_DIRS_TTL_MS = 15_000;
let commonDirsCache: { at: number; dirs: string[] } | null = null;
let commonDirsInFlight: Promise<string[]> | null = null;

/**
 * Enumerate every `steamapps/common/<game>` directory across all Steam libraries.
 * Used by engine detectors that locate a game by its on-disk binaries (exe under a
 * known sub-path) rather than by Steam App ID — e.g. games whose App ID isn't configured,
 * or whose Steam folder name differs from their UE project folder.
 */
export function listSteamCommonGameDirs(): Promise<string[]> {
  if (commonDirsCache && Date.now() - commonDirsCache.at < COMMON_DIRS_TTL_MS) {
    return Promise.resolve(commonDirsCache.dirs);
  }
  if (!commonDirsInFlight) {
    commonDirsInFlight = scanCommonGameDirs()
      .then((dirs) => {
        commonDirsCache = { at: Date.now(), dirs };
        return dirs;
      })
      .finally(() => {
        commonDirsInFlight = null;
      });
  }
  return commonDirsInFlight;
}

async function scanCommonGameDirs(): Promise<string[]> {
  const steamDir = await findSteamInstallDir();
  if (!steamDir) return [];

  const libraryPaths = await listLibraryPaths(steamDir);

  const dirs: string[] = [];
  for (const libPath of libraryPaths) {
    const common = join(libPath, "steamapps", "common");
    try {
      for (const name of await fs.promises.readdir(common)) {
        const full = join(common, name);
        try {
          // stat (not Dirent) so symlinked game dirs are followed, matching the original scan.
          if ((await fs.promises.stat(full)).isDirectory()) dirs.push(full);
        } catch {
          /* unreadable entry — skip */
        }
      }
    } catch {
      /* missing or unreadable library — skip */
    }
  }
  return [...new Set(dirs)];
}

/**
 * Get the first Steam library folder path, for use as a fallback defaultPath
 * in the folder picker dialog when auto-detection fails.
 */
export async function getFirstSteamLibraryPath(): Promise<string | null> {
  const steamDir = await findSteamInstallDir();
  if (!steamDir) {
    log("warn", "Cannot get first library path: Steam directory not found");
    return null;
  }

  const vdfPath = join(steamDir, "steamapps", "libraryfolders.vdf");
  const libraryPaths = await parseLibraryFoldersVdf(vdfPath);

  const first = libraryPaths[0] ?? steamDir;
  const commonPath = join(first, "steamapps", "common");
  if (await pathExists(commonPath)) {
    log("info", "First Steam library folder resolved", { path: commonPath });
    return commonPath;
  }
  log("warn", "First Steam library common path does not exist", { path: commonPath });
  return null;
}
