import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import { parseCallOfDutyZombiesEngineConfig } from "@hms/game-manifest";
import AdmZip from "adm-zip";
import {
  isProcessRunningUnder,
  isWindowsProcessRunningByName,
  listRunningProcesses,
} from "../../diagnostics/process-scan";
import { getEngineHost } from "../../host";
import { downloadFile, resolveModDownloadUrl } from "../../mod-installer";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath, findSteamInstallDir } from "../../steam/library-folders";
import {
  type Footprint,
  type FootprintFile,
  type InstallRecord,
  beginInstall,
  buildFootprintFilesAsync,
  clearFootprint,
  clearInstall,
  completeInstall,
  getFootprint,
  getInstall,
  hashFile,
  hashFileAsync,
  hashSourceUrl,
  isSafeBlackOps3EventInboxContent,
  pruneEmptyDirs,
  removeOwnedFilesAsync,
  setInstall,
} from "../install-state";
import { BLACK_OPS3_RELEASE_LAUNCH_LINES, isSafeBlackOps3LaunchConfigContent } from "../install-state-core";
import type { EngineDescriptor, EngineHandler, EngineInstallation, InstallResult, InstallState } from "../types";
import { supportedCallOfDutyZombiesProfile } from "./profiles";

const execFileAsync = promisify(execFile);
// Native (Win32) resolution, matching the sync path's realpathSync.native for the containment checks.
const realpathNative = promisify(fs.realpath.native);
const VERSION_FILE = "hypemystream-version.txt";
const MAX_ARCHIVE_ENTRIES = 512;
const MAX_ARCHIVE_FILE_BYTES = 256 * 1024 * 1024;
const MAX_ARCHIVE_TOTAL_BYTES = 512 * 1024 * 1024;
/**
 * File-name prefix the BO3 Mod Tools linker gives each `-language` build (english en, englisharabic ea,
 * french fr, german ge, italian it, japanese ja, polish po, portuguese bp, russian ru, simplifiedchinese
 * sc, spanish es, traditionalchinese tc). BO3 refuses to boot a mod that lacks the pair for its language.
 */
const BLACK_OPS_3_LANGUAGE_PREFIXES = ["bp", "ea", "en", "es", "fr", "ge", "it", "ja", "po", "ru", "sc", "tc"];
const BLACK_OPS_3_CONFIG_FILES = ["zm_mod.cfg", "hms_event.cfg", "hms_launch.cfg", VERSION_FILE];
const localizedFastfiles = (prefix: string): string[] => [`zone/${prefix}_core_mod.ff`, `zone/${prefix}_zm_mod.ff`];
/**
 * The exact runtime trees a release may contain: English-only (v0.2.1 and earlier) or every BO3
 * language. Updates swap the whole folder, so moving between layouts needs no per-file migration.
 */
const BLACK_OPS_3_RUNTIME_LAYOUTS: readonly (readonly string[])[] = [
  ["zone/core_mod.ff", "zone/zm_mod.ff", ...localizedFastfiles("en"), ...BLACK_OPS_3_CONFIG_FILES].sort(),
  [
    "zone/core_mod.ff",
    "zone/zm_mod.ff",
    ...BLACK_OPS_3_LANGUAGE_PREFIXES.flatMap(localizedFastfiles),
    ...BLACK_OPS_3_CONFIG_FILES,
  ].sort(),
];
const BLACK_OPS_3_KNOWN_RUNTIME_FILES = new Set(BLACK_OPS_3_RUNTIME_LAYOUTS.flat());

/** The layout a set of files is aiming for: any non-English fastfile means all languages. */
function intendedRuntimeLayout(rels: readonly string[]): readonly string[] {
  const [englishOnly, allLanguages] = BLACK_OPS_3_RUNTIME_LAYOUTS;
  return rels.some((rel) => allLanguages.includes(rel) && !englishOnly.includes(rel)) ? allLanguages : englishOnly;
}

/** The layout these root-relative files form exactly, or null when they match none. */
function matchingRuntimeLayout(rels: Iterable<string>): readonly string[] | null {
  const actual = new Set(rels);
  return (
    BLACK_OPS_3_RUNTIME_LAYOUTS.find(
      (layout) => layout.length === actual.size && layout.every((rel) => actual.has(rel)),
    ) ?? null
  );
}

type ValidatedPath = {
  canonical: string;
  parts: string[];
  payloadParts: string[];
};

type PlannedEntry = ValidatedPath & {
  entry: AdmZip.IZipEntry;
  stagePath?: string;
};

type ArchiveInstallTransaction = {
  rels: string[];
  commit(): void;
  finalize(): void;
  rollback(): void;
};

type TransactionFile = {
  rel: string;
  sha256: string;
  size: number;
};

type TransactionFileMode = "exact" | "subset" | "empty";

type TransactionTreeOptions = {
  allowMissingRoot: boolean;
  allowMissingFiles: boolean;
  requireHashes: boolean;
};

type TransactionPhase = "preparing" | "staged" | "backup-swapped" | "active-swapped" | "ledger-complete";

type TransactionMarker = {
  schema: 1;
  transactionId: string;
  gameId: string;
  allowedRoot: string;
  sourceHash: string;
  expectedVersion: string | null;
  phase: TransactionPhase;
  hadActive: boolean;
  createdAt: string;
  priorFootprint: Footprint | null;
  priorInstall: InstallRecord | null;
  newFiles: TransactionFile[];
  oldFiles: TransactionFile[];
};

type TransactionPaths = {
  active: string;
  parent: string;
  stage: string;
  backup: string;
  marker: string;
  markerTemp: string;
};

type CrashPoint =
  | "after-marker-prepared"
  | "after-stage-ready"
  | "after-backup-swap"
  | "after-active-swap"
  | "after-footprint-ledger"
  | "after-install-ledger"
  | "after-ledger-complete";

class SimulatedPowerLoss extends Error {
  constructor(point: CrashPoint) {
    super(`simulated power loss at ${point}`);
    this.name = "SimulatedPowerLoss";
  }
}

let simulatedCrashPoint: CrashPoint | null = null;

function maybeSimulatePowerLoss(point: CrashPoint): void {
  if (simulatedCrashPoint !== point) return;
  simulatedCrashPoint = null;
  throw new SimulatedPowerLoss(point);
}

function isSimulatedPowerLoss(error: unknown): boolean {
  return error instanceof SimulatedPowerLoss;
}

function cfgOf(game: Game) {
  const cfg = parseCallOfDutyZombiesEngineConfig(game.engineConfig);
  if (!cfg) throw new Error(`Missing or invalid Call of Duty Zombies engine_config for ${game.id}`);
  const profile = supportedCallOfDutyZombiesProfile(cfg.profile);
  if (!game.steamAppId || !profile.steamAppIds.includes(game.steamAppId)) {
    throw new Error(
      `Steam App ID '${game.steamAppId ?? "missing"}' is not allowed for ${profile.displayName}; expected ${profile.steamAppIds.join(" or ")}.`,
    );
  }
  return cfg;
}

function normalizeRel(value: string): string {
  return value.replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
}

function isWithin(root: string, candidate: string, allowRoot = true): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  if (relative === "") return allowRoot;
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function pathsReferToSameLocation(left: string, right: string, platform: NodeJS.Platform = process.platform): boolean {
  const resolvedLeft = path.resolve(left);
  const resolvedRight = path.resolve(right);
  return platform === "win32"
    ? resolvedLeft.toLowerCase() === resolvedRight.toLowerCase()
    : resolvedLeft === resolvedRight;
}

/**
 * ZIP paths are validated as Windows paths even when tests run on another platform. BO3 only runs
 * on Windows, and accepting a name that is harmless on POSIX but means an ADS/device/absolute path
 * on Windows would make the check environment-dependent.
 */
