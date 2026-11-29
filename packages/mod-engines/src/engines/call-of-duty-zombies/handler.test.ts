import * as fs from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { Readable } from "node:stream";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let userDataDir: string;
let gameDir: string;

const fsFault = vi.hoisted(() => ({
  gameRoot: "",
  failOnGameWrite: 0,
  gameWrites: 0,
  failStageSwap: false,
  mutateActiveAfterStageCopies: false,
  deleteActiveAfterStageCopies: false,
  createActiveAfterStageCopies: false,
  stageCopies: 0,
  activeFileToMutate: "",
  activeFileToDelete: "",
  activeFileToCreate: "",
}));

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  const beforeGameCopy = (destination: fs.PathLike): void => {
    if (
      fsFault.failOnGameWrite > 0 &&
      String(destination).startsWith(fsFault.gameRoot) &&
      ++fsFault.gameWrites === fsFault.failOnGameWrite
    ) {
      throw new Error("simulated disk failure");
    }
  };
  const afterGameCopy = (destination: fs.PathLike): void => {
    const hasActiveRace =
      fsFault.mutateActiveAfterStageCopies ||
      fsFault.deleteActiveAfterStageCopies ||
      fsFault.createActiveAfterStageCopies;
    if (hasActiveRace && String(destination).includes(".hypemystream.hms-stage") && ++fsFault.stageCopies === 8) {
      if (fsFault.mutateActiveAfterStageCopies) {
        fsFault.mutateActiveAfterStageCopies = false;
        actual.writeFileSync(fsFault.activeFileToMutate, "concurrent-user-edit");
      } else if (fsFault.deleteActiveAfterStageCopies) {
        fsFault.deleteActiveAfterStageCopies = false;
        actual.unlinkSync(fsFault.activeFileToDelete);
      } else {
        fsFault.createActiveAfterStageCopies = false;
        actual.writeFileSync(fsFault.activeFileToCreate, "concurrent-user-file");
      }
    }
  };
  return {
    ...actual,
    copyFileSync(source: fs.PathLike, destination: fs.PathLike, mode?: number) {
      beforeGameCopy(destination);
      if (mode == null) actual.copyFileSync(source, destination);
      else actual.copyFileSync(source, destination, mode);
      afterGameCopy(destination);
    },
    // The install stage copies through fs.promises; inject the same faults there.
    promises: {
      ...actual.promises,
      async copyFile(source: fs.PathLike, destination: fs.PathLike, mode?: number) {
        beforeGameCopy(destination);
        await actual.promises.copyFile(source, destination, mode);
        afterGameCopy(destination);
      },
    },
    renameSync(source: fs.PathLike, destination: fs.PathLike) {
      if (
        fsFault.failStageSwap &&
        String(source).endsWith(".hypemystream.hms-stage") &&
        String(destination).replaceAll("\\", "/") === `${fsFault.gameRoot.replaceAll("\\", "/")}/mods/hypemystream`
      ) {
        fsFault.failStageSwap = false;
        throw new Error("simulated active swap failure");
      }
      return actual.renameSync(source, destination);
    },
  };
});

vi.mock("node:https", () => ({ get: vi.fn() }));
vi.mock("../../steam/library-folders", () => ({
  findSteamGameInstallPath: vi.fn(async () => null),
  findSteamInstallDir: vi.fn(async () => null),
}));
vi.mock("../../diagnostics/process-scan", () => ({
  listRunningProcesses: vi.fn(async () => []),
  isWindowsProcessRunningByName: vi.fn(async () => false),
  isProcessRunningUnder: vi.fn((_installPath: string, processes: unknown[] | null) => (processes?.length ?? 0) > 0),
}));

import * as https from "node:https";
import { isWindowsProcessRunningByName, listRunningProcesses } from "../../diagnostics/process-scan";
import type { Game } from "../../shared/game-types";
import { installTestHost } from "../../test-support/test-host";
import { getFootprint, getInstall } from "../install-state";
import { callOfDutyZombiesHandler, callOfDutyZombiesInstallerTest } from "./handler";

installTestHost({ appDataDir: () => userDataDir });

const MOD_URL = "https://example.com/black-ops-3-hypemystream.zip";
const MOD_ROOT = path.join("mods", "hypemystream");
const CORE = path.join(MOD_ROOT, "zone", "core_mod.ff");
const EVENT = path.join(MOD_ROOT, "hms_event.cfg");
const LAUNCH = path.join(MOD_ROOT, "hms_launch.cfg");
const VERSION = path.join(MOD_ROOT, "hypemystream-version.txt");
const RUNTIME_FILES = [
  CORE,
  path.join(MOD_ROOT, "zone", "en_core_mod.ff"),
  path.join(MOD_ROOT, "zone", "en_zm_mod.ff"),
  path.join(MOD_ROOT, "zone", "zm_mod.ff"),
  path.join(MOD_ROOT, "zm_mod.cfg"),
  EVENT,
  LAUNCH,
  VERSION,
] as const;
const BO3_LAUNCH_INBOX_LINES = [
  'modvar hms_event ""',
  'modvar hms_batch_id "0"',
  'modvar hms_batch_count "0"',
  ...Array.from({ length: 16 }, (_, index) => `modvar hms_batch_${index} ""`),
  'modvar hms_batch_commit ""',
];

