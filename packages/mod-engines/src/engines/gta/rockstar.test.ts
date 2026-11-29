import { promises as fsp, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { GtaVEdition } from "@hms/game-manifest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GTA_V_EDITION_GUARDS,
  findRockstarGtaInstallPath,
  gtaVEditionOfInstallPath,
  gtaVEditionOfInstallPathAsync,
  isGtaVEditionInstallPath,
  parseRockstarHostHints,
  rockstarGtaVEditionOptions,
  rockstarLibraryRoots,
} from "./rockstar";

let root: string;
let programData: string;
let settingsPath: string;
/** Registry values the fake reader returns; tests never read the host machine's registry. */
let registry: string[];
/** Fallback library roots; empty by default so tests never see the host machine's real games. */
let libraryRoots: string[];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "rockstar-gta-detect-"));
  programData = join(root, "ProgramData");
  settingsPath = join(programData, "Rockstar Games", "Launcher", "settings.json");
  mkdirSync(join(programData, "Rockstar Games", "Launcher"), { recursive: true });
  registry = [];
  libraryRoots = [];
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function detectEdition(edition: GtaVEdition): Promise<string | null> {
  return findRockstarGtaInstallPath({
    platform: "win32",
    programData,
    registryInstallPaths: async () => registry,
    libraryRoots,
    ...rockstarGtaVEditionOptions(edition),
  });
}

function detect(): Promise<string | null> {
  return detectEdition("legacy");
}

function detectSanAndreas(): Promise<string | null> {
  return findRockstarGtaInstallPath({
    platform: "win32",
    programData,
    registryInstallPaths: async () => registry,
    libraryRoots,
    markerPaths: ["PlayGTASanAndreas.exe", "Gameface/Binaries/Win64/SanAndreas.exe"],
  });
}

function makeLegacy(dir: string): string {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "GTA5.exe"), "");
  writeFileSync(join(dir, "PlayGTAV.exe"), "");
  return dir;
}

/** The real Enhanced layout: PlayGTAV.exe + GTA5_Enhanced.exe (+ its BattlEye twin), never GTA5.exe. */
function makeEnhanced(dir: string): string {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "GTA5_Enhanced.exe"), "");
  writeFileSync(join(dir, "GTA5_Enhanced_BE.exe"), "");
  writeFileSync(join(dir, "PlayGTAV.exe"), "");
  return dir;
}

describe("GTA V edition identification", () => {
  it("classifies each edition by its executable, sync and async alike", async () => {
    const legacy = makeLegacy(join(root, "Grand Theft Auto V"));
    const enhanced = makeEnhanced(join(root, "Grand Theft Auto V Enhanced"));
    expect(gtaVEditionOfInstallPath(legacy)).toBe("legacy");
    expect(gtaVEditionOfInstallPath(enhanced)).toBe("enhanced");
    expect(await gtaVEditionOfInstallPathAsync(legacy)).toBe("legacy");
    expect(await gtaVEditionOfInstallPathAsync(enhanced)).toBe("enhanced");
    expect(isGtaVEditionInstallPath(legacy, "legacy")).toBe(true);
    expect(isGtaVEditionInstallPath(legacy, "enhanced")).toBe(false);
    expect(isGtaVEditionInstallPath(enhanced, "enhanced")).toBe(true);
    expect(isGtaVEditionInstallPath(enhanced, "legacy")).toBe(false);
  });

  it("treats no exe, both exes, or an exe contradicting the folder name as no edition", async () => {
    const empty = join(root, "Grand Theft Auto V Legacy");
    mkdirSync(empty, { recursive: true });
    writeFileSync(join(empty, "PlayGTAV.exe"), "");
    const merged = makeEnhanced(makeLegacy(join(root, "GTA V merged")));
    const legacyExeInEnhancedFolder = makeLegacy(join(root, "Grand Theft Auto V Enhanced"));
    const enhancedExeInLegacyFolder = makeEnhanced(join(root, "D", "Grand Theft Auto V Legacy"));
    for (const dir of [empty, merged, legacyExeInEnhancedFolder, enhancedExeInLegacyFolder]) {
      expect(gtaVEditionOfInstallPath(dir)).toBeNull();
      expect(await gtaVEditionOfInstallPathAsync(dir)).toBeNull();
      expect(await GTA_V_EDITION_GUARDS.legacy(dir)).toBe(false);
      expect(await GTA_V_EDITION_GUARDS.enhanced(dir)).toBe(false);
    }
  });

  it("gives each edition its own marker exe and a stable guard (so the settings memo is reused)", () => {
    expect(rockstarGtaVEditionOptions("legacy")).toEqual({
      markerPaths: ["GTA5.exe"],
      acceptInstallDir: GTA_V_EDITION_GUARDS.legacy,
    });
    expect(rockstarGtaVEditionOptions("enhanced")).toEqual({
      markerPaths: ["GTA5_Enhanced.exe"],
      acceptInstallDir: GTA_V_EDITION_GUARDS.enhanced,
    });
    expect(rockstarGtaVEditionOptions("enhanced").acceptInstallDir).toBe(
      rockstarGtaVEditionOptions("enhanced").acceptInstallDir,
    );
  });
});