function portablePathParts(rawName: string, isDirectory: boolean): string[] {
  if (rawName.length === 0) throw new Error("BO3 mod archive contains an empty path.");
  const hasControlCharacter = Array.from(rawName).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 0x1f || code === 0x7f;
  });
  if (hasControlCharacter) {
    throw new Error(`BO3 mod archive contains a control character in a path: ${JSON.stringify(rawName)}`);
  }
  if (
    rawName.startsWith("/") ||
    rawName.startsWith("\\") ||
    path.posix.isAbsolute(rawName) ||
    path.win32.isAbsolute(rawName) ||
    /^[A-Za-z]:/.test(rawName)
  ) {
    throw new Error(`BO3 mod archive contains an absolute, drive, or UNC path: ${JSON.stringify(rawName)}`);
  }

  const canonical = rawName.replaceAll("\\", "/");
  if (canonical.length > 260) {
    throw new Error(`BO3 mod archive path is too long for a portable Windows install: ${JSON.stringify(rawName)}`);
  }
  const hasTrailingSlash = canonical.endsWith("/");
  if (isDirectory !== hasTrailingSlash) {
    throw new Error(`BO3 mod archive path type does not match its name: ${JSON.stringify(rawName)}`);
  }
  const withoutTrailingSlash = hasTrailingSlash ? canonical.slice(0, -1) : canonical;
  if (withoutTrailingSlash.length === 0 || withoutTrailingSlash.includes("//")) {
    throw new Error(`BO3 mod archive contains an empty path component: ${JSON.stringify(rawName)}`);
  }

  const parts = withoutTrailingSlash.split("/");
  const windowsDevice = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
  for (const component of parts) {
    if (component.length > 255) {
      throw new Error(`BO3 mod archive contains an overlong path component: ${JSON.stringify(rawName)}`);
    }
    if (component === "." || component === "..") {
      throw new Error(`BO3 mod archive contains a dot or traversal component: ${JSON.stringify(rawName)}`);
    }
    // A colon is both the drive separator and the NTFS alternate-data-stream separator.
    if (component.includes(":") || /[<>"|?*]/.test(component)) {
      throw new Error(`BO3 mod archive contains a Windows-unsafe path component: ${JSON.stringify(rawName)}`);
    }
    if (component.endsWith(".") || component.endsWith(" ") || windowsDevice.test(component)) {
      throw new Error(`BO3 mod archive contains a reserved Windows path component: ${JSON.stringify(rawName)}`);
    }
  }
  return parts;
}

function validateOwnedArchivePath(rawName: string, isDirectory: boolean, allowedRoot: string): ValidatedPath {
  const parts = portablePathParts(rawName, isDirectory);
  const rootParts = portablePathParts(allowedRoot, false);
  const isRootPrefix = rootParts.every((component, index) => parts[index]?.toLowerCase() === component.toLowerCase());
  if (!isRootPrefix || parts.length < rootParts.length || (!isDirectory && parts.length === rootParts.length)) {
    throw new Error(`BO3 mod archive contains an entry outside ${allowedRoot}: ${JSON.stringify(rawName)}`);
  }
  return {
    canonical: parts.join("/"),
    parts,
    payloadParts: parts.slice(rootParts.length),
  };
}

function isLinkLikeEntry(entry: AdmZip.IZipEntry): boolean {
  const attributes = entry.attr >>> 0;
  const unixMode = (attributes >>> 16) & 0xffff;
  const unixType = unixMode & 0xf000;
  const expectedType = entry.isDirectory ? 0x4000 : 0x8000;
  const hasUnexpectedUnixType = unixType !== 0 && unixType !== expectedType;
  // FILE_ATTRIBUTE_REPARSE_POINT. Normal ZIPs use only the DOS directory bit in this half.
  const hasWindowsReparseAttribute = (attributes & 0x400) !== 0;
  return hasUnexpectedUnixType || hasWindowsReparseAttribute;
}

function validateArchiveEntries(zip: AdmZip, allowedRoot: string): PlannedEntry[] {
  const entries = zip.getEntries();
  if (entries.length === 0) throw new Error("BO3 mod archive is empty.");
  if (entries.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error(`BO3 mod archive contains too many entries (maximum ${MAX_ARCHIVE_ENTRIES}).`);
  }

  const planned: PlannedEntry[] = [];
  const seen = new Set<string>();
  let declaredBytes = 0;
  for (const entry of entries) {
    if (isLinkLikeEntry(entry)) {
      throw new Error(`BO3 mod archive contains a link-like entry: ${JSON.stringify(entry.entryName)}`);
    }
    const validated = validateOwnedArchivePath(entry.entryName, entry.isDirectory, allowedRoot);
    const key = validated.canonical.toLowerCase();
    if (seen.has(key)) {
      throw new Error(`BO3 mod archive contains a duplicate path: ${JSON.stringify(entry.entryName)}`);
    }
    seen.add(key);

    if (!entry.isDirectory) {
      const size = entry.header.size;
      if (!Number.isSafeInteger(size) || size < 0 || size > MAX_ARCHIVE_FILE_BYTES) {
        throw new Error(`BO3 mod archive entry is too large: ${JSON.stringify(entry.entryName)}`);
      }
      declaredBytes += size;
      if (declaredBytes > MAX_ARCHIVE_TOTAL_BYTES) {
        throw new Error("BO3 mod archive expands beyond the allowed size.");
      }
    }
    planned.push({ ...validated, entry });
  }

  // Reject a file used as another entry's parent (for example `zone` plus `zone/core_mod.ff`).
  const fileKeys = new Set(
    planned.filter(({ entry }) => !entry.isDirectory).map(({ canonical }) => canonical.toLowerCase()),
  );
  for (const item of planned) {
    for (let length = 1; length < item.parts.length; length++) {
      if (fileKeys.has(item.parts.slice(0, length).join("/").toLowerCase())) {
        throw new Error(
          `BO3 mod archive contains a file/directory path collision: ${JSON.stringify(item.entry.entryName)}`,
        );
      }
    }
  }
  return planned;
}

function validateBlackOps3RuntimePaths(planned: PlannedEntry[], allowedRoot: string): readonly string[] {
  const root = `${normalizeRel(allowedRoot)}/`;
  const actual = planned
    .filter(({ entry }) => !entry.isDirectory)
    .map(({ canonical }) => (canonical.startsWith(root) ? canonical.slice(root.length) : canonical));
  const layout = matchingRuntimeLayout(actual);
  if (layout) return layout;
  const closest = intendedRuntimeLayout(actual);
  const missing = closest.filter((rel) => !actual.includes(rel)).map((rel) => `${root}${rel}`);
  const unexpected = actual.filter((rel) => !closest.includes(rel)).map((rel) => `${root}${rel}`);
  throw new Error(
    `BO3 mod archive does not match a supported runtime layout (missing: ${missing.join(", ") || "none"}; unexpected: ${unexpected.join(", ") || "none"}).`,
  );
}

function activeConfigLines(source: string): string[] {
  return source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("//"));
}

function validateBlackOps3StagedRuntime(
  files: PlannedEntry[],
  layout: readonly string[],
  allowedRoot: string,
  expectedVersion: string | null,
): void {
  const root = normalizeRel(allowedRoot);
  const byRelativePath = new Map(
    files.map((item) => [item.canonical.slice(`${root}/`.length), item.stagePath ?? ""] as const),
  );
  for (const relativePath of layout) {
    const staged = byRelativePath.get(relativePath);
    if (!staged || !fs.existsSync(staged)) throw new Error(`BO3 staged runtime file is missing: ${relativePath}`);
    const size = fs.statSync(staged).size;
    if (relativePath.endsWith(".ff") && size === 0) {
      throw new Error(`BO3 compiled fastfile is empty: ${relativePath}`);
    }
  }

  const read = (relativePath: string): string => fs.readFileSync(byRelativePath.get(relativePath)!, "utf8");
  const version = read(VERSION_FILE).trim();
  if (!/^\d+(?:\.\d+)*$/.test(version)) throw new Error("BO3 runtime version marker is invalid.");
  if (expectedVersion && version !== expectedVersion) {
    throw new Error(`BO3 runtime version mismatch: catalog expects ${expectedVersion}, archive contains ${version}.`);
  }
  if (activeConfigLines(read("hms_event.cfg")).length > 0) {
    throw new Error("BO3 release inbox must not contain a queued event.");
  }
  const launch = activeConfigLines(read("hms_launch.cfg"));
  const expectedLaunch = BLACK_OPS3_RELEASE_LAUNCH_LINES;
  if (launch.length !== expectedLaunch.length || launch.some((line, index) => line !== expectedLaunch[index])) {
    throw new Error("BO3 launch config contains unsafe or unrecognised commands.");
  }
  const mod = activeConfigLines(read("zm_mod.cfg"));
  const expectedMod = ['bind F8 "exec hms_event.cfg"', "exec hms_launch.cfg"];
  if (mod.length !== expectedMod.length || mod.some((line, index) => line !== expectedMod[index])) {
    throw new Error("BO3 mod config contains unsafe or unrecognised commands.");
  }
}

function expectedRuntimeVersion(game: Game): string | null {
  if (getEngineHost().isDev && game.source === "local-manifest") return null;
  const version = game.modVersion?.trim() ?? "";
  if (!/^\d+(?:\.\d+)*$/.test(version)) {
    throw new Error("The Black Ops III catalog row must declare a numeric mod version before installation.");
  }
  return version;
}

function validateFootprint(prior: Footprint | null, allowedRoot: string): Footprint | null {
  if (!prior) return null;
  if (prior.status !== "installed") throw new Error("The existing BO3 install ledger is incomplete; repair it first.");
  const seen = new Set<string>();
  for (const file of prior.files) {
    const validated = validateOwnedArchivePath(file.rel, false, allowedRoot);
    const key = validated.canonical.toLowerCase();
    if (seen.has(key)) throw new Error("The existing BO3 install ledger contains duplicate paths; repair it first.");
    seen.add(key);
  }
  return prior;
}