function launchConfig(safeTestMode = "0", offlineAiLimit = "24", newline = "\n"): string {
  return (
    [
      `modvar hms_safe_test_mode "${safeTestMode}"`,
      `modvar hms_offline_ai_limit "${offlineAiLimit}"`,
      ...BO3_LAUNCH_INBOX_LINES,
    ].join(newline) + newline
  );
}

function legacyLaunchConfig(safeTestMode = "0", offlineAiLimit = "24", newline = "\r\n"): string {
  return [`modvar hms_safe_test_mode "${safeTestMode}"`, `modvar hms_offline_ai_limit "${offlineAiLimit}"`, ""].join(
    newline,
  );
}

function extractRuntimeZip(content: Buffer): void {
  new AdmZip(content).extractAllTo(gameDir, true);
}

function transactionArtifacts(): string[] {
  const mods = path.join(gameDir, "mods");
  if (!fs.existsSync(mods)) return [];
  return fs.readdirSync(mods).filter((name) => name.startsWith(".hypemystream.hms"));
}

function makeGame(): Game {
  return {
    id: "game-call-of-duty-black-ops-3-zombies",
    name: "Call of Duty: Black Ops III Zombies",
    iconUrl: null,
    bannerUrl: null,
    description: null,
    engine: "call_of_duty_zombies",
    gameLocation: null,
    modFileUrl: MOD_URL,
    modVersion: "1.0.0",
    releaseStatus: "live",
    hmacEnabled: false,
    steamAppId: "311210",
    engineConfig: {
      engine: "call_of_duty_zombies",
      profile: "black-ops-3",
      exeName: "BlackOps3.exe",
      processName: "BlackOps3",
      modFolder: "hypemystream",
      install: { root: "game", path: "mods/hypemystream" },
      transport: {
        kind: "bo3-config-inbox",
        eventFile: "mods/hypemystream/hms_event.cfg",
        logFile: "console_mp.log",
        triggerKey: "F8",
      },
      launchArgs: [],
    },
    createdAt: "",
    updatedAt: "",
  } as Game;
}

function makeRuntimeZip(version: string, core = `core-${version}`): Buffer {
  const zip = new AdmZip();
  zip.addFile("mods/hypemystream/zone/core_mod.ff", Buffer.from(core));
  zip.addFile("mods/hypemystream/zone/en_core_mod.ff", Buffer.from(`en-core-${version}`));
  zip.addFile("mods/hypemystream/zone/en_zm_mod.ff", Buffer.from(`en-zm-${version}`));
  zip.addFile("mods/hypemystream/zone/zm_mod.ff", Buffer.from(`zm-${version}`));
  zip.addFile("mods/hypemystream/zm_mod.cfg", Buffer.from('bind F8 "exec hms_event.cfg"\nexec hms_launch.cfg\n'));
  zip.addFile(
    "mods/hypemystream/hms_event.cfg",
    Buffer.from("// Rewritten by the HypeMyStream transport for each validated event.\n"),
  );
  zip.addFile("mods/hypemystream/hms_launch.cfg", Buffer.from(launchConfig()));
  zip.addFile("mods/hypemystream/hypemystream-version.txt", Buffer.from(version));
  return zip.toBuffer();
}

const OTHER_LANGUAGE_PREFIXES = ["bp", "ea", "es", "fr", "ge", "it", "ja", "po", "ru", "sc", "tc"] as const;

/** A release carrying the language fastfiles for every BO3 language, not just English. */
function makeAllLanguagesZip(version: string, core = `core-${version}`): Buffer {
  const zip = new AdmZip(makeRuntimeZip(version, core));
  for (const prefix of OTHER_LANGUAGE_PREFIXES) {
    zip.addFile(`mods/hypemystream/zone/${prefix}_core_mod.ff`, Buffer.from(`${prefix}-core-${version}`));
    zip.addFile(`mods/hypemystream/zone/${prefix}_zm_mod.ff`, Buffer.from(`${prefix}-zm-${version}`));
  }
  return zip.toBuffer();
}

function zoneFiles(): string[] {
  return fs.readdirSync(path.join(gameDir, MOD_ROOT, "zone")).sort();
}

function mockDownload(content: Buffer): void {
  vi.mocked(https.get).mockImplementationOnce((_url: unknown, callback: unknown) => {
    const stream = new Readable({
      read() {
        this.push(content);
        this.push(null);
      },
    });
    const response = Object.assign(stream, { statusCode: 200, headers: {} });
    (callback as (value: typeof response) => void)(response);
    return { on: vi.fn() } as unknown as ReturnType<typeof https.get>;
  });
}

