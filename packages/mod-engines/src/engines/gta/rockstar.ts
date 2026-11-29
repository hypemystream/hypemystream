import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import type { GtaVEdition } from "@hms/game-manifest";
import { log } from "../../log";

const execFileAsync = promisify(execFile);

export type RockstarDetectionOptions = {
  /** Injectable for platform-independent unit tests. */
  platform?: NodeJS.Platform;
  /** Root containing `Rockstar Games/Launcher/settings.json` (legacy launcher releases only). */
  programData?: string;
  /**
   * Install paths Rockstar recorded in the Windows registry, most specific first. Injectable so
   * tests never read the host machine's registry; defaults to `readRockstarRegistryInstallPaths`.
   */
  registryInstallPaths?: () => Promise<readonly string[]>;
  /**
   * Last-resort library roots whose immediate title folders are probed (default:
   * `rockstarLibraryRoots` over the machine's fixed drives). Injectable so tests never see the host
   * machine's real games.
   */
  libraryRoots?: readonly string[];
  /**
   * Install-root-relative files that identify the requested GTA title. A settings value may point
   * at the install root or directly at one of these files.
   */
  markerPaths?: readonly string[];
  /** Optional title-specific guard used when marker filenames overlap between editions. */
  acceptInstallDir?: (dir: string) => boolean | Promise<boolean>;
};

type AcceptInstallDir = (dir: string) => Promise<boolean>;

/** Legacy's exe — the default for callers that predate edition-aware detection. */
const DEFAULT_MARKER_PATHS = ["GTA5.exe"] as const;