function safeFootprintFiles(footprint: Footprint, allowedRoot: string): FootprintFile[] {
  const files: FootprintFile[] = [];
  const seen = new Set<string>();
  for (const file of footprint.files) {
    try {
      const validated = validateOwnedArchivePath(file.rel, false, allowedRoot);
      const key = validated.canonical.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      files.push(file);
    } catch {
      // A corrupt/tampered ledger must never broaden this engine's deletion boundary.
    }
  }
  return files;
}

function modRoot(installPath: string, game: Game): string {
  return path.join(installPath, ...normalizeRel(cfgOf(game).install.path).split("/"));
}

function runtimeResource(name: string): string {
  const root = getEngineHost().resourcesDir();
  return path.join(root, "call-of-duty-zombies", name);
}

async function readInstalledVersion(root: string): Promise<string | null> {
  try {
    const value = (await fs.promises.readFile(path.join(root, VERSION_FILE), "utf8")).trim();
    return value || null;
  } catch {
    return null;
  }
}

/**
 * Read-path check (detect/inspect, main process): each known runtime file is lstat'ed exactly once,
 * concurrently, and the layout check reuses those answers instead of stat'ing the intended layout again.
 */
async function hasRuntimeFiles(root: string): Promise<boolean> {
  const known = [...BLACK_OPS_3_KNOWN_RUNTIME_FILES];
  const results = await Promise.all(
    known.map(async (relativePath) => {
      const stat = await lstatOrNull(path.join(root, ...relativePath.split("/")));
      return stat !== null && !stat.isSymbolicLink() && stat.isFile() && stat.nlink === 1 && stat.size > 0;
    }),
  );
  const present = new Map(known.map((rel, index) => [rel, results[index] === true]));
  // A missing language file must read as not installed: that language's players cannot boot the mod,
  // even though the files left over would still satisfy the English-only layout.
  return intendedRuntimeLayout(known.filter((rel) => present.get(rel))).every((rel) => present.get(rel) === true);
}

async function lstatOrNull(target: string): Promise<fs.Stats | null> {
  try {
    return await fs.promises.lstat(target);
  } catch {
    return null;
  }
}

/**
 * Black Ops III from the Xbox app / Microsoft Store (support #260): it can't load mods (no Steam mod support), and its
 * folder has no plain BlackOps3.exe, so it used to fail as "not Black Ops III". Recognised by where those stores
 * install (WindowsApps, an XboxGames folder) or by the MicrosoftGame.config every Xbox PC game ships.
 */
export function isMicrosoftStoreBlackOps3(installPath: string): boolean {
  const root = path.resolve(installPath);
  const parts = root.toLowerCase().split(/[\\/]+/);
  if (parts.some((part) => part === "windowsapps" || part === "modifiablewindowsapps" || part === "xboxgames")) {
    return true;
  }
  return ["MicrosoftGame.config", path.join("Content", "MicrosoftGame.config")].some((file) =>
    fs.existsSync(path.join(root, file)),
  );
}

const STORE_COPY_MESSAGE =
  "This is the Xbox app or Microsoft Store copy of Black Ops III. Only the Steam version works with HypeMyStream, so install it from Steam and pick that folder.";

function notBlackOps3Message(exeName: string): string {
  return `This folder isn't Call of Duty: Black Ops III (${exeName} wasn't found). Pick the game's folder in your Steam library, usually steamapps\\common\\Call of Duty Black Ops III.`;
}

function assertBlackOps3GameRoot(installPath: string, game: Game): void {
  const cfg = cfgOf(game);
  const root = path.resolve(installPath);
  if (!fs.existsSync(root)) throw new Error("The selected Black Ops III game folder does not exist.");
  const rootStat = fs.lstatSync(root);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error("The selected Black Ops III game folder must be a normal directory, not a link or file.");
  }
  const executable = findCaseInsensitiveDescendant(root, [cfg.exeName]);
  if (!executable) {
    throw new Error(isMicrosoftStoreBlackOps3(root) ? STORE_COPY_MESSAGE : notBlackOps3Message(cfg.exeName));
  }
  assertSafeExistingPath(root, executable, "file");
}

/**
 * Async twin of `assertBlackOps3GameRoot` for detect/inspect, which run on every game-page open in the
 * Electron main process. Same checks, but it stats `<root>/<exeName>` directly first and only falls
 * back to the case-insensitive directory listing (a readdir of the whole game root) on a miss.
 */
async function assertBlackOps3GameRootAsync(installPath: string, game: Game): Promise<void> {
  const cfg = cfgOf(game);
  const root = path.resolve(installPath);
  const rootStat = await lstatOrNull(root);
  if (!rootStat) throw new Error("The selected Black Ops III game folder does not exist.");
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error("The selected Black Ops III game folder must be a normal directory, not a link or file.");
  }
  const direct = path.join(root, cfg.exeName);
  const executable = (await lstatOrNull(direct))
    ? direct
    : await findCaseInsensitiveDescendantAsync(root, [cfg.exeName]);
  if (!executable) {
    throw new Error(isMicrosoftStoreBlackOps3(root) ? STORE_COPY_MESSAGE : notBlackOps3Message(cfg.exeName));
  }
  await assertSafeExistingPathAsync(root, executable, "file");
}

async function assertBlackOps3NotRunning(installPath: string): Promise<void> {
  // A mutation guard: never trust a cached scan that may predate the game's launch.
  const processes = await listRunningProcesses({ fresh: true });
  if (process.platform === "win32" && processes === null) {
    const runningByName = await isWindowsProcessRunningByName("BlackOps3.exe");
    if (runningByName === null) {
      throw new Error("HypeMyStream could not verify that Black Ops III is closed. Close the game and try again.");
    }
    if (runningByName) {
      throw new Error("Close Call of Duty: Black Ops III before installing or removing this mod.");
    }
    return;
  }
  if (isProcessRunningUnder(installPath, processes) === true) {
    throw new Error("Close Call of Duty: Black Ops III before installing or removing this mod.");
  }
}

function assertSafeExistingPath(installRoot: string, target: string, finalKind: "directory" | "file"): void {
  if (!isWithin(installRoot, target, true)) throw new Error("BO3 installer path escaped the game root.");
  const relative = path.relative(path.resolve(installRoot), path.resolve(target));
  const parts = relative === "" ? [] : relative.split(path.sep);
  const realRoot = fs.realpathSync.native(path.resolve(installRoot));
  let current = path.resolve(installRoot);
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index]!);
    if (!fs.existsSync(current)) return;
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink()) throw new Error(`BO3 installer refuses a link/reparse path: ${current}`);
    const isFinal = index === parts.length - 1;
    if ((!isFinal || finalKind === "directory") && !stat.isDirectory()) {
      throw new Error(`BO3 installer expected a directory but found a file: ${current}`);
    }
    if (isFinal && finalKind === "file" && !stat.isFile()) {
      throw new Error(`BO3 installer refuses a non-regular destination: ${current}`);
    }
    if (isFinal && finalKind === "file" && stat.nlink > 1) {
      throw new Error(`BO3 installer refuses a hard-linked destination: ${current}`);
    }
    const realCurrent = fs.realpathSync.native(current);
    if (!isWithin(realRoot, realCurrent, true))
      throw new Error(`BO3 installer path resolves outside the game root: ${current}`);
  }
}

/** Async twin of `assertSafeExistingPath` for the read paths; identical rules. */
async function assertSafeExistingPathAsync(
  installRoot: string,
  target: string,
  finalKind: "directory" | "file",
): Promise<void> {
  if (!isWithin(installRoot, target, true)) throw new Error("BO3 installer path escaped the game root.");
  const relative = path.relative(path.resolve(installRoot), path.resolve(target));
  const parts = relative === "" ? [] : relative.split(path.sep);
  const realRoot = await realpathNative(path.resolve(installRoot));
  let current = path.resolve(installRoot);
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index]!);
    const stat = await lstatOrNull(current);
    if (!stat) return;
    if (stat.isSymbolicLink()) throw new Error(`BO3 installer refuses a link/reparse path: ${current}`);
    const isFinal = index === parts.length - 1;
    if ((!isFinal || finalKind === "directory") && !stat.isDirectory()) {
      throw new Error(`BO3 installer expected a directory but found a file: ${current}`);
    }
    if (isFinal && finalKind === "file" && !stat.isFile()) {
      throw new Error(`BO3 installer refuses a non-regular destination: ${current}`);
    }
    if (isFinal && finalKind === "file" && stat.nlink > 1) {
      throw new Error(`BO3 installer refuses a hard-linked destination: ${current}`);
    }
    const realCurrent = await realpathNative(current);
    if (!isWithin(realRoot, realCurrent, true))
      throw new Error(`BO3 installer path resolves outside the game root: ${current}`);
  }
}