describe("findRockstarGtaInstallPath — GTA V Enhanced", () => {
  it("finds Enhanced from its `GTAV Enhanced` InstallFolder and Legacy from `Grand Theft Auto V`", async () => {
    // Registry order as the launcher enumerates subkeys: `Grand Theft Auto V` (Legacy) first.
    const legacyDir = makeLegacy(join(root, "Rockstar Games", "Grand Theft Auto V Legacy"));
    const enhancedDir = makeEnhanced(join(root, "Rockstar Games", "Grand Theft Auto V Enhanced"));
    registry = [legacyDir, enhancedDir];

    expect(await detectEdition("enhanced")).toBe(enhancedDir);
    expect(await detectEdition("legacy")).toBe(legacyDir);
  });

  it("finds Enhanced from an Uninstall InstallLocation when no Rockstar subkey names it", async () => {
    rmSync(join(programData, "Rockstar Games"), { recursive: true, force: true });
    const enhancedDir = makeEnhanced(join(root, "E", "Grand Theft Auto V Enhanced"));
    registry = [join(root, "Rockstar Games", "Launcher"), enhancedDir];

    expect(await detectEdition("enhanced")).toBe(enhancedDir);
    expect(await detectEdition("legacy")).toBeNull();
  });

  it("never offers a Legacy copy to the Enhanced SKU", async () => {
    registry = [makeLegacy(join(root, "Grand Theft Auto V Legacy"))];
    libraryRoots = [join(root, "Rockstar Games")];
    expect(await detectEdition("enhanced")).toBeNull();
  });

  it("resolves the Enhanced title folder from a shared library root in settings.json", async () => {
    const rockstarRoot = join(root, "Rockstar Games");
    const legacyDir = makeLegacy(join(rockstarRoot, "A Grand Theft Auto V Legacy"));
    const enhancedDir = makeEnhanced(join(rockstarRoot, "Z Grand Theft Auto V Enhanced"));
    writeFileSync(settingsPath, JSON.stringify({ installFolder: rockstarRoot }));

    expect(await detectEdition("enhanced")).toBe(enhancedDir);
    expect(await detectEdition("legacy")).toBe(legacyDir);
  });

  it("finds an unregistered launcher-installed Enhanced copy by folder scan", async () => {
    const libraryRoot = join(root, "D", "Games");
    const enhancedDir = makeEnhanced(join(libraryRoot, "Grand Theft Auto V Enhanced"));
    writeFileSync(join(enhancedDir, "uninstall.exe"), "");
    libraryRoots = [libraryRoot];

    expect(await detectEdition("enhanced")).toBe(enhancedDir);
    expect(await detectEdition("legacy")).toBeNull();
  });
});