beforeEach(() => {
  userDataDir = fs.mkdtempSync(path.join(tmpdir(), "cod-zombies-userdata-"));
  gameDir = fs.mkdtempSync(path.join(tmpdir(), "cod-zombies-game-"));
  fsFault.gameRoot = gameDir;
  fsFault.failOnGameWrite = 0;
  fsFault.gameWrites = 0;
  fsFault.failStageSwap = false;
  fsFault.mutateActiveAfterStageCopies = false;
  fsFault.deleteActiveAfterStageCopies = false;
  fsFault.createActiveAfterStageCopies = false;
  fsFault.stageCopies = 0;
  fsFault.activeFileToMutate = "";
  fsFault.activeFileToDelete = "";
  fsFault.activeFileToCreate = "";
  callOfDutyZombiesInstallerTest.interruptAt(null);
  fs.writeFileSync(path.join(gameDir, "BlackOps3.exe"), "test executable");
  vi.mocked(listRunningProcesses).mockResolvedValue([]);
  vi.mocked(isWindowsProcessRunningByName).mockResolvedValue(false);
});

afterEach(() => {
  callOfDutyZombiesInstallerTest.interruptAt(null);
  fs.rmSync(userDataDir, { recursive: true, force: true });
  fs.rmSync(gameDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("Call of Duty Zombies archive boundary", () => {
  it("compares managed paths case-insensitively only on Windows", () => {
    const lowerCasePath = path.join(gameDir, "mods", "hypemystream");
    const differentlyCasedPath = path.join(gameDir, "Mods", "HypeMyStream");

    expect(callOfDutyZombiesInstallerTest.pathsReferToSameLocation(lowerCasePath, differentlyCasedPath, "win32")).toBe(
      true,
    );
    expect(callOfDutyZombiesInstallerTest.pathsReferToSameLocation(lowerCasePath, differentlyCasedPath, "linux")).toBe(
      false,
    );
  });

  it("rejects a manually selected folder that is not the Black Ops III game root", async () => {
    fs.unlinkSync(path.join(gameDir, "BlackOps3.exe"));
    await expect(callOfDutyZombiesHandler.inspect!(gameDir, makeGame())).rejects.toThrow("isn't Call of Duty");
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("isn't Call of Duty");
    expect(callOfDutyZombiesHandler.validateInstallPath!(gameDir, makeGame())).toMatch(
      /isn't Call of Duty.*Steam library/,
    );
    expect(fs.readdirSync(gameDir)).toEqual([]);
  });

  it("accepts the Steam game root when it is picked by hand", () => {
    expect(callOfDutyZombiesHandler.validateInstallPath!(gameDir, makeGame())).toBeNull();
    expect(callOfDutyZombiesHandler.isUnsupportedStoreCopy!(gameDir, makeGame())).toBe(false);
  });

  it("recognises an Xbox app / Microsoft Store copy and says only the Steam version works (#260)", async () => {
    // Every Xbox PC game ships a MicrosoftGame.config; the Store copy has no plain BlackOps3.exe to find.
    fs.unlinkSync(path.join(gameDir, "BlackOps3.exe"));
    fs.mkdirSync(path.join(gameDir, "Content"));
    fs.writeFileSync(path.join(gameDir, "Content", "MicrosoftGame.config"), "<Game />");
    expect(callOfDutyZombiesHandler.isUnsupportedStoreCopy!(gameDir, makeGame())).toBe(true);
    expect(callOfDutyZombiesHandler.validateInstallPath!(gameDir, makeGame())).toMatch(
      /Xbox app or Microsoft Store.*Steam version/,
    );
    await expect(callOfDutyZombiesHandler.inspect!(gameDir, makeGame())).rejects.toThrow(
      "Only the Steam version works",
    );
    // Where those stores install is enough on its own, whatever the folder holds.
    for (const dir of [
      path.join(gameDir, "XboxGames", "Call of Duty Black Ops III"),
      path.join(gameDir, "Program Files", "WindowsApps", "Activision.BO3_1.0"),
    ]) {
      expect(callOfDutyZombiesHandler.isUnsupportedStoreCopy!(dir, makeGame())).toBe(true);
    }
  });

  it("checks that Black Ops III is closed before downloading and immediately before commit", async () => {
    vi.mocked(listRunningProcesses)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ path: path.join(gameDir, "BlackOps3.exe").toLowerCase(), started: Date.now() }]);
    mockDownload(makeRuntimeZip("1.0.0"));

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("Close Call of Duty");
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("uses the exact BO3 process-name fallback when the full Windows scan is unavailable", async () => {
    vi.spyOn(process, "platform", "get").mockReturnValue("win32");
    vi.mocked(listRunningProcesses).mockResolvedValue(null);
    vi.mocked(isWindowsProcessRunningByName).mockResolvedValue(false);
    mockDownload(makeRuntimeZip("1.0.0"));

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).resolves.toMatchObject({ success: true });
    expect(isWindowsProcessRunningByName).toHaveBeenCalledTimes(2);
    expect(isWindowsProcessRunningByName).toHaveBeenCalledWith("BlackOps3.exe");
  });

  it("still blocks installation when the fallback finds Black Ops III running", async () => {
    vi.spyOn(process, "platform", "get").mockReturnValue("win32");
    vi.mocked(listRunningProcesses).mockResolvedValue(null);
    vi.mocked(isWindowsProcessRunningByName).mockResolvedValue(true);

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("Close Call of Duty");
  });

  it("fails closed when both Windows process checks are unavailable", async () => {
    vi.spyOn(process, "platform", "get").mockReturnValue("win32");
    vi.mocked(listRunningProcesses).mockResolvedValue(null);
    vi.mocked(isWindowsProcessRunningByName).mockResolvedValue(null);

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("could not verify");
  });

  it("rejects an incomplete or development-tainted runtime archive before writing the game root", async () => {
    const incomplete = new AdmZip(makeRuntimeZip("1.0.0"));
    incomplete.deleteFile("mods/hypemystream/zone/en_core_mod.ff");
    mockDownload(incomplete.toBuffer());
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("supported runtime layout");

    const tainted = new AdmZip(makeRuntimeZip("1.0.0"));
    tainted.updateFile("mods/hypemystream/hms_event.cfg", Buffer.from('modvar hms_event "1|heal_full|streamer|0|0"\n'));
    mockDownload(tainted.toBuffer());
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("queued event");
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("rejects a package whose version marker does not match the catalog", async () => {
    mockDownload(makeRuntimeZip("0.9.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("version mismatch");
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("rejects a catalog Steam App ID that does not belong to the selected profile", async () => {
    const game = makeGame();
    game.steamAppId = "202970";
    await expect(callOfDutyZombiesHandler.detect!(game)).rejects.toThrow("not allowed");
  });

  it.each([
    "../evil.ff",
    "mods/hypemystream/../evil.ff",
    "mods/hypemystream/./evil.ff",
    "/mods/hypemystream/evil.ff",
    "C:/mods/hypemystream/evil.ff",
    "\\\\server\\share\\evil.ff",
    "mods/hypemystream/file.txt:payload",
    "mods/hypemystream//evil.ff",
    "mods/hypemystream/NUL.txt",
    "mods/hypemystream/evil\0.ff",
    "mods/hypemystream-other/evil.ff",
  ])("rejects unsafe portable path %j", (entryName) => {
    expect(() => callOfDutyZombiesInstallerTest.validateArchivePath(entryName, false, "mods/hypemystream")).toThrow();
  });

  it("validates every ZIP entry before writing anything below the game root", async () => {
    const zip = new AdmZip();
    zip.addFile("mods/hypemystream/zone/core_mod.ff", Buffer.from("safe-first"));
    zip.addFile("mods/not-our-folder/evil.ff", Buffer.from("rejected-later"));
    mockDownload(zip.toBuffer());

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("outside");
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
    expect(fs.readdirSync(gameDir)).toEqual(["BlackOps3.exe"]);
  });

  it("rejects case-insensitive duplicate entries before creating the owned root", async () => {
    const zip = new AdmZip();
    zip.addFile("mods/hypemystream/zone/core_mod.ff", Buffer.from("one"));
    zip.addFile("MODS/HYPEMYSTREAM/ZONE/CORE_MOD.FF", Buffer.from("two"));
    mockDownload(zip.toBuffer());

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("duplicate path");
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("rejects Unix symlink entries before creating the owned root", async () => {
    const zip = new AdmZip();
    const link = zip.addFile("mods/hypemystream/zone/core_mod.ff", Buffer.from("../../outside"));
    link.attr = ((0xa000 | 0o777) << 16) >>> 0;
    mockDownload(zip.toBuffer());

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("link-like");
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });
});

describe("callOfDutyZombiesHandler.installMod ownership", () => {
  it("refuses a fresh install when an unowned hypemystream folder already exists", async () => {
    const existing = path.join(gameDir, MOD_ROOT, "user-file.cfg");
    fs.mkdirSync(path.dirname(existing), { recursive: true });
    fs.writeFileSync(existing, "streamer-owned");
    mockDownload(makeRuntimeZip("1.0.0"));

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow("not owned");
    expect(fs.readFileSync(existing, "utf8")).toBe("streamer-owned");
    expect(getFootprint(gameDir, makeGame().id)).toBeNull();
    expect(getInstall(makeGame().id)).toBeNull();
  });

  it("updates only byte-identical files owned by the prior footprint", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    const corePath = path.join(gameDir, CORE);
    const versionPath = path.join(gameDir, MOD_ROOT, "hypemystream-version.txt");
    fs.writeFileSync(corePath, "streamer-edited-core");
    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("modified BO3 mod file");
    expect(fs.readFileSync(corePath, "utf8")).toBe("streamer-edited-core");
    expect(fs.readFileSync(versionPath, "utf8")).toBe("1.0.0");
    expect(getFootprint(gameDir, game.id)?.status).toBe("installed");
  });

  it("accepts strict runtime-owned mutable rewrites during an otherwise-owned update", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.writeFileSync(path.join(gameDir, EVENT), 'modvar hms_event "123|heal_full|streamer|0|0"\n');
    fs.writeFileSync(path.join(gameDir, LAUNCH), launchConfig("1", "64"));

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("2.0.0");
  });

  it("updates a production install after the v0.3.111 launcher wrote its legacy two-line config", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.writeFileSync(path.join(gameDir, LAUNCH), legacyLaunchConfig("1", "64"));

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("2.0.0");
  });

  it("still rejects a numeric version marker that matches neither the owned nor target release", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.writeFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "1.0.1\r\n");

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow(
      "modified BO3 mod file: mods/hypemystream/hypemystream-version.txt",
    );
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("1.0.1\r\n");
  });

  it("still rejects a non-version payload written over the app-owned version marker", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    const versionPath = path.join(gameDir, MOD_ROOT, "hypemystream-version.txt");
    fs.writeFileSync(versionPath, "streamer notes\n");

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow(
      "modified BO3 mod file: mods/hypemystream/hypemystream-version.txt",
    );
    expect(fs.readFileSync(versionPath, "utf8")).toBe("streamer notes\n");
  });

  it("reconciles a stale production ledger when the existing tree exactly matches the validated target artifact", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    const target = makeRuntimeZip("2.0.0", "core-v2");
    extractRuntimeZip(target);
    game.modVersion = "2.0.0";
    mockDownload(target);

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, CORE), "utf8")).toBe("core-v2");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(8);
  });

  it("rejects a mixed old/new immutable tree even when every file came from an official artifact", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    const target = makeRuntimeZip("2.0.0", "core-v2");
    const targetZip = new AdmZip(target);
    fs.writeFileSync(path.join(gameDir, CORE), targetZip.readFile("mods/hypemystream/zone/core_mod.ff")!);
    game.modVersion = "2.0.0";
    mockDownload(target);

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("mixed-version BO3 mod tree");
    expect(fs.readFileSync(path.join(gameDir, CORE), "utf8")).toBe("core-v2");
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("1.0.0");
  });

  it.runIf(process.platform === "win32")(
    "updates a managed install when Windows preserves different directory casing",
    async () => {
      const game = makeGame();
      mockDownload(makeRuntimeZip("1.0.0"));
      await callOfDutyZombiesHandler.installMod!(gameDir, game);

      const temporaryParent = path.join(gameDir, "mods-case-change");
      fs.renameSync(path.join(gameDir, "mods"), temporaryParent);
      fs.renameSync(temporaryParent, path.join(gameDir, "Mods"));

      game.modVersion = "2.0.0";
      mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
      await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
      expect(fs.readFileSync(path.join(gameDir, "Mods", "hypemystream", "hypemystream-version.txt"), "utf8")).toBe(
        "2.0.0",
      );
    },
  );

  it("reinstalls when the managed folder is missing but its completed ledger remains", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.rmSync(path.join(gameDir, MOD_ROOT), { recursive: true });

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("2.0.0");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(8);
    expect(getInstall(game.id)).toMatchObject({ path: gameDir });
  });

  it.each(RUNTIME_FILES)("repairs an owned runtime after the user deletes %s", async (missingFile) => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.unlinkSync(path.join(gameDir, missingFile));

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });

    expect(RUNTIME_FILES.every((relative) => fs.existsSync(path.join(gameDir, relative)))).toBe(true);
    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("2.0.0");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(8);
    expect(transactionArtifacts()).toEqual([]);
  });

  it("repairs an owned runtime when all files were deleted but its dedicated directories remain", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    for (const relative of RUNTIME_FILES) fs.unlinkSync(path.join(gameDir, relative));
    expect(fs.readdirSync(path.join(gameDir, MOD_ROOT))).toEqual(["zone"]);

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });

    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("2.0.0");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(8);
    expect(transactionArtifacts()).toEqual([]);
  });

  it("repairs an owned runtime after the entire zone directory and another root file were deleted", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.rmSync(path.join(gameDir, MOD_ROOT, "zone"), { recursive: true });
    fs.unlinkSync(path.join(gameDir, VERSION));

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });

    expect(RUNTIME_FILES.every((relative) => fs.existsSync(path.join(gameDir, relative)))).toBe(true);
    expect(transactionArtifacts()).toEqual([]);
  });

  it("repairs a partially deleted tree only when its remaining immutable files coherently match the target", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    const target = makeRuntimeZip("2.0.0", "core-v2");
    extractRuntimeZip(target);
    fs.unlinkSync(path.join(gameDir, VERSION));
    fs.unlinkSync(path.join(gameDir, MOD_ROOT, "zone", "en_zm_mod.ff"));
    game.modVersion = "2.0.0";
    mockDownload(target);

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("2.0.0");
    expect(transactionArtifacts()).toEqual([]);
  });

  it("preserves a modified remaining file when another owned file is missing", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.unlinkSync(path.join(gameDir, VERSION));
    fs.writeFileSync(path.join(gameDir, CORE), "streamer-edited-core");

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("modified BO3 mod file");

    expect(fs.readFileSync(path.join(gameDir, CORE), "utf8")).toBe("streamer-edited-core");
    expect(fs.existsSync(path.join(gameDir, VERSION))).toBe(false);
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(8);
  });

  it("does not treat a partial official tree as owned when its install ledger is absent", async () => {
    const game = makeGame();
    const target = makeRuntimeZip("1.0.0");
    extractRuntimeZip(target);
    fs.unlinkSync(path.join(gameDir, VERSION));
    mockDownload(target);

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("not owned");
    expect(fs.existsSync(path.join(gameDir, CORE))).toBe(true);
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });

  it("rejects and preserves foreign files added anywhere inside the exclusively owned runtime root", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    const foreign = path.join(gameDir, MOD_ROOT, "streamer-notes.txt");
    fs.writeFileSync(foreign, "do not delete");

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("unexpected or unsafe file");
    expect(fs.readFileSync(foreign, "utf8")).toBe("do not delete");
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("1.0.0");
  });

  it("rolls an update back atomically when the staged-directory active swap throws", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0"));
    fsFault.failStageSwap = true;
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated active swap failure");

    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("1.0.0");
    expect(getFootprint(gameDir, game.id)).toMatchObject({ status: "installed" });
    expect(transactionArtifacts()).toEqual([]);
  });

  it("preserves an active file changed after snapshot instead of swapping the staged release over it", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    fsFault.mutateActiveAfterStageCopies = true;
    fsFault.activeFileToMutate = path.join(gameDir, CORE);
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow(
      "transaction file changed and was preserved: zone/core_mod.ff",
    );

    expect(fs.readFileSync(path.join(gameDir, CORE), "utf8")).toBe("concurrent-user-edit");
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("1.0.0");
    expect(transactionArtifacts()).not.toEqual([]);
  });

  it("continues repairing when another owned file is deleted after the snapshot", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    fsFault.deleteActiveAfterStageCopies = true;
    fsFault.activeFileToDelete = path.join(gameDir, VERSION);
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });

    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("2.0.0");
    expect(transactionArtifacts()).toEqual([]);
  });

  it("preserves a formerly missing path recreated after snapshot instead of overwriting it", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.unlinkSync(path.join(gameDir, VERSION));

    game.modVersion = "2.0.0";
    mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
    fsFault.createActiveAfterStageCopies = true;
    fsFault.activeFileToCreate = path.join(gameDir, VERSION);
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow(
      "unexpected or unsafe file: hypemystream-version.txt",
    );

    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("concurrent-user-file");
    expect(transactionArtifacts()).not.toEqual([]);
  });

  const interruptionPoints = [
    "after-marker-prepared",
    "after-stage-ready",
    "after-backup-swap",
    "after-active-swap",
    "after-footprint-ledger",
    "after-install-ledger",
    "after-ledger-complete",
  ] as const;

  it.each(interruptionPoints)("self-heals a fresh install interrupted at %s on the next install", async (point) => {
    const game = makeGame();
    callOfDutyZombiesInstallerTest.interruptAt(point);
    mockDownload(makeRuntimeZip("1.0.0"));

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated power loss");
    expect(transactionArtifacts().length).toBeGreaterThan(0);

    mockDownload(makeRuntimeZip("1.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("1.0.0");
    expect(getFootprint(gameDir, game.id)).toMatchObject({ status: "installed" });
    expect(getInstall(game.id)).toMatchObject({ path: gameDir });
    expect(transactionArtifacts()).toEqual([]);
  });

  it.each(interruptionPoints)("self-heals an update interrupted at %s on the next install", async (point) => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    game.modVersion = "2.0.0";
    callOfDutyZombiesInstallerTest.interruptAt(point);
    mockDownload(makeRuntimeZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated power loss");
    expect(transactionArtifacts().length).toBeGreaterThan(0);

    mockDownload(makeRuntimeZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "hypemystream-version.txt"), "utf8")).toBe("2.0.0");
    expect(getFootprint(gameDir, game.id)).toMatchObject({ status: "installed" });
    expect(transactionArtifacts()).toEqual([]);
  });

  it.each(interruptionPoints)(
    "self-heals a partially deleted update interrupted at %s on the next install",
    async (point) => {
      const game = makeGame();
      mockDownload(makeRuntimeZip("1.0.0"));
      await callOfDutyZombiesHandler.installMod!(gameDir, game);
      fs.unlinkSync(path.join(gameDir, VERSION));
      fs.unlinkSync(path.join(gameDir, MOD_ROOT, "zone", "en_zm_mod.ff"));

      game.modVersion = "2.0.0";
      callOfDutyZombiesInstallerTest.interruptAt(point);
      mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
      await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated power loss");
      expect(transactionArtifacts().length).toBeGreaterThan(0);

      mockDownload(makeRuntimeZip("2.0.0", "core-v2"));
      await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
      expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("2.0.0");
      expect(getFootprint(gameDir, game.id)).toMatchObject({ status: "installed" });
      expect(transactionArtifacts()).toEqual([]);
    },
  );

  it("persists source identity and expected file hashes before touching the active folder", async () => {
    const game = makeGame();
    callOfDutyZombiesInstallerTest.interruptAt("after-marker-prepared");
    mockDownload(makeRuntimeZip("1.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated power loss");

    const markerPath = path.join(gameDir, "mods", ".hypemystream.hms-transaction.json");
    const marker = JSON.parse(fs.readFileSync(markerPath, "utf8")) as {
      sourceHash: string;
      expectedVersion: string;
      newFiles: { rel: string; sha256: string; size: number }[];
      oldFiles: unknown[];
      priorFootprint: unknown;
    };
    expect(marker.sourceHash).toMatch(/^[a-f0-9]{64}$/);
    expect(marker.expectedVersion).toBe("1.0.0");
    expect(marker.newFiles).toHaveLength(8);
    expect(marker.newFiles.every((file) => /^[a-f0-9]{64}$/.test(file.sha256) && file.size > 0)).toBe(true);
    expect(marker.oldFiles).toEqual([]);
    expect(marker.priorFootprint).toBeNull();
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("preserves unexpected user data encountered while recovering instead of deleting it", async () => {
    const game = makeGame();
    callOfDutyZombiesInstallerTest.interruptAt("after-active-swap");
    mockDownload(makeRuntimeZip("1.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated power loss");
    const userFile = path.join(gameDir, MOD_ROOT, "user-created-after-crash.txt");
    fs.writeFileSync(userFile, "preserve me");

    mockDownload(makeRuntimeZip("1.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("unexpected or unsafe file");
    expect(fs.readFileSync(userFile, "utf8")).toBe("preserve me");
    expect(transactionArtifacts()).not.toEqual([]);
  });

  it("rolls back files and directories when a staged commit fails halfway", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    fsFault.failOnGameWrite = 2;

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated disk failure");
    expect(fs.readdirSync(gameDir)).toEqual(["BlackOps3.exe"]);
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });

  it("reports the mod as not installed when any one of the runtime files is missing", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.unlinkSync(path.join(gameDir, MOD_ROOT, "zone", "en_core_mod.ff"));

    await expect(callOfDutyZombiesHandler.inspect!(gameDir, game)).resolves.toMatchObject({ installed: false });
  });
});

describe("callOfDutyZombiesHandler.uninstall mutable ownership", () => {
  it("removes untouched shipped inbox and launch templates", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    const result = await callOfDutyZombiesHandler.uninstall!(gameDir, game);
    expect(result.failed).toEqual([]);
    expect(result.removed).toEqual(
      expect.arrayContaining(["mods/hypemystream/hms_event.cfg", "mods/hypemystream/hms_launch.cfg"]),
    );
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("removes only strict expected runtime rewrites", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.writeFileSync(path.join(gameDir, EVENT), 'modvar hms_event "456|random_points|all|-10|50"\n');
    fs.writeFileSync(path.join(gameDir, LAUNCH), launchConfig("0", "48", "\r\n"));

    const result = await callOfDutyZombiesHandler.uninstall!(gameDir, game);
    expect(result.failed).toEqual([]);
    expect(fs.existsSync(path.join(gameDir, EVENT))).toBe(false);
    expect(fs.existsSync(path.join(gameDir, LAUNCH))).toBe(false);
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });

  it("removes a strict atomic batch inbox rewrite", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.writeFileSync(
      path.join(gameDir, EVENT),
      [
        'modvar hms_batch_id "456"',
        'modvar hms_batch_count "2"',
        'modvar hms_batch_0 "456|heal_full|streamer|0|0"',
        'modvar hms_batch_1 "457|random_points|all|-10|50"',
        'modvar hms_batch_commit "456"',
      ].join("\r\n"),
    );

    const result = await callOfDutyZombiesHandler.uninstall!(gameDir, game);
    expect(result.failed).toEqual([]);
    expect(fs.existsSync(path.join(gameDir, EVENT))).toBe(false);
  });

  it("preserves user-modified mutable files while retiring our ledger", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    const eventPath = path.join(gameDir, EVENT);
    fs.writeFileSync(eventPath, "streamer custom config\n");

    const result = await callOfDutyZombiesHandler.uninstall!(gameDir, game);
    expect(result.failed).toEqual([]);
    expect(fs.readFileSync(eventPath, "utf8")).toBe("streamer custom config\n");
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("restores the byte-for-byte binding backup when the managed F8 line is the only change", async () => {
    const binding = path.join(gameDir, "players", "bindings_0.cfg");
    const backup = `${binding}.hypemystream-backup`;
    fs.mkdirSync(path.dirname(binding), { recursive: true });
    const original = Buffer.from('\uFEFFbind W "+forward"\nbind F9 "screenshot"');
    fs.writeFileSync(backup, original);
    fs.writeFileSync(binding, '\uFEFFbind W "+forward"\r\nbind F8 "exec hms_event.cfg"\r\nbind F9 "screenshot"\r\n');

    await callOfDutyZombiesHandler.uninstall!(gameDir, makeGame());
    expect(fs.readFileSync(binding).equals(original)).toBe(true);
    expect(fs.existsSync(backup)).toBe(false);
  });

  it("preserves later binding edits and removes only the exact managed F8 line", async () => {
    const binding = path.join(gameDir, "players", "bindings_0.cfg");
    const backup = `${binding}.hypemystream-backup`;
    fs.mkdirSync(path.dirname(binding), { recursive: true });
    fs.writeFileSync(backup, 'bind W "+forward"\r\nbind F9 "screenshot"\r\n');
    fs.writeFileSync(binding, 'bind W "+speed_forward"\r\nbind F8 "exec hms_event.cfg"\r\nbind F9 "screenshot"\r\n');

    await callOfDutyZombiesHandler.uninstall!(gameDir, makeGame());
    expect(fs.readFileSync(binding, "utf8")).toBe('bind W "+speed_forward"\r\nbind F9 "screenshot"\r\n');
    expect(fs.existsSync(backup)).toBe(false);
  });
});

describe("callOfDutyZombiesHandler language layouts", () => {
  const JA_CORE = path.join(MOD_ROOT, "zone", "ja_core_mod.ff");

  it("installs the all-languages release so non-English BO3 installs can boot the mod", async () => {
    const game = makeGame();
    mockDownload(makeAllLanguagesZip("1.0.0"));

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({
      success: true,
      filesWritten: 30,
    });
    expect(zoneFiles()).toHaveLength(26);
    expect(fs.readFileSync(path.join(gameDir, JA_CORE), "utf8")).toBe("ja-core-1.0.0");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(30);
    await expect(callOfDutyZombiesHandler.inspect!(gameDir, game)).resolves.toMatchObject({ installed: true });

    fs.unlinkSync(path.join(gameDir, JA_CORE));
    await expect(callOfDutyZombiesHandler.inspect!(gameDir, game)).resolves.toMatchObject({ installed: false });
  });

  it("updates an English-only install to all languages and back without leftovers", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    game.modVersion = "2.0.0";
    mockDownload(makeAllLanguagesZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(zoneFiles()).toHaveLength(26);
    expect(fs.readFileSync(path.join(gameDir, MOD_ROOT, "zone", "en_core_mod.ff"), "utf8")).toBe("en-core-2.0.0");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(30);
    expect(transactionArtifacts()).toEqual([]);

    game.modVersion = "1.0.0";
    mockDownload(makeRuntimeZip("1.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(zoneFiles()).toEqual(["core_mod.ff", "en_core_mod.ff", "en_zm_mod.ff", "zm_mod.ff"]);
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(8);
    expect(transactionArtifacts()).toEqual([]);
  });

  it.each([
    "after-marker-prepared",
    "after-stage-ready",
    "after-backup-swap",
    "after-active-swap",
    "after-footprint-ledger",
    "after-install-ledger",
    "after-ledger-complete",
  ] as const)("self-heals an English-only to all-languages update interrupted at %s", async (point) => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);

    game.modVersion = "2.0.0";
    callOfDutyZombiesInstallerTest.interruptAt(point);
    mockDownload(makeAllLanguagesZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("simulated power loss");
    expect(transactionArtifacts().length).toBeGreaterThan(0);

    mockDownload(makeAllLanguagesZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(zoneFiles()).toHaveLength(26);
    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("2.0.0");
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(30);
    expect(transactionArtifacts()).toEqual([]);
  });

  it("rejects a release with an incomplete language set and names the missing files", async () => {
    const partial = new AdmZip(makeAllLanguagesZip("1.0.0"));
    partial.deleteFile("mods/hypemystream/zone/ja_zm_mod.ff");
    mockDownload(partial.toBuffer());

    await expect(callOfDutyZombiesHandler.installMod!(gameDir, makeGame())).rejects.toThrow(
      "missing: mods/hypemystream/zone/ja_zm_mod.ff; unexpected: none",
    );
    expect(fs.existsSync(path.join(gameDir, MOD_ROOT))).toBe(false);
  });

  it("reconciles an English-only ledger when the tree already matches the all-languages target", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    extractRuntimeZip(makeAllLanguagesZip("2.0.0"));

    game.modVersion = "2.0.0";
    mockDownload(makeAllLanguagesZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).resolves.toMatchObject({ success: true });
    expect(getFootprint(gameDir, game.id)?.files).toHaveLength(30);
  });

  it("still preserves a foreign language fastfile the English-only release never owned", async () => {
    const game = makeGame();
    mockDownload(makeRuntimeZip("1.0.0"));
    await callOfDutyZombiesHandler.installMod!(gameDir, game);
    fs.writeFileSync(path.join(gameDir, JA_CORE), "streamer-built-translation");

    game.modVersion = "2.0.0";
    mockDownload(makeAllLanguagesZip("2.0.0"));
    await expect(callOfDutyZombiesHandler.installMod!(gameDir, game)).rejects.toThrow("modified BO3 mod file");
    expect(fs.readFileSync(path.join(gameDir, JA_CORE), "utf8")).toBe("streamer-built-translation");
    expect(fs.readFileSync(path.join(gameDir, VERSION), "utf8")).toBe("1.0.0");
  });
});