function ensureSafeDirectory(installRoot: string, target: string, createdDirs: string[]): void {
  if (!isWithin(installRoot, target, true)) throw new Error("BO3 installer directory escaped the game root.");
  const relative = path.relative(path.resolve(installRoot), path.resolve(target));
  const parts = relative === "" ? [] : relative.split(path.sep);
  let current = path.resolve(installRoot);
  for (const component of parts) {
    current = path.join(current, component);
    if (!fs.existsSync(current)) {
      fs.mkdirSync(current);
      createdDirs.push(current);
    }
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`BO3 installer refuses a non-directory or link path: ${current}`);
    }
  }
}

function findCaseInsensitiveDescendant(installRoot: string, parts: string[]): string | null {
  let current = path.resolve(installRoot);
  for (let index = 0; index < parts.length; index++) {
    const component = parts[index]!;
    if (!fs.existsSync(current)) return null;
    // The Steam library path itself may legitimately be a junction; it is our trust boundary.
    // Every descendant remains link/reparse-free.
    if (index > 0) {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink() || !stat.isDirectory()) {
        throw new Error(`BO3 installer refuses a non-directory or link path: ${current}`);
      }
    }
    const matches = fs.readdirSync(current).filter((name) => name.toLowerCase() === component.toLowerCase());
    if (matches.length === 0) return null;
    if (matches.length > 1) throw new Error(`BO3 installer found an ambiguous case-insensitive path below ${current}.`);
    current = path.join(current, matches[0]!);
  }
  return current;
}

/** Async twin of `findCaseInsensitiveDescendant` for the read paths; identical rules. */
async function findCaseInsensitiveDescendantAsync(installRoot: string, parts: string[]): Promise<string | null> {
  let current = path.resolve(installRoot);
  for (let index = 0; index < parts.length; index++) {
    const component = parts[index]!;
    const stat = await lstatOrNull(current);
    if (!stat) return null;
    // The Steam library path itself may legitimately be a junction; it is our trust boundary.
    // Every descendant remains link/reparse-free.
    if (index > 0 && (stat.isSymbolicLink() || !stat.isDirectory())) {
      throw new Error(`BO3 installer refuses a non-directory or link path: ${current}`);
    }
    const entries = await fs.promises.readdir(current);
    const matches = entries.filter((name) => name.toLowerCase() === component.toLowerCase());
    if (matches.length === 0) return null;
    if (matches.length > 1) throw new Error(`BO3 installer found an ambiguous case-insensitive path below ${current}.`);
    current = path.join(current, matches[0]!);
  }
  return current;
}

type MutableKind = "event" | "launch";

function mutableKinds(eventFile: string, installRoot: string): Map<string, MutableKind> {
  return new Map<string, MutableKind>([
    [normalizeRel(eventFile).toLowerCase(), "event"],
    [`${normalizeRel(installRoot).toLowerCase()}/hms_launch.cfg`, "launch"],
  ]);
}

function hasSafeMutableContent(abs: string, kind: MutableKind): boolean {
  if (!fs.existsSync(abs)) return true;
  try {
    const stat = fs.lstatSync(abs);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink > 1 || stat.size > 4096) return false;
    const value = fs.readFileSync(abs, "utf8").trim();
    if (kind === "event") {
      return isSafeBlackOps3EventInboxContent(value);
    }
    return isSafeBlackOps3LaunchConfigContent(value);
  } catch {
    return false;
  }
}

function sha256File(abs: string): string {
  return createHash("sha256").update(fs.readFileSync(abs)).digest("hex");
}

/**
 * `sha256File` off the main process (hash worker). Bypasses the shared hash cache: these hashes are
 * ownership/copy proofs over files whose mtime+size can repeat (copyFile preserves mtime on Windows),
 * and temp-stage paths shouldn't occupy the cache. Throws on an unreadable file, like sha256File.
 */
async function sha256FileAsync(abs: string): Promise<string> {
  const digest = await hashFileAsync(abs, { bypassCache: true });
  if (digest === null) throw new Error(`BO3 installer could not read ${abs}.`);
  return digest;
}

function syncFile(abs: string): void {
  // Windows requires a writable handle for FlushFileBuffers/fsync.
  const descriptor = fs.openSync(abs, "r+");
  try {
    fs.fsyncSync(descriptor);
  } finally {
    fs.closeSync(descriptor);
  }
}