describe("findRockstarGtaInstallPath — registry (current Rockstar Games Launcher)", () => {
  it("finds the Legacy install from InstallFolder with no settings.json at all", async () => {
    // Current launchers write only encrypted titles.dat — no settings.json.
    rmSync(join(programData, "Rockstar Games"), { recursive: true, force: true });
    const legacyDir = makeLegacy(join(root, "Rockstar Games", "Grand Theft Auto V Legacy"));
    registry = [join(root, "Rockstar Games", "Launcher"), legacyDir];

    expect(await detect()).toBe(legacyDir);
  });

  // A backslash is a path separator only on Windows; elsewhere it is part of the folder name.
  it.runIf(process.platform === "win32")("accepts a trailing-separator registry value", async () => {
    const legacyDir = makeLegacy(join(root, "GTAV Legacy"));
    registry = [`${legacyDir}\\`];

    const found = await detect();
    expect(found && resolve(found)).toBe(legacyDir);
  });

  it("skips an Enhanced registry entry and keeps looking for Legacy", async () => {
    const enhancedDir = makeEnhanced(join(root, "Grand Theft Auto V Enhanced"));
    writeFileSync(join(enhancedDir, "GTA5.exe"), "");
    const legacyDir = makeLegacy(join(root, "D", "Games", "Grand Theft Auto V Legacy"));
    registry = [enhancedDir, legacyDir];

    expect(await detect()).toBe(legacyDir);
  });

  it("prefers the registry over a stale settings.json path", async () => {
    const stale = makeLegacy(join(root, "Old GTA"));
    const current = makeLegacy(join(root, "Current GTA"));
    writeFileSync(settingsPath, JSON.stringify({ location: stale }));
    registry = [current];

    expect(await detect()).toBe(current);
  });

  it("does not offer a registered GTA V folder for San Andreas", async () => {
    registry = [makeLegacy(join(root, "Grand Theft Auto V Legacy"))];
    expect(await detectSanAndreas()).toBeNull();
  });
});

describe("findRockstarGtaInstallPath — folder scan (unregistered copy, e.g. on D:)", () => {
  function makeRockstarLegacy(dir: string): string {
    makeLegacy(dir);
    writeFileSync(join(dir, "uninstall.exe"), "");
    writeFileSync(join(dir, "index.bin"), "");
    return dir;
  }

  it("finds a launcher-installed copy under a library root when nothing is registered", async () => {
    const libraryRoot = join(root, "D", "Games");
    const legacyDir = makeRockstarLegacy(join(libraryRoot, "Grand Theft Auto V Legacy"));
    libraryRoots = [libraryRoot];

    expect(await detect()).toBe(legacyDir);
  });

  it("never labels a Steam copy found by the scan as Rockstar", async () => {
    const libraryRoot = join(root, "D", "Games");
    const steamCopy = makeRockstarLegacy(join(libraryRoot, "Grand Theft Auto V"));
    writeFileSync(join(steamCopy, "steam_api64.dll"), "");
    libraryRoots = [libraryRoot];

    expect(await detect()).toBeNull();
  });

  it("ignores a scanned folder with no Rockstar installer footprint", async () => {
    const libraryRoot = join(root, "D", "Games");
    makeLegacy(join(libraryRoot, "GTA V copy"));
    libraryRoots = [libraryRoot];

    expect(await detect()).toBeNull();
  });

  it("does not require the installer footprint for a registry hit", async () => {
    registry = [makeLegacy(join(root, "Registered GTA"))];
    expect(await detect()).toBe(join(root, "Registered GTA"));
  });
});