function normalizedMarkerPaths(markerPaths: readonly string[]): string[] {
  return markerPaths
    .map((marker) => marker.replaceAll("\\", "/").replace(/^\/+/, ""))
    .filter((marker) => {
      const parts = marker.split("/");
      return marker.length > 0 && !path.isAbsolute(marker) && parts.every((part) => part !== "" && part !== "..");
    });
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

async function hasAnyMarker(dir: string, markers: readonly string[]): Promise<boolean> {
  const found = await Promise.all(markers.map((marker) => exists(path.join(dir, ...marker.split("/")))));
  return found.some(Boolean);
}

/** Resolve either an install-root value or a value pointing directly at one of the title markers. */
async function installDirForMarkers(
  value: string,
  markers: readonly string[],
  acceptInstallDir: AcceptInstallDir,
): Promise<string | null> {
  // Launcher settings hold many non-path strings (versions, ids, URLs); only an absolute path can
  // name an install, and probing anything else would resolve against the process cwd.
  if (!path.isAbsolute(value)) return null;
  const normalizedValue = path.resolve(value).replaceAll("\\", "/").toLowerCase();

  for (const marker of markers) {
    const markerLower = marker.toLowerCase();
    if ((normalizedValue === markerLower || normalizedValue.endsWith(`/${markerLower}`)) && (await exists(value))) {
      let root = path.resolve(value);
      for (const _part of marker.split("/")) root = path.dirname(root);
      return (await acceptInstallDir(root)) ? root : null;
    }
  }

  // Some Rockstar Launcher versions store only the shared library root (for example
  // `C:\Program Files\Rockstar Games`). Search its immediate title folders before accepting the
  // value itself so setup targets the actual game directory.
  try {
    for (const child of await fs.promises.readdir(value, { withFileTypes: true })) {
      if (!child.isDirectory()) continue;
      const childDir = path.join(value, child.name);
      if ((await hasAnyMarker(childDir, markers)) && (await acceptInstallDir(childDir))) return childDir;
    }
  } catch {
    // Launcher settings contain many non-directory strings; unreadable values are ordinary misses.
  }

  return (await hasAnyMarker(value, markers)) && (await acceptInstallDir(value)) ? value : null;
}

/** Every string value in the launcher's version-dependent JSON shape, in document order. */
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (value && typeof value === "object") for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

/**
 * Detection result memo, keyed by settings path + marker set + guard. Detect runs on every game-page
 * open in the Electron main process, and the walk probes the disk for every path-like string in
 * settings.json — so the answer is reused while settings.json's mtime/size are unchanged (the launcher
 * rewrites it when a title is installed/moved). A cached hit is re-validated with one marker probe so a
 * game deleted behind the launcher's back is not served stale. Concurrent callers share one walk.
 */
const detectionCache = new Map<string, { mtimeMs: number; size: number; result: Promise<string | null> }>();
const guardIds = new WeakMap<object, number>();
let nextGuardId = 1;

function guardKey(guard: RockstarDetectionOptions["acceptInstallDir"]): number {
  if (!guard) return 0;
  let id = guardIds.get(guard);
  if (id === undefined) {
    id = nextGuardId++;
    guardIds.set(guard, id);
  }
  return id;
}

async function walkSettings(
  settingsPath: string,
  markers: readonly string[],
  acceptInstallDir: AcceptInstallDir,
): Promise<string | null> {
  try {
    const parsed = JSON.parse(await fs.promises.readFile(settingsPath, "utf8")) as unknown;
    for (const value of collectStrings(parsed)) {
      const found = await installDirForMarkers(value, markers, acceptInstallDir);
      if (found) return found;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Reads every install path the Rockstar Games Launcher records in the registry, in one hidden
 * PowerShell spawn (UTF-8 JSON out, so non-ASCII folders such as `D:\Jeux vidéo` survive — `reg.exe`
 * prints in the OEM code page). Two sources, most specific first:
 *
 * 1. `HKLM\SOFTWARE\[WOW6432Node\]Rockstar Games\<title>` → `InstallFolder`. The launcher writes it
 *    for the copy it installed (Legacy: `Grand Theft Auto V` → `…\Grand Theft Auto V Legacy`;
 *    Enhanced: `GTAV Enhanced` → `…\Grand Theft Auto V Enhanced` — every subkey is read). The
 *    sibling `InstallFolderSteam` / `InstallFolderEpic` values belong to other stores' copies, which
 *    their own detectors already find, so only the exact `InstallFolder` name is read.
 * 2. Windows Uninstall entries published by `Rockstar Games` → `InstallLocation` (Steam's
 *    `Steam App <id>` entries are excluded — that copy is Steam's, not Rockstar's).
 *
 * Every value is still marker- and guard-validated by the caller; this only nominates candidates.
 * Any failure (no PowerShell, policy, timeout) is an ordinary empty result.
 */
const REGISTRY_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$out = New-Object System.Collections.Generic.List[string]
foreach ($root in @('HKLM:\\SOFTWARE\\WOW6432Node\\Rockstar Games', 'HKLM:\\SOFTWARE\\Rockstar Games', 'HKCU:\\SOFTWARE\\Rockstar Games')) {
  foreach ($key in @(Get-ChildItem -LiteralPath $root)) {
    $value = $key.GetValue('InstallFolder')
    if ($value) { $out.Add([string]$value) }
  }
}
foreach ($root in @('HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall')) {
  foreach ($key in @(Get-ChildItem -LiteralPath $root)) {
    if ($key.PSChildName -like 'Steam App *') { continue }
    if ([string]$key.GetValue('Publisher') -notlike 'Rockstar Games*') { continue }
    $value = $key.GetValue('InstallLocation')
    if ($value) { $out.Add([string]$value) }
  }
}
$drives = New-Object System.Collections.Generic.List[string]
foreach ($drive in [System.IO.DriveInfo]::GetDrives()) {
  if ($drive.DriveType -eq [System.IO.DriveType]::Fixed) { $drives.Add([string]$drive.Name) }
}
ConvertTo-Json -InputObject @{ paths = @($out); drives = @($drives) } -Compress
`.trim();

/** What one host probe yields: registered install paths and the machine's fixed (local) drive roots. */
export type RockstarHostHints = { installPaths: string[]; fixedDrives: string[] };

function absoluteWindowsPaths(values: unknown): string[] {
  const list = Array.isArray(values) ? values : values === undefined || values === null ? [] : [values];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of list) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim().replace(/^"(.*)"$/, "$1");
    if (!trimmed || !path.win32.isAbsolute(trimmed)) continue;
    const key = trimmed.replace(/[\\/]+$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export function parseRockstarHostHints(stdout: string): RockstarHostHints {
  try {
    const parsed = JSON.parse(stdout.trim() || "{}") as { paths?: unknown; drives?: unknown } | null;
    return {
      installPaths: absoluteWindowsPaths(parsed?.paths),
      fixedDrives: absoluteWindowsPaths(parsed?.drives).filter((drive) => /^[a-z]:\\?$/i.test(drive)),
    };
  } catch {
    return { installPaths: [], fixedDrives: [] };
  }
}

const EMPTY_HINTS: RockstarHostHints = { installPaths: [], fixedDrives: [] };

export async function readRockstarHostHints(): Promise<RockstarHostHints> {
  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        Buffer.from(REGISTRY_SCRIPT, "utf16le").toString("base64"),
      ],
      { encoding: "utf8", timeout: 15_000, windowsHide: true },
    );
    return parseRockstarHostHints(stdout);
  } catch (err) {
    log("warn", "Rockstar registry lookup failed", { error: err instanceof Error ? err.message : String(err) });
    return EMPTY_HINTS;
  }
}

/** Registered install paths only (see `readRockstarHostHints`). */
export async function readRockstarRegistryInstallPaths(): Promise<string[]> {
  return (await readRockstarHostHints()).installPaths;
}

/**
 * Short-lived memo of the default host probe: detection runs on every game-page open and the
 * several setup queries a page mounts share one spawn. Expiring after a minute picks up a title
 * installed or moved while the app is open, without a spawn per navigation.
 */
const HINTS_MEMO_MS = 60_000;
let hintsMemo: { at: number; promise: Promise<RockstarHostHints> } | undefined;

function memoizedHostHints(): Promise<RockstarHostHints> {
  if (!hintsMemo || Date.now() - hintsMemo.at > HINTS_MEMO_MS) {
    hintsMemo = { at: Date.now(), promise: readRockstarHostHints() };
  }
  return hintsMemo.promise;
}

/**
 * Where people put a Rockstar library when it is not registered (Windows reinstall, a folder
 * re-pointed in the launcher, hand-moved files): Rockstar's default `Program Files` root, then on
 * every FIXED drive (never network/removable — a dead mapped drive would stall the probe) the
 * drive root itself and the usual library folders. Each root is probed one level deep only.
 */
export function rockstarLibraryRoots(fixedDrives: readonly string[], env: NodeJS.ProcessEnv = process.env): string[] {
  const roots: string[] = [];
  for (const programFiles of [env.ProgramFiles, env["ProgramFiles(x86)"]]) {
    if (programFiles) roots.push(path.win32.join(programFiles, "Rockstar Games"));
  }
  for (const drive of fixedDrives) {
    const root = drive.endsWith("\\") ? drive : `${drive}\\`;
    roots.push(
      path.win32.join(root, "Program Files", "Rockstar Games"),
      path.win32.join(root, "Program Files (x86)", "Rockstar Games"),
      path.win32.join(root, "Rockstar Games"),
      path.win32.join(root, "Games", "Rockstar Games"),
      path.win32.join(root, "Games"),
      root,
    );
  }
  return [...new Map(roots.map((root) => [root.replace(/[\\/]+$/, "").toLowerCase(), root])).values()];
}

/**
 * Folder-scan hits have no launcher record behind them, so they must look like a copy the Rockstar
 * Games Launcher installed: its `uninstall.exe` / `index.bin`, and no Steam API DLL. A loose or
 * Steam copy that happens to sit under `D:\Games` is left to the Steam detector or a manual pick
 * rather than mislabeled "Rockstar Games". (Registry and settings hits are launcher-attested and
 * skip this check.)
 */
async function looksRockstarInstalled(dir: string): Promise<boolean> {
  const [uninstaller, index, steamApi] = await Promise.all([
    exists(path.join(dir, "uninstall.exe")),
    exists(path.join(dir, "index.bin")),
    exists(path.join(dir, "steam_api64.dll")),
  ]);
  return (uninstaller || index) && !steamApi;
}

/** The legacy settings.json walk, memoized on the file's mtime/size. Null when the file is absent. */
async function findInSettings(
  programData: string,
  markers: readonly string[],
  guard: RockstarDetectionOptions["acceptInstallDir"],
  acceptInstallDir: AcceptInstallDir,
): Promise<string | null> {
  const settingsPath = path.join(programData, "Rockstar Games", "Launcher", "settings.json");
  let stats: { mtimeMs: number; size: number };
  try {
    stats = await fs.promises.stat(settingsPath);
  } catch {
    return null;
  }
  const key = `${settingsPath}\n${markers.join("|")}\n${guardKey(guard)}`;
  const cached = detectionCache.get(key);
  if (cached && cached.mtimeMs === stats.mtimeMs && cached.size === stats.size) {
    const result = await cached.result;
    if (result === null || ((await hasAnyMarker(result, markers)) && (await acceptInstallDir(result)))) return result;
  }
  const result = walkSettings(settingsPath, markers, acceptInstallDir);
  detectionCache.set(key, { mtimeMs: stats.mtimeMs, size: stats.size, result });
  return result;
}

/**
 * Detect a requested GTA title installed through Rockstar Games Launcher.
 *
 * Current launcher releases keep their library in encrypted `titles.dat` and no longer write
 * `settings.json`, so the registry (see `readRockstarRegistryInstallPaths`) is the primary source.
 * Older releases' `%ProgramData%/Rockstar Games/Launcher/settings.json` (nested schema that changed
 * between versions, so we walk every string) is the second. Last, a one-level folder scan of the
 * usual library roots on every fixed drive (`rockstarLibraryRoots`) catches a copy on `D:` or
 * elsewhere that the launcher no longer has registered. Each candidate is accepted only when it
 * contains one of the caller's title-specific marker paths and passes the optional guard (and, for
 * the folder scan, looks launcher-installed). Every miss or failure is a normal "not detected"
 * result and must never break the setup screen.
 */
export async function findRockstarGtaInstallPath(options: RockstarDetectionOptions = {}): Promise<string | null> {
  if ((options.platform ?? process.platform) !== "win32") return null;

  const markers = normalizedMarkerPaths(options.markerPaths ?? DEFAULT_MARKER_PATHS);
  if (markers.length === 0) return null;
  const programData = options.programData ?? process.env.ProgramData ?? process.env.PROGRAMDATA ?? "C:\\ProgramData";
  const guard = options.acceptInstallDir;
  const acceptInstallDir: AcceptInstallDir = async (dir) => (guard ? guard(dir) : true);

  const registered = options.registryInstallPaths
    ? await options.registryInstallPaths()
    : (await memoizedHostHints()).installPaths;
  for (const candidate of registered) {
    const found = await installDirForMarkers(candidate, markers, acceptInstallDir);
    if (found) return found;
  }

  const fromSettings = await findInSettings(programData, markers, guard, acceptInstallDir);
  if (fromSettings) return fromSettings;

  const roots = options.libraryRoots ?? rockstarLibraryRoots((await memoizedHostHints()).fixedDrives);
  const acceptScanned: AcceptInstallDir = async (dir) => (await looksRockstarInstalled(dir)) && acceptInstallDir(dir);
  for (const root of roots) {
    const found = await installDirForMarkers(root, markers, acceptScanned);
    if (found) {
      log("info", "Rockstar GTA install found by folder scan (not registered with the launcher)", { path: found });
      return found;
    }
  }
  return null;
}

// ── GTA V edition identification ──────────────────────────────────────────────

/** The executable that identifies each GTA V edition. Enhanced folders never contain GTA5.exe. */
export const GTA_V_EDITION_EXE: Readonly<Record<GtaVEdition, string>> = {
  legacy: "GTA5.exe",
  enhanced: "GTA5_Enhanced.exe",
};

/** Human label shown in install details and validation errors. */
export const GTA_V_EDITION_LABEL: Readonly<Record<GtaVEdition, string>> = {
  legacy: "Legacy",
  enhanced: "Enhanced",
};

/**
 * Classify a folder from its executables plus the folder-name hint Rockstar and Steam both use
 * (`Grand Theft Auto V Legacy` / `Grand Theft Auto V Enhanced`). Returns null when the folder holds no
 * GTA V executable, BOTH executables (a hand-merged folder we cannot mod safely), or an executable
 * that contradicts the folder name — the caller then treats it as "not this edition".
 */
function classifyGtaVEdition(dirName: string, hasLegacyExe: boolean, hasEnhancedExe: boolean): GtaVEdition | null {
  if (hasLegacyExe === hasEnhancedExe) return null;
  const edition: GtaVEdition = hasEnhancedExe ? "enhanced" : "legacy";
  const name = dirName.toLowerCase();
  const contradicts = edition === "legacy" ? name.includes("enhanced") : name.includes("legacy");
  return contradicts ? null : edition;
}

/** Which GTA V edition a folder holds (sync: install-path validation). */
export function gtaVEditionOfInstallPath(dir: string): GtaVEdition | null {
  return classifyGtaVEdition(
    path.basename(dir),
    fs.existsSync(path.join(dir, GTA_V_EDITION_EXE.legacy)),
    fs.existsSync(path.join(dir, GTA_V_EDITION_EXE.enhanced)),
  );
}

/** Async twin of `gtaVEditionOfInstallPath` for detection, which runs in the Electron main process. */
export async function gtaVEditionOfInstallPathAsync(dir: string): Promise<GtaVEdition | null> {
  const [legacy, enhanced] = await Promise.all([
    exists(path.join(dir, GTA_V_EDITION_EXE.legacy)),
    exists(path.join(dir, GTA_V_EDITION_EXE.enhanced)),
  ]);
  return classifyGtaVEdition(path.basename(dir), legacy, enhanced);
}

export function isGtaVEditionInstallPath(dir: string, edition: GtaVEdition): boolean {
  return gtaVEditionOfInstallPath(dir) === edition;
}

/**
 * Stable per-edition guards for `findRockstarGtaInstallPath({ acceptInstallDir })`. Module-level so
 * the settings.json detection memo (keyed by guard identity) is reused across page opens.
 */
export const GTA_V_EDITION_GUARDS: Readonly<Record<GtaVEdition, (dir: string) => Promise<boolean>>> = {
  legacy: async (dir) => (await gtaVEditionOfInstallPathAsync(dir)) === "legacy",
  enhanced: async (dir) => (await gtaVEditionOfInstallPathAsync(dir)) === "enhanced",
};

/** Rockstar detection options for one GTA V edition: that edition's marker exe and guard. */
export function rockstarGtaVEditionOptions(edition: GtaVEdition): RockstarDetectionOptions {
  return { markerPaths: [GTA_V_EDITION_EXE[edition]], acceptInstallDir: GTA_V_EDITION_GUARDS[edition] };
}