/** `syncFile` via a FileHandle — same r+ handle and flush, without blocking the main loop. */
async function syncFileAsync(abs: string): Promise<void> {
  const handle = await fs.promises.open(abs, "r+");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

function syncDirectory(dir: string): void {
  // Windows does not consistently allow directory handles to be fsynced. File fsync + same-volume
  // rename still gives us the atomicity we need; POSIX gets the additional directory durability.
  try {
    const descriptor = fs.openSync(dir, "r");
    try {
      fs.fsyncSync(descriptor);
    } finally {
      fs.closeSync(descriptor);
    }
  } catch {
    // Best available durability on this platform/filesystem.
  }
}

function getTransactionPaths(installPath: string, allowedRoot: string): TransactionPaths {
  const installRoot = path.resolve(installPath);
  const rootParts = portablePathParts(allowedRoot, false);
  const active = path.resolve(installRoot, ...rootParts);
  if (!isWithin(installRoot, active, false)) throw new Error("BO3 owned mod root escaped the game root.");
  const parent = path.dirname(active);
  const prefix = `.${path.basename(active)}.hms`;
  return {
    active,
    parent,
    stage: path.join(parent, `${prefix}-stage`),
    backup: path.join(parent, `${prefix}-backup`),
    marker: path.join(parent, `${prefix}-transaction.json`),
    markerTemp: path.join(parent, `${prefix}-transaction.json.tmp`),
  };
}

function assertPlainRecord(value: unknown, label: string): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} is invalid.`);
}

function parseTransactionFiles(value: unknown, label: string, mode: TransactionFileMode): TransactionFile[] {
  if (!Array.isArray(value)) throw new Error(`${label} is invalid.`);
  const files: TransactionFile[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    assertPlainRecord(item, label);
    if (
      typeof item.rel !== "string" ||
      !BLACK_OPS_3_KNOWN_RUNTIME_FILES.has(item.rel) ||
      typeof item.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(item.sha256) ||
      typeof item.size !== "number" ||
      !Number.isSafeInteger(item.size) ||
      item.size <= 0
    ) {
      throw new Error(`${label} contains an invalid file record.`);
    }
    if (seen.has(item.rel)) throw new Error(`${label} contains a duplicate file record.`);
    seen.add(item.rel);
    files.push({ rel: item.rel, sha256: item.sha256, size: item.size });
  }
  if (mode === "exact" && !matchingRuntimeLayout(seen)) {
    throw new Error(`${label} does not describe the exact BO3 runtime tree.`);
  }
  // A managed update journals only the old files still present on disk. The complete prior
  // footprint remains in the marker as the authority for every absent path.
  if (mode === "empty" && files.length !== 0) throw new Error(`${label} must be empty for a fresh install.`);
  return files.sort((a, b) => a.rel.localeCompare(b.rel));
}

function parsePriorFootprint(value: unknown, allowedRoot: string): Footprint | null {
  if (value === null) return null;
  assertPlainRecord(value, "BO3 transaction prior footprint");
  if (value.status !== "installed" || !Array.isArray(value.files)) {
    throw new Error("BO3 transaction prior footprint is invalid.");
  }
  const files: FootprintFile[] = [];
  const seen = new Set<string>();
  for (const item of value.files) {
    assertPlainRecord(item, "BO3 transaction prior footprint file");
    if (
      typeof item.rel !== "string" ||
      typeof item.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(item.sha256) ||
      item.preexisted !== false
    ) {
      throw new Error("BO3 transaction prior footprint contains an invalid ownership record.");
    }
    const validated = validateOwnedArchivePath(item.rel, false, allowedRoot);
    const relative = validated.payloadParts.join("/");
    if (!BLACK_OPS_3_KNOWN_RUNTIME_FILES.has(relative) || seen.has(relative)) {
      throw new Error("BO3 transaction prior footprint does not own the exact runtime tree.");
    }
    const mutablePolicy = item.mutablePolicy;
    if (
      mutablePolicy !== undefined &&
      mutablePolicy !== "bo3-event-envelope-v2" &&
      mutablePolicy !== "bo3-launch-settings-v1"
    ) {
      throw new Error("BO3 transaction prior footprint has an invalid mutable policy.");
    }
    seen.add(relative);
    files.push({ rel: validated.canonical, sha256: item.sha256, preexisted: false, mutablePolicy });
  }
  if (!matchingRuntimeLayout(seen)) {
    throw new Error("BO3 transaction prior footprint does not own all runtime files.");
  }
  if (value.runtime !== undefined && typeof value.runtime !== "string") {
    throw new Error("BO3 transaction prior footprint runtime is invalid.");
  }
  return { status: "installed", files, ...(typeof value.runtime === "string" ? { runtime: value.runtime } : {}) };
}

function parseTransactionMarkerFile(
  markerPath: string,
  installPath: string,
  gameId: string,
  allowedRoot: string,
): TransactionMarker {
  const installRoot = path.resolve(installPath);
  assertSafeExistingPath(installRoot, markerPath, "file");
  const stat = fs.lstatSync(markerPath);
  if (stat.nlink > 1 || stat.size > 128 * 1024) throw new Error("BO3 transaction marker is not a safe regular file.");
  let value: unknown;
  try {
    value = JSON.parse(fs.readFileSync(markerPath, "utf8"));
  } catch {
    throw new Error(`BO3 transaction marker is corrupt; it was preserved at ${markerPath}.`);
  }
  assertPlainRecord(value, "BO3 transaction marker");
  const phases: TransactionPhase[] = ["preparing", "staged", "backup-swapped", "active-swapped", "ledger-complete"];
  const normalizedRoot = normalizeRel(allowedRoot);
  if (
    value.schema !== 1 ||
    typeof value.transactionId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(value.transactionId) ||
    value.gameId !== gameId ||
    value.allowedRoot !== normalizedRoot ||
    typeof value.sourceHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(value.sourceHash) ||
    (value.expectedVersion !== null &&
      (typeof value.expectedVersion !== "string" || !/^\d+(?:\.\d+)*$/.test(value.expectedVersion))) ||
    typeof value.phase !== "string" ||
    !phases.includes(value.phase as TransactionPhase) ||
    typeof value.hadActive !== "boolean" ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt))
  ) {
    throw new Error(`BO3 transaction marker does not belong to this exact install; it was preserved at ${markerPath}.`);
  }
  const priorFootprint = parsePriorFootprint(value.priorFootprint, normalizedRoot);
  let priorInstall: InstallRecord | null = null;
  if (value.priorInstall !== null) {
    assertPlainRecord(value.priorInstall, "BO3 transaction prior install");
    if (
      typeof value.priorInstall.path !== "string" ||
      typeof value.priorInstall.sourceHash !== "string" ||
      !/^[a-f0-9]{64}$/.test(value.priorInstall.sourceHash)
    ) {
      throw new Error("BO3 transaction prior install identity is invalid.");
    }
    priorInstall = { path: value.priorInstall.path, sourceHash: value.priorInstall.sourceHash };
  }
  if (value.hadActive !== (priorFootprint !== null)) {
    throw new Error("BO3 transaction ownership state is inconsistent.");
  }
  return {
    schema: 1,
    transactionId: value.transactionId,
    gameId,
    allowedRoot: normalizedRoot,
    sourceHash: value.sourceHash,
    expectedVersion: value.expectedVersion as string | null,
    phase: value.phase as TransactionPhase,
    hadActive: value.hadActive,
    createdAt: value.createdAt,
    priorFootprint,
    priorInstall,
    newFiles: parseTransactionFiles(value.newFiles, "BO3 transaction new-file manifest", "exact"),
    oldFiles: parseTransactionFiles(
      value.oldFiles,
      "BO3 transaction old-file manifest",
      value.hadActive ? "subset" : "empty",
    ),
  };
}

function removeOwnedMarkerTemp(paths: TransactionPaths, marker: TransactionMarker): void {
  if (!fs.existsSync(paths.markerTemp)) return;
  const installRoot = path.dirname(paths.parent);
  assertSafeExistingPath(installRoot, paths.markerTemp, "file");
  const stat = fs.lstatSync(paths.markerTemp);
  if (stat.nlink > 1 || stat.size > 128 * 1024) {
    throw new Error(`An unsafe BO3 transaction marker was preserved at ${paths.markerTemp}.`);
  }
  // A valid marker reserves this one scratch pathname. A torn scratch write has no authority and
  // may be discarded; a complete marker carrying a different transaction ID is foreign and stays.
  try {
    const value = JSON.parse(fs.readFileSync(paths.markerTemp, "utf8")) as unknown;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const transactionId = (value as Record<string, unknown>).transactionId;
      if (typeof transactionId === "string" && transactionId !== marker.transactionId) {
        throw new Error(`A foreign BO3 transaction marker was preserved at ${paths.markerTemp}.`);
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("A foreign BO3 transaction marker")) throw error;
    // Invalid/truncated JSON is an interrupted write owned by the valid fixed marker.
  }
  fs.unlinkSync(paths.markerTemp);
}

function writeTransactionMarker(paths: TransactionPaths, marker: TransactionMarker): void {
  if (fs.existsSync(paths.markerTemp)) {
    removeOwnedMarkerTemp(paths, marker);
  }
  if (fs.existsSync(paths.marker)) {
    const stat = fs.lstatSync(paths.marker);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink > 1) {
      throw new Error(`BO3 transaction marker is not safe to replace: ${paths.marker}.`);
    }
  }
  fs.writeFileSync(paths.markerTemp, `${JSON.stringify(marker, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  syncFile(paths.markerTemp);
  fs.renameSync(paths.markerTemp, paths.marker);
  syncDirectory(paths.parent);
}

function expectedTreeDirectories(): Set<string> {
  const directories = new Set<string>();
  // Derive directories from the full contract rather than a partial oldFiles manifest so an empty
  // app-owned zone directory is valid during repair and removable during cleanup.
  for (const relative of BLACK_OPS_3_KNOWN_RUNTIME_FILES) {
    const parts = relative.split("/");
    for (let length = 1; length < parts.length; length++) directories.add(parts.slice(0, length).join("/"));
  }
  return directories;
}

type TransactionTreeWalk = {
  /** Files whose size matched and whose content hash is still owed (requireHashes only). */
  hashChecks: { abs: string; file: TransactionFile }[];
  /** First expected file the walk did not find, when allowMissingFiles is off. */
  missing: string | null;
};

const transactionFileChanged = (rel: string): Error =>
  new Error(`BO3 transaction file changed and was preserved: ${rel}.`);

/**
 * Structural half of the tree assertion (shape, links, unexpected entries, sizes) — cheap metadata
 * work. Content hashes are returned for the caller to verify, so the install path can hash in the
 * worker while recovery keeps the sync form. Null when the root is absent and that is allowed.
 */
function walkTransactionTree(
  root: string,
  files: readonly TransactionFile[],
  options: TransactionTreeOptions,
): TransactionTreeWalk | null {
  if (!fs.existsSync(root)) {
    if (options.allowMissingRoot) return null;
    throw new Error(`BO3 transaction tree is missing: ${root}.`);
  }
  const rootStat = fs.lstatSync(root);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error(`BO3 transaction tree is not a normal directory: ${root}.`);
  }
  const expectedFiles = new Map(files.map((file) => [file.rel, file]));
  const expectedDirectories = expectedTreeDirectories();
  const found = new Set<string>();
  const hashChecks: TransactionTreeWalk["hashChecks"] = [];
  const visit = (current: string, prefix: string): void => {
    for (const name of fs.readdirSync(current)) {
      const abs = path.join(current, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      const stat = fs.lstatSync(abs);
      if (stat.isSymbolicLink()) throw new Error(`BO3 transaction tree contains a link: ${abs}.`);
      if (stat.isDirectory()) {
        if (!expectedDirectories.has(rel)) {
          throw new Error(`BO3 transaction tree contains an unexpected directory: ${rel}.`);
        }
        visit(abs, rel);
        continue;
      }
      const expected = expectedFiles.get(rel);
      if (!expected || !stat.isFile() || stat.nlink > 1) {
        throw new Error(`BO3 transaction tree contains an unexpected or unsafe file: ${rel}.`);
      }
      if (options.requireHashes) {
        if (stat.size !== expected.size) throw transactionFileChanged(rel);
        hashChecks.push({ abs, file: expected });
      }
      found.add(rel);
    }
  };
  visit(root, "");
  let missing: string | null = null;
  if (!options.allowMissingFiles) {
    for (const rel of expectedFiles.keys()) {
      if (!found.has(rel)) {
        missing = rel;
        break;
      }
    }
  }
  return { hashChecks, missing };
}

function assertTransactionTree(root: string, files: readonly TransactionFile[], options: TransactionTreeOptions): void {
  const walk = walkTransactionTree(root, files, options);
  if (!walk) return;
  for (const { abs, file } of walk.hashChecks) {
    if (sha256File(abs) !== file.sha256) throw transactionFileChanged(file.rel);
  }
  if (walk.missing) throw new Error(`BO3 transaction tree is missing ${walk.missing}.`);
}

/** `assertTransactionTree` for the live install path: same checks, content hashes in the worker. */
async function assertTransactionTreeAsync(
  root: string,
  files: readonly TransactionFile[],
  options: TransactionTreeOptions,
): Promise<void> {
  const walk = walkTransactionTree(root, files, options);
  if (!walk) return;
  const digests = await Promise.all(walk.hashChecks.map(({ abs }) => sha256FileAsync(abs)));
  for (const [index, { file }] of walk.hashChecks.entries()) {
    if (digests[index] !== file.sha256) throw transactionFileChanged(file.rel);
  }
  if (walk.missing) throw new Error(`BO3 transaction tree is missing ${walk.missing}.`);
}

function removeTransactionTree(root: string, files: readonly TransactionFile[], options: TransactionTreeOptions): void {
  if (!fs.existsSync(root)) return;
  assertTransactionTree(root, files, options);
  for (const file of [...files].sort((a, b) => b.rel.length - a.rel.length)) {
    const abs = path.join(root, ...file.rel.split("/"));
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  }
  for (const rel of [...expectedTreeDirectories()].sort((a, b) => b.length - a.length)) {
    const dir = path.join(root, ...rel.split("/"));
    if (fs.existsSync(dir)) fs.rmdirSync(dir);
  }
  fs.rmdirSync(root);
}

async function snapshotOwnedRuntime(
  active: string,
  allowedRoot: string,
  prior: Footprint,
  mutable: ReadonlyMap<string, MutableKind>,
  incoming: readonly TransactionFile[],
): Promise<TransactionFile[]> {
  const priorByRelative = new Map<string, FootprintFile>();
  for (const file of prior.files) {
    if (file.preexisted) throw new Error("The existing BO3 footprint does not exclusively own its runtime folder.");
    const validated = validateOwnedArchivePath(file.rel, false, allowedRoot);
    const relative = validated.payloadParts.join("/");
    if (!BLACK_OPS_3_KNOWN_RUNTIME_FILES.has(relative) || priorByRelative.has(relative)) {
      throw new Error("The existing BO3 footprint does not match a supported runtime layout.");
    }
    priorByRelative.set(relative, file);
  }
  if (!matchingRuntimeLayout(priorByRelative.keys())) {
    throw new Error("The existing BO3 footprint does not own every runtime file.");
  }
  // An update may change layout (English-only -> all languages), so the live tree may hold the prior
  // layout's files or, after an earlier install whose ledger went stale, the incoming layout's.
  const candidates = [...new Set([...priorByRelative.keys(), ...incoming.map((file) => file.rel)])].sort();
  const provisional = candidates.map((rel) => ({ rel, sha256: "0".repeat(64), size: 1 }));
  assertTransactionTree(active, provisional, {
    allowMissingRoot: false,
    allowMissingFiles: true,
    requireHashes: false,
  });
  const incomingByRelative = new Map(incoming.map((file) => [file.rel, file]));
  const snapshots: {
    file: TransactionFile;
    immutable: boolean;
    matchesPrior: boolean;
    matchesIncoming: boolean;
  }[] = [];
  for (const rel of candidates) {
    const abs = path.join(active, ...rel.split("/"));
    if (!fs.existsSync(abs)) continue;
    const stat = fs.lstatSync(abs);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink > 1) {
      throw new Error(`BO3 transaction tree contains an unexpected or unsafe file: ${rel}.`);
    }
    const digest = await sha256FileAsync(abs);
    const priorFile = priorByRelative.get(rel);
    const rootedKey = `${normalizeRel(allowedRoot)}/${rel}`.toLowerCase();
    const controlledMutable = mutable.has(rootedKey) && hasSafeMutableContent(abs, mutable.get(rootedKey)!);
    const target = incomingByRelative.get(rel);
    // A previous first-party install can leave the production ledger stale while the on-disk file
    // already equals the fully downloaded and validated target archive. Exact target bytes are as
    // strong an ownership proof as the prior ledger hash; this does not permit arbitrary changes.
    const matchesIncoming = target?.sha256 === digest && target.size === stat.size;
    if (digest !== priorFile?.sha256 && !controlledMutable && !matchesIncoming) {
      throw new Error(`Refusing to replace a modified BO3 mod file: ${normalizeRel(allowedRoot)}/${rel}`);
    }
    snapshots.push({
      file: { rel, sha256: digest, size: stat.size },
      immutable: !mutable.has(rootedKey),
      matchesPrior: digest === priorFile?.sha256,
      matchesIncoming,
    });
  }
  const immutable = snapshots.filter((snapshot) => snapshot.immutable);
  if (
    !immutable.every((snapshot) => snapshot.matchesPrior) &&
    !immutable.every((snapshot) => snapshot.matchesIncoming)
  ) {
    throw new Error("Refusing to replace a mixed-version BO3 mod tree.");
  }
  return snapshots.map((snapshot) => snapshot.file);
}