describe("rockstarLibraryRoots", () => {
  it("covers Program Files and the usual library folders on every fixed drive, without duplicates", () => {
    const roots = rockstarLibraryRoots(["C:\\", "D:\\"], {
      ProgramFiles: "C:\\Program Files",
      "ProgramFiles(x86)": "C:\\Program Files (x86)",
    });
    expect(roots).toEqual([
      "C:\\Program Files\\Rockstar Games",
      "C:\\Program Files (x86)\\Rockstar Games",
      "C:\\Rockstar Games",
      "C:\\Games\\Rockstar Games",
      "C:\\Games",
      "C:\\",
      "D:\\Program Files\\Rockstar Games",
      "D:\\Program Files (x86)\\Rockstar Games",
      "D:\\Rockstar Games",
      "D:\\Games\\Rockstar Games",
      "D:\\Games",
      "D:\\",
    ]);
  });
});

describe("parseRockstarHostHints", () => {
  it("parses paths and fixed drives, dedupes case/separator variants and drops non-paths", () => {
    expect(
      parseRockstarHostHints(
        JSON.stringify({
          paths: [
            "C:\\Program Files\\Rockstar Games\\Grand Theft Auto V Legacy",
            "c:\\program files\\rockstar games\\grand theft auto v legacy\\",
            '"D:\\Jeux vidéo\\GTA V"',
            "relative\\path",
            "",
          ],
          drives: ["C:\\", "D:\\", "\\\\server\\share\\", "nonsense"],
        }),
      ),
    ).toEqual({
      installPaths: ["C:\\Program Files\\Rockstar Games\\Grand Theft Auto V Legacy", "D:\\Jeux vidéo\\GTA V"],
      fixedDrives: ["C:\\", "D:\\"],
    });
  });

  it("treats empty, scalar and malformed output safely", () => {
    const empty = { installPaths: [], fixedDrives: [] };
    expect(parseRockstarHostHints("")).toEqual(empty);
    expect(parseRockstarHostHints("null")).toEqual(empty);
    expect(parseRockstarHostHints("not json")).toEqual(empty);
    expect(parseRockstarHostHints(JSON.stringify({ paths: "C:\\Games\\GTA", drives: "E:\\" }))).toEqual({
      installPaths: ["C:\\Games\\GTA"],
      fixedDrives: ["E:\\"],
    });
  });
});