function restorePriorLedger(installPath: string, marker: TransactionMarker): void {
  if (marker.priorFootprint) {
    completeInstall(installPath, marker.gameId, marker.priorFootprint.files, marker.priorFootprint.runtime);
  } else {
    clearFootprint(installPath, marker.gameId);
  }
  if (marker.priorInstall) setInstall(marker.gameId, marker.priorInstall);
  else clearInstall(marker.gameId);
}

function removeMarkerFiles(paths: TransactionPaths, marker: TransactionMarker): void {
  removeOwnedMarkerTemp(paths, marker);
  if (fs.existsSync(paths.marker)) fs.unlinkSync(paths.marker);
  syncDirectory(paths.parent);
}

function finalizeCommittedTransaction(
  installPath: string,
  paths: TransactionPaths,
  marker: TransactionMarker,
  allowMissingActive = false,
): void {
  // Normal completion requires the exact new tree. Recovery may see files deleted after the
  // ledgers committed; it retires the obsolete backup/marker, then the continuing install repairs.
  assertTransactionTree(paths.active, marker.newFiles, {
    allowMissingRoot: allowMissingActive,
    allowMissingFiles: allowMissingActive,
    requireHashes: true,
  });
  if (fs.existsSync(paths.stage)) {
    removeTransactionTree(paths.stage, marker.newFiles, {
      allowMissingRoot: true,
      allowMissingFiles: true,
      requireHashes: false,
    });
  }
  if (fs.existsSync(paths.backup)) {
    removeTransactionTree(paths.backup, marker.oldFiles, {
      allowMissingRoot: true,
      allowMissingFiles: true,
      requireHashes: true,
    });
  }
  removeMarkerFiles(paths, marker);
  syncDirectory(path.resolve(installPath));
}

function rollbackIncompleteTransaction(installPath: string, paths: TransactionPaths, marker: TransactionMarker): void {
  if (fs.existsSync(paths.backup)) {
    assertTransactionTree(paths.backup, marker.oldFiles, {
      allowMissingRoot: false,
      allowMissingFiles: true,
      requireHashes: true,
    });
    if (fs.existsSync(paths.active)) {
      removeTransactionTree(paths.active, marker.newFiles, {
        allowMissingRoot: true,
        allowMissingFiles: true,
        requireHashes: true,
      });
    }
    fs.renameSync(paths.backup, paths.active);
    syncDirectory(paths.parent);
  } else if (marker.hadActive) {
    assertTransactionTree(paths.active, marker.oldFiles, {
      allowMissingRoot: true,
      allowMissingFiles: true,
      requireHashes: true,
    });
  } else if (fs.existsSync(paths.active)) {
    removeTransactionTree(paths.active, marker.newFiles, {
      allowMissingRoot: true,
      allowMissingFiles: true,
      requireHashes: true,
    });
  }
  if (fs.existsSync(paths.stage)) {
    removeTransactionTree(paths.stage, marker.newFiles, {
      allowMissingRoot: true,
      allowMissingFiles: true,
      requireHashes: false,
    });
  }
  restorePriorLedger(installPath, marker);
  removeMarkerFiles(paths, marker);
  pruneEmptyDirs(path.resolve(installPath), paths.parent);
}

function loadPendingTransaction(
  installPath: string,
  gameId: string,
  allowedRoot: string,
): { paths: TransactionPaths; marker: TransactionMarker } | null {
  const paths = getTransactionPaths(installPath, allowedRoot);
  if (!fs.existsSync(paths.marker) && fs.existsSync(paths.markerTemp)) {
    parseTransactionMarkerFile(paths.markerTemp, installPath, gameId, allowedRoot);
    fs.renameSync(paths.markerTemp, paths.marker);
    syncDirectory(paths.parent);
  }
  if (!fs.existsSync(paths.marker)) {
    if (fs.existsSync(paths.stage) || fs.existsSync(paths.backup)) {
      throw new Error(
        `An unowned BO3 transaction folder exists beside ${paths.active}; it was preserved instead of being deleted.`,
      );
    }
    return null;
  }
  const marker = parseTransactionMarkerFile(paths.marker, installPath, gameId, allowedRoot);
  removeOwnedMarkerTemp(paths, marker);
  return { paths, marker };
}

function recoverPendingTransaction(installPath: string, gameId: string, allowedRoot: string): void {
  const pending = loadPendingTransaction(installPath, gameId, allowedRoot);
  if (!pending) return;
  if (pending.marker.phase === "ledger-complete") {
    finalizeCommittedTransaction(installPath, pending.paths, pending.marker, true);
  } else {
    rollbackIncompleteTransaction(installPath, pending.paths, pending.marker);
  }
}