describe("findRockstarGtaInstallPath", () => {
  it("finds a nested Legacy install without depending on Rockstar's property names", async () => {
    const gtaDir = join(root, "Grand Theft Auto V");
    mkdirSync(gtaDir, { recursive: true });
    writeFileSync(join(gtaDir, "GTA5.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ library: { installedTitles: [{ location: gtaDir }] } }));

    expect(await detect()).toBe(gtaDir);
  });

  it("accepts a settings value that points directly at GTA5.exe", async () => {
    const gtaDir = join(root, "GTAV");
    const executable = join(gtaDir, "GTA5.exe");
    mkdirSync(gtaDir, { recursive: true });
    writeFileSync(executable, "");
    writeFileSync(settingsPath, JSON.stringify({ executable }));

    expect(await detect()).toBe(gtaDir);
  });

  it("resolves the title folder when Rockstar records only its shared library root", async () => {
    const rockstarRoot = join(root, "Rockstar Games");
    const gtaDir = join(rockstarRoot, "Grand Theft Auto V");
    mkdirSync(gtaDir, { recursive: true });
    writeFileSync(join(gtaDir, "GTA5.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ installFolder: rockstarRoot }));

    expect(await detect()).toBe(gtaDir);
  });

  it("ignores Enhanced-only installs", async () => {
    const enhancedDir = join(root, "Grand Theft Auto V Enhanced");
    mkdirSync(enhancedDir, { recursive: true });
    writeFileSync(join(enhancedDir, "GTA5_Enhanced.exe"), "");
    writeFileSync(join(enhancedDir, "PlayGTAV.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ installFolder: enhancedDir }));

    expect(await detect()).toBeNull();
  });

  it("selects Legacy when Rockstar's library contains both Legacy and Enhanced", async () => {
    const rockstarRoot = join(root, "Rockstar Games");
    const enhancedDir = join(rockstarRoot, "A Grand Theft Auto V Enhanced");
    const legacyDir = join(rockstarRoot, "Z Grand Theft Auto V Legacy");
    mkdirSync(enhancedDir, { recursive: true });
    mkdirSync(legacyDir, { recursive: true });
    writeFileSync(join(enhancedDir, "GTA5.exe"), "");
    writeFileSync(join(enhancedDir, "GTA5_Enhanced.exe"), "");
    writeFileSync(join(legacyDir, "GTA5.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ installFolder: rockstarRoot }));

    expect(await detect()).toBe(legacyDir);
  });

  it("finds San Andreas Definitive Edition by its nested game executable", async () => {
    const gtaDir = join(root, "Grand Theft Auto San Andreas");
    const executable = join(gtaDir, "Gameface", "Binaries", "Win64", "SanAndreas.exe");
    mkdirSync(join(gtaDir, "Gameface", "Binaries", "Win64"), { recursive: true });
    writeFileSync(executable, "");
    writeFileSync(settingsPath, JSON.stringify({ installedTitles: [{ executable }] }));

    expect(await detectSanAndreas()).toBe(gtaDir);
  });

  it("finds San Andreas from its launcher bootstrap and ignores another GTA title", async () => {
    const gtaVDir = join(root, "Grand Theft Auto V");
    const sanAndreasDir = join(root, "Grand Theft Auto San Andreas");
    mkdirSync(gtaVDir, { recursive: true });
    mkdirSync(sanAndreasDir, { recursive: true });
    writeFileSync(join(gtaVDir, "GTA5.exe"), "");
    writeFileSync(join(sanAndreasDir, "PlayGTASanAndreas.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ installs: [gtaVDir, sanAndreasDir] }));

    expect(await detectSanAndreas()).toBe(sanAndreasDir);
  });

  it("returns null for missing, malformed, and non-Windows launcher settings", async () => {
    expect(await detect()).toBeNull();

    writeFileSync(settingsPath, "{not-json");
    expect(await detect()).toBeNull();
    expect(
      await findRockstarGtaInstallPath({ platform: "linux", programData, registryInstallPaths: async () => registry }),
    ).toBeNull();
  });
});

describe("findRockstarGtaInstallPath memo", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reuses the walk while settings.json is unchanged and re-walks when it changes", async () => {
    const gtaDir = join(root, "Grand Theft Auto V");
    mkdirSync(gtaDir, { recursive: true });
    writeFileSync(join(gtaDir, "GTA5.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ location: gtaDir }));
    const readFile = vi.spyOn(fsp, "readFile");

    expect(await detect()).toBe(gtaDir);
    expect(await detect()).toBe(gtaDir);
    expect(readFile).toHaveBeenCalledTimes(1);

    const movedDir = join(root, "GTA Moved");
    mkdirSync(movedDir, { recursive: true });
    writeFileSync(join(movedDir, "GTA5.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ location: movedDir, pad: "changed" }));
    utimesSync(settingsPath, new Date(), new Date(Date.now() + 5000));
    expect(await detect()).toBe(movedDir);
    expect(readFile).toHaveBeenCalledTimes(2);
  });

  it("does not serve a cached install whose marker has since disappeared", async () => {
    const gtaDir = join(root, "Grand Theft Auto V");
    mkdirSync(gtaDir, { recursive: true });
    writeFileSync(join(gtaDir, "GTA5.exe"), "");
    writeFileSync(settingsPath, JSON.stringify({ location: gtaDir }));
    expect(await detect()).toBe(gtaDir);

    rmSync(join(gtaDir, "GTA5.exe"));
    expect(await detect()).toBeNull();
  });

  it("never probes non-absolute settings strings", async () => {
    writeFileSync(settingsPath, JSON.stringify({ version: "1.0.2", relative: "Grand Theft Auto V" }));
    const readdir = vi.spyOn(fsp, "readdir");
    expect(await detect()).toBeNull();
    expect(readdir).not.toHaveBeenCalled();
  });
});