async function installArchive(
  installPath: string,
  zipUrl: string,
  allowedRoot: string,
  gameId: string,
  sourceHash: string,
  prior: Footprint | null,
  priorInstall: InstallRecord | null,
  mutable: ReadonlyMap<string, MutableKind>,
  expectedVersion: string | null,
  beforeCommit: () => Promise<void>,
): Promise<ArchiveInstallTransaction> {
  const installRoot = path.resolve(installPath);
  const paths = getTransactionPaths(installRoot, allowedRoot);
  const downloadRoot = fs.mkdtempSync(path.join(getEngineHost().tempDir(), "hms-cod-zombies-download-"));
  const tmpFile = path.join(downloadRoot, "mod.zip");
  let externalStage: string | null = null;
  let markerCreated = false;

  try {
    await downloadFile(zipUrl, tmpFile);
    // AdmZip stays: validateArchiveEntries' zip-slip/link/size/CRC policy is defined over its entry
    // model, so swapping extractors would mean re-proving that policy. Only the archive read and the
    // stage writes below are async; each entry's inflate (getData) still runs on the main loop.
    const zip = new AdmZip(await fs.promises.readFile(tmpFile));
    const planned = validateArchiveEntries(zip, allowedRoot);
    const layout = validateBlackOps3RuntimePaths(planned, allowedRoot);
    const files = planned.filter(({ entry }) => !entry.isDirectory);
    if (files.length === 0) throw new Error("BO3 mod archive contains no files.");

    // Fully decompress and validate away from the game tree first. The same-volume stage below is
    // created only after every ZIP path, size, CRC/decompression and runtime-policy check succeeds.
    externalStage = fs.mkdtempSync(path.join(getEngineHost().tempDir(), "hms-cod-zombies-stage-"));
    const payloadStage = path.join(externalStage, "payload");
    for (const item of files) {
      const data = item.entry.getData();
      if (data.length !== item.entry.header.size) {
        throw new Error(`BO3 mod archive entry size did not match its header: ${JSON.stringify(item.entry.entryName)}`);
      }
      const stagePath = path.resolve(payloadStage, ...item.payloadParts);
      if (!isWithin(payloadStage, stagePath, false)) throw new Error("BO3 staging path escaped its root.");
      fs.mkdirSync(path.dirname(stagePath), { recursive: true });
      await fs.promises.writeFile(stagePath, data);
      item.stagePath = stagePath;
    }
    validateBlackOps3StagedRuntime(files, layout, allowedRoot, expectedVersion);
    const newFiles: TransactionFile[] = await Promise.all(
      layout.map(async (rel) => {
        const abs = path.join(payloadStage, ...rel.split("/"));
        const [sha256, stat] = await Promise.all([sha256FileAsync(abs), fs.promises.stat(abs)]);
        return { rel, sha256, size: stat.size };
      }),
    );

    await beforeCommit();
    assertSafeExistingPath(installRoot, paths.parent, "directory");
    const rootParts = portablePathParts(allowedRoot, false);
    const existingOwnedRoot = findCaseInsensitiveDescendant(installRoot, rootParts);
    if (!prior && existingOwnedRoot) {
      throw new Error(
        `The BO3 mod folder already exists and is not owned by HypeMyStream: ${existingOwnedRoot}. Move or remove it before installing.`,
      );
    }
    if (prior && existingOwnedRoot && !pathsReferToSameLocation(existingOwnedRoot, paths.active)) {
      throw new Error("The existing BO3 mod folder does not match the managed install path.");
    }
    // The ledger can outlive the folder when a user, antivirus, or an older app build removes the
    // whole managed root. Nothing remains to preserve in that case, so reinstall as a fresh owned
    // tree. A present root takes the strict shape/hash path below: missing owned files are repaired,
    // while foreign or modified content is preserved and rejected.
    const effectivePrior = prior && existingOwnedRoot ? prior : null;
    if (fs.existsSync(paths.stage) || fs.existsSync(paths.backup) || fs.existsSync(paths.marker)) {
      throw new Error("A BO3 install transaction is already pending; recovery must complete before another install.");
    }
    if (fs.existsSync(paths.markerTemp)) {
      throw new Error(
        `A BO3 transaction marker was preserved at ${paths.markerTemp}; recovery could not prove ownership.`,
      );
    }
    const oldFiles = effectivePrior
      ? await snapshotOwnedRuntime(paths.active, allowedRoot, effectivePrior, mutable, newFiles)
      : [];
    const marker: TransactionMarker = {
      schema: 1,
      transactionId: randomUUID(),
      gameId,
      allowedRoot: normalizeRel(allowedRoot),
      sourceHash,
      expectedVersion,
      phase: "preparing",
      hadActive: effectivePrior !== null,
      createdAt: new Date().toISOString(),
      priorFootprint: effectivePrior,
      priorInstall,
      newFiles,
      oldFiles,
    };

    ensureSafeDirectory(installRoot, paths.parent, []);
    writeTransactionMarker(paths, marker);
    markerCreated = true;
    maybeSimulatePowerLoss("after-marker-prepared");
    beginInstall(installPath, gameId, undefined, effectivePrior?.files);

    fs.mkdirSync(paths.stage);
    for (const file of newFiles) {
      const source = path.join(payloadStage, ...file.rel.split("/"));
      const destination = path.join(paths.stage, ...file.rel.split("/"));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      // Same order as before — copy, flush, verify — per file, so a fault stops at the first file.
      await fs.promises.copyFile(source, destination);
      await syncFileAsync(destination);
      const staged = await fs.promises.stat(destination);
      if (staged.size !== file.size || (await sha256FileAsync(destination)) !== file.sha256) {
        throw new Error(`BO3 same-volume stage verification failed for ${file.rel}.`);
      }
    }
    syncDirectory(paths.stage);
    marker.phase = "staged";
    writeTransactionMarker(paths, marker);
    maybeSimulatePowerLoss("after-stage-ready");

    if (marker.hadActive) {
      await assertTransactionTreeAsync(paths.active, marker.oldFiles, {
        allowMissingRoot: false,
        allowMissingFiles: true,
        requireHashes: true,
      });
      fs.renameSync(paths.active, paths.backup);
      syncDirectory(paths.parent);
      await assertTransactionTreeAsync(paths.backup, marker.oldFiles, {
        allowMissingRoot: false,
        allowMissingFiles: true,
        requireHashes: true,
      });
    }
    marker.phase = "backup-swapped";
    writeTransactionMarker(paths, marker);
    maybeSimulatePowerLoss("after-backup-swap");

    fs.renameSync(paths.stage, paths.active);
    syncDirectory(paths.parent);
    marker.phase = "active-swapped";
    writeTransactionMarker(paths, marker);
    maybeSimulatePowerLoss("after-active-swap");

    let settled = false;
    return {
      rels: newFiles.map((file) => `${normalizeRel(allowedRoot)}/${file.rel}`),
      commit() {
        if (settled) return;
        marker.phase = "ledger-complete";
        writeTransactionMarker(paths, marker);
        maybeSimulatePowerLoss("after-ledger-complete");
      },
      finalize() {
        if (settled) return;
        settled = true;
        try {
          finalizeCommittedTransaction(installPath, paths, marker);
        } catch (error) {
          // The new runtime + ledgers are already committed. Preserve the marker/backup for the
          // next install to finish, rather than falsely rolling a successful install backward.
          console.error("[call-of-duty-zombies] committed transaction cleanup deferred:", error);
        }
      },
      rollback() {
        if (settled) return;
        settled = true;
        recoverPendingTransaction(installPath, gameId, allowedRoot);
      },
    };
  } catch (error) {
    if (!isSimulatedPowerLoss(error) && markerCreated) recoverPendingTransaction(installPath, gameId, allowedRoot);
    throw error;
  } finally {
    try {
      fs.rmSync(downloadRoot, { recursive: true, force: true });
    } catch {
      // Best-effort temporary-file cleanup outside the game tree.
    }
    if (externalStage) {
      try {
        fs.rmSync(externalStage, { recursive: true, force: true });
      } catch {
        // Best-effort temporary-file cleanup outside the game tree.
      }
    }
  }
}

function removeMutableOwnedFile(
  file: FootprintFile,
  installPath: string,
  kind: MutableKind,
): "absent" | "removed" | "skipped" | "failed" {
  const rel = normalizeRel(file.rel);
  const abs = path.join(installPath, ...normalizeRel(rel).split("/"));
  if (!fs.existsSync(abs)) return "absent";
  try {
    const stat = fs.lstatSync(abs);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink > 1) return "skipped";
    // Untouched shipped templates are removed by their ledger hash. The two strict grammars cover
    // the expected rewrites performed by our transport/launcher and nothing else.
    if (hashFile(abs) !== file.sha256 && !hasSafeMutableContent(abs, kind)) return "skipped";
    fs.unlinkSync(abs);
    pruneEmptyDirs(installPath, path.dirname(abs));
    return "removed";
  } catch {
    return "failed";
  }
}

function cleanManagedHotkey(installPath: string): void {
  for (const fileName of ["bindings_0.cfg", "bindings_1.cfg"]) {
    const binding = path.join(installPath, "players", fileName);
    const ownershipMarker = `${binding}.hypemystream-backup`;
    if (!fs.existsSync(binding) || !fs.existsSync(ownershipMarker)) continue;
    try {
      const bindingStat = fs.lstatSync(binding);
      const backupStat = fs.lstatSync(ownershipMarker);
      if (
        bindingStat.isSymbolicLink() ||
        backupStat.isSymbolicLink() ||
        !bindingStat.isFile() ||
        !backupStat.isFile() ||
        bindingStat.nlink > 1 ||
        backupStat.nlink > 1
      ) {
        continue;
      }
      const current = fs.readFileSync(binding, "utf8");
      const backup = fs.readFileSync(ownershipMarker, "utf8");
      const managedLine = /^bind F8 "exec hms_event\.cfg"\r?$(?:\r?\n)?/gm;
      const withoutManagedLine = current.replace(managedLine, "");
      if (withoutManagedLine === current) continue;
      const comparable = (value: string): string => value.replace(/\r\n/g, "\n").replace(/\n+$/, "");
      if (comparable(withoutManagedLine) === comparable(backup)) {
        // The helper was the only material change: restore the user's original bytes, including
        // BOM, line endings, and trailing-newline shape.
        fs.copyFileSync(ownershipMarker, binding);
      } else if (withoutManagedLine !== current) {
        // The streamer edited other bindings after install. Preserve those edits and remove only
        // our exact command; never roll their whole file back to the older snapshot.
        fs.writeFileSync(binding, withoutManagedLine, "utf8");
      }
      fs.unlinkSync(ownershipMarker);
    } catch {
      // Binding cleanup is conservative and must never block removal of our mod folder.
    }
  }
}

const descriptor: EngineDescriptor = {
  engine: "call_of_duty_zombies",
  transport: { kind: "game-inbox", protocol: "cod-zombies-v2" },
};

export const callOfDutyZombiesHandler: EngineHandler = {
  descriptor,

  isUnsupportedStoreCopy(installPath): boolean {
    return isMicrosoftStoreBlackOps3(installPath);
  },

  validateInstallPath(installPath, game): string | null {
    try {
      assertBlackOps3GameRoot(installPath, game);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  },

  async detect(game): Promise<EngineInstallation[]> {
    const cfg = cfgOf(game);
    if (!game.steamAppId) return [];
    const installPath = await findSteamGameInstallPath(game.steamAppId);
    if (!installPath) return [];
    try {
      await assertBlackOps3GameRootAsync(installPath, game);
    } catch {
      return [];
    }
    const root = modRoot(installPath, game);
    const installed = await hasRuntimeFiles(root);
    return [
      {
        gameId: game.id,
        path: installPath,
        label: "Steam",
        details: [cfg.exeName, installed ? "HypeMyStream mod installed" : "HypeMyStream mod not installed"],
      },
    ];
  },

  async inspect(installPath: string, game): Promise<InstallState> {
    await assertBlackOps3GameRootAsync(installPath, game);
    const root = modRoot(installPath, game);
    const [installed, installedVersion] = await Promise.all([hasRuntimeFiles(root), readInstalledVersion(root)]);
    return {
      installed,
      runtimePresent: true,
      runtimeManagedByUs: false,
      installedVersion,
    };
  },

  async installMod(installPath: string, game): Promise<InstallResult> {
    const cfg = cfgOf(game);
    assertBlackOps3GameRoot(installPath, game);
    await assertBlackOps3NotRunning(installPath);
    recoverPendingTransaction(installPath, game.id, cfg.install.path);
    const expectedVersion = expectedRuntimeVersion(game);
    let devModUrl: string | null = null;
    if (getEngineHost().isDev && process.env.HMS_DEV_MOD_BASE_URL) {
      const slug = game.modSlug ?? (await getEngineHost().devManifestSlug?.(game.id));
      if (slug) devModUrl = `${process.env.HMS_DEV_MOD_BASE_URL.replace(/\/$/, "")}/${encodeURIComponent(slug)}.zip`;
    }
    if (!devModUrl && !game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);

    const prior = validateFootprint(getFootprint(installPath, game.id), cfg.install.path);
    const priorInstall = getInstall(game.id);
    const mutable = mutableKinds(cfg.transport.eventFile, cfg.install.path);
    const zipUrl = devModUrl ?? (await resolveModDownloadUrl(game));
    const sourceHash = hashSourceUrl(devModUrl ?? game.modFileUrl!);
    let extracted: ArchiveInstallTransaction | null = null;
    try {
      extracted = await installArchive(
        installPath,
        zipUrl,
        cfg.install.path,
        game.id,
        sourceHash,
        prior,
        priorInstall,
        mutable,
        expectedVersion,
        () => assertBlackOps3NotRunning(installPath),
      );
      const files = (await buildFootprintFilesAsync(installPath, extracted.rels)).map((file) => {
        const kind = mutable.get(normalizeRel(file.rel).toLowerCase());
        return kind
          ? {
              ...file,
              mutablePolicy:
                kind === "event" ? ("bo3-event-envelope-v2" as const) : ("bo3-launch-settings-v1" as const),
            }
          : file;
      });
      if (files.length !== extracted.rels.length) {
        throw new Error("The BO3 mod files could not all be verified after installation; no changes were kept.");
      }
      completeInstall(installPath, game.id, files);
      maybeSimulatePowerLoss("after-footprint-ledger");
      setInstall(game.id, { path: installPath, sourceHash });
      maybeSimulatePowerLoss("after-install-ledger");
      extracted.commit();
      extracted.finalize();
      return { success: true, filesWritten: files.length, reaped: 0, reapFailed: 0 };
    } catch (error) {
      if (!isSimulatedPowerLoss(error)) {
        if (extracted) extracted.rollback();
        else recoverPendingTransaction(installPath, game.id, cfg.install.path);
      }
      throw error;
    }
  },

  async uninstall(installPath: string, game) {
    const cfg = cfgOf(game);
    await assertBlackOps3NotRunning(installPath);
    recoverPendingTransaction(installPath, game.id, cfg.install.path);
    const footprint = getFootprint(installPath, game.id);
    if (!footprint) {
      clearInstall(game.id);
      cleanManagedHotkey(installPath);
      return { removed: [], failed: [] };
    }

    const safeFiles = safeFootprintFiles(footprint, cfg.install.path);
    const mutable = mutableKinds(cfg.transport.eventFile, cfg.install.path);
    const removed: string[] = [];
    const failed: string[] = [];
    const regularFiles: FootprintFile[] = [];
    for (const file of safeFiles) {
      const rel = normalizeRel(file.rel);
      const kind = mutable.get(rel.toLowerCase());
      if (!file.preexisted && kind) {
        const result = removeMutableOwnedFile(file, installPath, kind);
        if (result === "removed") removed.push(file.rel);
        else if (result === "failed") failed.push(file.rel);
      } else {
        regularFiles.push(file);
      }
    }

    const result = await removeOwnedFilesAsync(installPath, { ...footprint, files: regularFiles });
    removed.push(...result.removed);
    failed.push(...result.failed);
    if (failed.length > 0) {
      const failedSet = new Set(failed.map(normalizeRel));
      completeInstall(
        installPath,
        game.id,
        footprint.files.filter((file) => failedSet.has(normalizeRel(file.rel))),
        footprint.runtime,
      );
    } else {
      clearFootprint(installPath, game.id);
      clearInstall(game.id);
      cleanManagedHotkey(installPath);
    }
    return { removed, failed };
  },

  async launch(installPath: string, game) {
    if (process.platform !== "win32")
      throw new Error("Call of Duty Zombies launch is currently supported on Windows only.");
    const cfg = cfgOf(game);
    assertBlackOps3GameRoot(installPath, game);
    const steamRoot = await findSteamInstallDir();
    if (!steamRoot) throw new Error("Steam could not be located.");
    const script = runtimeResource("launch-black-ops-3.ps1");
    await execFileAsync(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        script,
        "-GameRoot",
        installPath,
        "-SteamPath",
        path.join(steamRoot, "steam.exe"),
        "-SteamAppId",
        game.steamAppId ?? "311210",
      ],
      { windowsHide: true, timeout: 15_000 },
    );
    return { success: true };
  },

  async openFolder(installPath: string, game): Promise<void> {
    const result = await getEngineHost().openPath(modRoot(installPath, game));
    if (result) throw new Error(result);
  },
};

/** Narrow test hooks for adversarial archive paths and platform-specific filesystem semantics. */
export const callOfDutyZombiesInstallerTest = {
  pathsReferToSameLocation,
  validateArchivePath: validateOwnedArchivePath,
  interruptAt(point: CrashPoint | null): void {
    simulatedCrashPoint = point;
  },
};
