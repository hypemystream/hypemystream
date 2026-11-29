import { createHash } from "node:crypto";
import * as fs from "node:fs";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let userDataDir: string;
let gtaDir: string;

// Keep real filesystem behavior by default while allowing locked-file retry coverage to force
// targeted unlink failures without depending on platform-specific file-lock semantics.
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    renameSync: vi.fn(actual.renameSync),
    unlinkSync: vi.fn(actual.unlinkSync),
    // Hash-gated removal (removeOwnedFilesAsync) deletes through fs.promises.
    promises: { ...actual.promises, unlink: vi.fn(actual.promises.unlink) },
  };
});

// Steam resolver + tool sources must not touch the real machine / network.
vi.mock("../../steam/library-folders", () => ({ findSteamGameInstallPath: vi.fn(async () => null) }));
vi.mock("../../epic/library", () => ({
  epicLaunchUrl: vi.fn((app: { appName: string }) => `epic://launch/${app.appName}`),
  findEpicAppByInstallPath: vi.fn(async () => null),
  findEpicGameInstallPathByAppName: vi.fn(async () => null),
  listEpicInstalledApps: vi.fn(async () => []),
}));
// The anti-cheat × non-Steam-store gate consults this; never scan the real machine's drives.
vi.mock("../../xbox/library", () => ({ isXboxInstallPath: vi.fn(async () => false) }));
vi.mock("../ensure-user-writable", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../ensure-user-writable")>();
  return {
    ...actual,
    ensureUserWritableInstallPath: vi.fn((...args: Parameters<typeof actual.ensureUserWritableInstallPath>) =>
      actual.ensureUserWritableInstallPath(...args),
    ),
  };
});
vi.mock("./rockstar", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./rockstar")>()),
  findRockstarGtaInstallPath: vi.fn(async () => null),
}));
vi.mock("../../gta/shv-source", () => ({
  fetchLatestShv: vi.fn(async () => ({ version: "1.0.0", downloadUrl: "https://dev-c/shv.zip" })),
  ShvSourceError: class extends Error {},
}));
vi.mock("../../mod-installer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../mod-installer")>()),
  downloadFile: vi.fn(),
}));

import {
  epicLaunchUrl,
  findEpicAppByInstallPath,
  findEpicGameInstallPathByAppName,
  listEpicInstalledApps,
} from "../../epic/library";
import { fetchLatestShv } from "../../gta/shv-source";
import { downloadFile } from "../../mod-installer";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { installTestHost } from "../../test-support/test-host";
import { isXboxInstallPath } from "../../xbox/library";
import { ensureUserWritableInstallPath } from "../ensure-user-writable";
import {
  type Footprint,
  beginInstall,
  completeInstall,
  getFootprint,
  getInstall,
  getRuntimeOwner,
  hashFile,
  setRuntimeOwner,
} from "../install-state";
import { InstallPathNotWritableError } from "../types";
import { runtimeGateApplies } from "../types";
import {
  CHAOSMOD_RUNTIME,
  CLEO_REDUX_RUNTIME,
  SCRIPTHOOKV_CLEANUP_PENDING_FINGERPRINT,
  SCRIPTHOOKV_RUNTIME,
  SHVDN_RUNTIME,
  gtaHandler,
  gtaRuntimeFootprintKey,
  installScriptHookV,
} from "./handler";
import { findRockstarGtaInstallPath, rockstarGtaVEditionOptions } from "./rockstar";

const net = { fetch: vi.fn() };
const shell = { openPath: vi.fn(), openExternal: vi.fn() };
installTestHost({ appDataDir: () => userDataDir, net, shell });

const MOD_FILE_URL = "https://example.com/mods/gta-chiliad/def.zip";
const GTA_ID = "gta-chiliad";

function makeGame(): Game {
  return {
    id: GTA_ID,
    name: "GTA V: Mt Chiliad",
    iconUrl: null,
    bannerUrl: null,
    description: null,
    engine: "gta",
    gameLocation: null,
    modFileUrl: MOD_FILE_URL,
    modVersion: "1.2",
    releaseStatus: "live",
    hmacEnabled: true,
    steamAppId: null,
    // Deliberately runtimes-free: pins that the inline parser accepts the new engine_config shape
    // (the legacy SHVDN `runtimes` block is optional/ignored since SHVDN stopped being installed).
    engineConfig: {
      engine: "gta",
      steamAppIds: { legacy: "271590", enhanced: "3240220" },
      port: 9879,
      modPlugin: "HypeMyStreamChiliad.asi",
      antiCheat: null,
      ipcDirs: [],
    },
    createdAt: "",
    updatedAt: "",
  } as Game;
}

const ENHANCED_ID = "game-gta-v-enhanced-mt-chiliad";

/** GTA V Enhanced twin of makeGame(): same plugin, own gameId + port, `edition: "enhanced"`. */
function makeEnhancedGame(): Game {
  const game = makeGame();
  return {
    ...game,
    id: ENHANCED_ID,
    name: "GTA V Enhanced: Mt Chiliad",
    engineConfig: { ...(game.engineConfig as Record<string, unknown>), port: 9885, edition: "enhanced" },
  } as Game;
}

/** A real Enhanced folder layout: GTA5_Enhanced.exe + PlayGTAV.exe, never GTA5.exe. */
function makeEnhancedDir(name = "Grand Theft Auto V Enhanced"): string {
  const dir = join(mkdtempSync(join(tmpdir(), "gta-enhanced-root-")), name);
  fs.mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "GTA5_Enhanced.exe"), "");
  writeFileSync(join(dir, "PlayGTAV.exe"), "");
  return dir;
}

/** Chaos Mode SKU shape: pins stock ChaosMod V via engine_config.runtimes.chaosModV. */
function makeChaosGame(): Game {
  const game = makeGame();
  return {
    ...game,
    id: "gta-chaos",
    name: "GTA V: Chaos Mode",
    engineConfig: {
      engine: "gta",
      steamAppIds: { legacy: "271590", enhanced: "3240220" },
      port: 9878,
      modPlugin: "HypeMyStreamGTA.asi",
      runtimes: {
        chaosModV: {
          sourceRepo: "gta-chaos-mod/ChaosModV",
          tag: "2.2.1",
          asset: "chaosmod.zip",
          sha256: createHash("sha256").update("chaos-asi").digest("hex"),
        },
      },
      antiCheat: null,
      ipcDirs: [],
    },
  } as Game;
}

const SAN_ANDREAS_ID = "game-gta-san-andreas-definitive";
const SAN_ANDREAS_BINARIES = "Gameface/Binaries/Win64";
const SAN_ANDREAS_MOD_FILES = [
  `${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/HypeMyStreamSanAndreas64.cleo`,
  `${SAN_ANDREAS_BINARIES}/CLEO/HypeMyStreamSanAndreas/mod.json`,
  `${SAN_ANDREAS_BINARIES}/CLEO/HypeMyStreamSanAndreas/index.js`,
  `${SAN_ANDREAS_BINARIES}/CLEO/HypeMyStreamSanAndreas/menu-coordinator.mjs`,
  `${SAN_ANDREAS_BINARIES}/CLEO/HypeMyStreamSanAndreas/survival.fxt`,
] as const;
// A hypothetical second CLEO-based San Andreas mode sharing the CLEO Redux runtime (refcount coverage).
const SECOND_SAN_ANDREAS_MODE_ROOT = `${SAN_ANDREAS_BINARIES}/CLEO/HypeMyStreamSanAndreasSecondMode`;
const SECOND_SAN_ANDREAS_MOD_FILES = [
  `${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/HypeMyStreamSanAndreasSecondMode64.cleo`,
  `${SECOND_SAN_ANDREAS_MODE_ROOT}/mod.json`,
  `${SECOND_SAN_ANDREAS_MODE_ROOT}/index.js`,
] as const;

type SanAndreasPins = {
  cleoArchiveSha256?: string;
  cleoRuntimeSha256?: string;
  iniFilesSha256?: string;
  inputSha256?: string;
  loaderArchiveSha256?: string;
  loaderSha256?: string;
};

function digest(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function makeSanAndreasGame(pins: SanAndreasPins = {}): Game {
  return {
    ...makeGame(),
    id: SAN_ANDREAS_ID,
    name: "GTA San Andreas: Chaos Mode",
    modFileUrl: "https://example.com/mods/gta-san-andreas-definitive/mod.zip",
    modVersion: "0.1.0",
    hmacEnabled: false,
    steamAppId: "1547000",
    engineConfig: {
      engine: "gta",
      profile: "san-andreas-de",
      steamAppId: "1547000",
      baseGameName: "Grand Theft Auto: San Andreas – The Definitive Edition",
      binariesPath: SAN_ANDREAS_BINARIES,
      launcherExe: "PlayGTASanAndreas.exe",
      epicAppName: "0828ecd4297c4f89bfcc45420e695b67",
      port: 9880,
      modPlugin: SAN_ANDREAS_MOD_FILES[0],
      modFiles: [...SAN_ANDREAS_MOD_FILES],
      antiCheat: null,
      ipcDirs: [`${SAN_ANDREAS_BINARIES}/CLEO/HypeMyStreamSanAndreas`],
      runtimes: {
        cleoRedux: {
          version: "1.5.0",
          url: "https://example.com/cleo-redux.zip",
          sha256: pins.cleoArchiveSha256 ?? "a".repeat(64),
          runtimeSha256: pins.cleoRuntimeSha256 ?? "b".repeat(64),
          iniFilesSha256: pins.iniFilesSha256 ?? "e".repeat(64),
          inputSha256: pins.inputSha256 ?? "f".repeat(64),
        },
        ultimateAsiLoader: {
          version: "9.7.2",
          url: "https://example.com/ultimate-asi-loader.zip",
          sha256: pins.loaderArchiveSha256 ?? "c".repeat(64),
          loaderSha256: pins.loaderSha256 ?? "d".repeat(64),
        },
      },
    },
  } as Game;
}

function makeSecondSanAndreasMode(): Game {
  const base = makeSanAndreasGame();
  return {
    ...base,
    id: "game-gta-san-andreas-second-mode",
    name: "GTA San Andreas: Second Mode",
    modFileUrl: "https://example.com/mods/gta-san-andreas-second-mode/mod.zip",
    engineConfig: {
      ...base.engineConfig,
      port: 9886,
      modPlugin: SECOND_SAN_ANDREAS_MOD_FILES[0],
      modFiles: [...SECOND_SAN_ANDREAS_MOD_FILES],
      ipcDirs: [SECOND_SAN_ANDREAS_MODE_ROOT],
    },
  } as Game;
}

/** Mt Chiliad: San Andreas DE on HMS's own winmm.dll proxy loader — no CLEO, no shared runtime. */
const SA_CHILIAD_ID = "game-gta-san-andreas-mt-chiliad";
const SA_CHILIAD_PROXY = `${SAN_ANDREAS_BINARIES}/winmm.dll`;
const SA_CHILIAD_PLUGIN = `${SAN_ANDREAS_BINARIES}/HypeMyStreamSAChiliad.dll`;
const SA_CHILIAD_MOD_FILES = [SA_CHILIAD_PROXY, SA_CHILIAD_PLUGIN] as const;

function makeSanAndreasNativeGame(): Game {
  return {
    ...makeGame(),
    id: SA_CHILIAD_ID,
    name: "GTA San Andreas: Mt Chiliad",
    modFileUrl: "https://example.com/mods/gta-san-andreas-mt-chiliad/mod.zip",
    modVersion: "0.1.0",
    hmacEnabled: true,
    steamAppId: "1547000",
    engineConfig: {
      engine: "gta",
      profile: "san-andreas-de-native",
      steamAppId: "1547000",
      baseGameName: "Grand Theft Auto: San Andreas – The Definitive Edition",
      binariesPath: SAN_ANDREAS_BINARIES,
      launcherExe: "PlayGTASanAndreas.exe",
      epicAppName: "0828ecd4297c4f89bfcc45420e695b67",
      port: 9885,
      modPlugin: SA_CHILIAD_PLUGIN,
      proxyDll: SA_CHILIAD_PROXY,
      modFiles: [...SA_CHILIAD_MOD_FILES],
      antiCheat: null,
      ipcDirs: [],
    },
  } as Game;
}

function makeSanAndreasRuntimeFixture(): {
  game: Game;
  cleoArchive: Buffer;
  loaderArchive: Buffer;
  cleoBinary: Buffer;
  iniFilesBinary: Buffer;
  inputBinary: Buffer;
  loaderBinary: Buffer;
} {
  const cleoBinary = Buffer.from("official-cleo-redux-runtime");
  const iniFilesBinary = Buffer.from("official-cleo-ini-files-plugin");
  const inputBinary = Buffer.from("official-cleo-input-plugin");
  const loaderBinary = Buffer.from("official-ultimate-asi-loader");
  const cleoZip = new AdmZip();
  cleoZip.addFile("cleo_redux64.asi", cleoBinary);
  cleoZip.addFile("CLEO/CLEO_PLUGINS/IniFiles64.cleo", iniFilesBinary);
  cleoZip.addFile("CLEO/CLEO_PLUGINS/Input64.cleo", inputBinary);
  cleoZip.addFile("CLEO/CLEO_PLUGINS/Events64.cleo", Buffer.from("optional-plugin"));
  const loaderZip = new AdmZip();
  loaderZip.addFile("dinput8.dll", loaderBinary);
  const cleoArchive = cleoZip.toBuffer();
  const loaderArchive = loaderZip.toBuffer();
  return {
    game: makeSanAndreasGame({
      cleoArchiveSha256: digest(cleoArchive),
      cleoRuntimeSha256: digest(cleoBinary),
      iniFilesSha256: digest(iniFilesBinary),
      inputSha256: digest(inputBinary),
      loaderArchiveSha256: digest(loaderArchive),
      loaderSha256: digest(loaderBinary),
    }),
    cleoArchive,
    loaderArchive,
    cleoBinary,
    iniFilesBinary,
    inputBinary,
    loaderBinary,
  };
}

function makeSanAndreasModZipFor(files: readonly string[], extraEntry?: string): Buffer {
  const zip = new AdmZip();
  for (const [index, rel] of files.entries()) zip.addFile(rel, Buffer.from(`mode-file-${index}`));
  if (extraEntry) zip.addFile(extraEntry, Buffer.from("unexpected"));
  return zip.toBuffer();
}

function makeSanAndreasModZip(extraEntry?: string): Buffer {
  return makeSanAndreasModZipFor(SAN_ANDREAS_MOD_FILES, extraEntry);
}

function writeRelative(root: string, rel: string, data: string | Buffer): void {
  const parts = rel.split("/");
  const abs = join(root, ...parts);
  fs.mkdirSync(join(root, ...parts.slice(0, -1)), { recursive: true });
  writeFileSync(abs, data);
}

const MOD_ASI = "HypeMyStreamChiliad.asi";
const MOD_SCRIPT = "scripts/hms-config.lua";

function makeModZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile(MOD_ASI, Buffer.from("asi-bytes"));
  zip.addFile(MOD_SCRIPT, Buffer.from("cfg"));
  return zip.toBuffer();
}

/** Current dev-c SHV shape: required Legacy DLLs plus optional root payload we must skip. */
function makeShvZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile("bin/args.txt", Buffer.from("-nobattleye -noBE"));
  zip.addFile("bin/ScriptHookV.dll", Buffer.from("shv-dll"));
  zip.addFile("bin/dinput8.dll", Buffer.from("dinput"));
  zip.addFile("bin/NativeTrainer.asi", Buffer.from("sample-trainer"));
  zip.addFile("bin/xinput1_4.dll", Buffer.from("enhanced-loader"));
  zip.addFile("readme.txt", Buffer.from("docs"));
  return zip.toBuffer();
}

/** ChaosModV release zip: root ChaosMod.asi + chaosmod/ config dir, plus a root README we skip. */
function makeChaosModZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile("ChaosMod.asi", Buffer.from("chaos-asi"));
  zip.addFile("chaosmod/version.txt", Buffer.from("ChaosMod version 2.2.1"));
  zip.addFile("chaosmod/README/credits.txt", Buffer.from("credits"));
  zip.addFile("README.txt", Buffer.from("install docs"));
  return zip.toBuffer();
}

function mockNetFetch(buf: Buffer) {
  vi.mocked(net.fetch).mockResolvedValueOnce({
    ok: true,
    arrayBuffer: async () => buf,
    // biome-ignore lint/suspicious/noExplicitAny: minimal Response stand-in for the test
  } as any);
}

function mockModDownload(content: Buffer) {
  mockNetFetch(content);
}

function mockChaosModDownload(content: Buffer) {
  vi.mocked(downloadFile).mockImplementationOnce(async (_url, dest) => {
    writeFileSync(dest, content);
  });
}

function mockSanAndreasRuntimeDownloads(cleoArchive: Buffer, loaderArchive: Buffer): void {
  vi.mocked(downloadFile).mockReset();
  vi.mocked(downloadFile).mockImplementation(async (url, dest) => {
    if (url.includes("cleo-redux")) writeFileSync(dest, cleoArchive);
    else if (url.includes("ultimate-asi-loader")) writeFileSync(dest, loaderArchive);
    else throw new Error(`Unexpected runtime URL: ${url}`);
  });
}

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), "gta-userdata-"));
  gtaDir = mkdtempSync(join(tmpdir(), "gta-gamedir-"));
  writeFileSync(join(gtaDir, "GTA5.exe"), "");
  vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
  vi.mocked(findEpicGameInstallPathByAppName).mockResolvedValue(null);
  vi.mocked(listEpicInstalledApps).mockResolvedValue([]);
  vi.mocked(findEpicAppByInstallPath).mockResolvedValue(null);
  vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(userDataDir, { recursive: true, force: true });
  rmSync(gtaDir, { recursive: true, force: true });
  vi.mocked(downloadFile).mockReset();
  vi.clearAllMocks();
});

describe("gtaHandler.descriptor", () => {
  it("declares a localhost-http transport (no prefix) and the scripthookv shared runtime", () => {
    expect(gtaHandler.descriptor.engine).toBe("gta");
    expect(gtaHandler.descriptor.sharedRuntime).toBe("scripthookv");
    expect(gtaHandler.descriptor.transport).toEqual({ kind: "localhost-http", pathPrefix: "" });
  });

  it("selects CLEO Redux only for the San Andreas profile", () => {
    expect(gtaHandler.sharedRuntimeFor?.(makeSanAndreasGame())).toBe(CLEO_REDUX_RUNTIME);
    expect(gtaHandler.sharedRuntimeFor?.(makeGame())).toBe(SCRIPTHOOKV_RUNTIME);
  });

  it("stays behind the pre-install runtime gate (separate ensureRuntime step)", () => {
    expect(runtimeGateApplies(gtaHandler, makeGame())).toBe(true);
    expect(runtimeGateApplies(gtaHandler, makeSanAndreasGame())).toBe(true);
  });
});

describe("gtaHandler.installMod", () => {
  it("captures a hashed footprint + installs.json, writing no on-disk manifest/version files", async () => {
    mockModDownload(makeModZip());
    const game = makeGame();
    const res = await gtaHandler.installMod!(gtaDir, game);
    expect(res.filesWritten).toBe(2);

    const fp = getFootprint(gtaDir, GTA_ID);
    expect((fp?.files ?? []).map((f) => f.rel).sort()).toEqual([MOD_ASI, MOD_SCRIPT]);
    expect(getInstall(GTA_ID)?.path).toBe(gtaDir);

    // The legacy on-disk artifacts must NOT be written.
    expect(existsSync(join(gtaDir, "scripts", "rarvibe-version.txt"))).toBe(false);
    expect(existsSync(join(gtaDir, "scripts", "rarvibe-install-manifest.json"))).toBe(false);
  });
});

describe("gtaHandler San Andreas mod footprint", () => {
  it("installs and journals every configured file under the game root", async () => {
    const game = makeSanAndreasGame();
    mockModDownload(makeSanAndreasModZip());

    const result = await gtaHandler.installMod!(gtaDir, game);

    expect(result.filesWritten).toBe(SAN_ANDREAS_MOD_FILES.length);
    expect(getFootprint(gtaDir, game.id)).toMatchObject({
      runtime: CLEO_REDUX_RUNTIME,
      files: expect.arrayContaining(SAN_ANDREAS_MOD_FILES.map((rel) => expect.objectContaining({ rel }))),
    });
    for (const rel of SAN_ANDREAS_MOD_FILES) expect(existsSync(join(gtaDir, ...rel.split("/")))).toBe(true);
  });

  it("rejects sidecars before extracting any San Andreas mod file", async () => {
    const game = makeSanAndreasGame();
    mockModDownload(makeSanAndreasModZip(`${SAN_ANDREAS_BINARIES}/unexpected.txt`));

    await expect(gtaHandler.installMod!(gtaDir, game)).rejects.toThrow("unexpected file");
    for (const rel of SAN_ANDREAS_MOD_FILES) expect(existsSync(join(gtaDir, ...rel.split("/")))).toBe(false);
    expect(getFootprint(gtaDir, game.id)).toBeNull();
  });
});

describe("installScriptHookV (runtime)", () => {
  it("strips bin/, records a hashed runtime footprint + ledger ownership when SHV was absent", async () => {
    writeFileSync(join(gtaDir, "args.txt"), "streamer launch args");
    mockNetFetch(makeShvZip());
    const res = await installScriptHookV(gtaDir);
    expect(res.managedByUs).toBe(true);

    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(true);
    expect(readFileSync(join(gtaDir, "args.txt"), "utf8")).toBe("streamer launch args");
    expect(existsSync(join(gtaDir, "NativeTrainer.asi"))).toBe(false);
    expect(existsSync(join(gtaDir, "xinput1_4.dll"))).toBe(false);
    expect(existsSync(join(gtaDir, "readme.txt"))).toBe(false); // docs skipped
    const owner = getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME);
    expect(owner?.managedByUs).toBe(true);
    expect(owner).toMatchObject({
      releaseId: "1.0.0",
      sourceUrl: "https://dev-c/shv.zip",
    });
    expect(owner?.installedAt).toEqual(expect.any(String));
    const fp = getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    expect(new Set((fp?.files ?? []).map((f) => f.rel))).toEqual(new Set(["ScriptHookV.dll", "dinput8.dll"]));
  });

  it("never claims a ScriptHookV the streamer already had", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "user-shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "user-loader");
    mockNetFetch(makeShvZip());
    const res = await installScriptHookV(gtaDir);
    expect(res.managedByUs).toBe(false);
    expect(getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME)).toMatchObject({ managedByUs: false, releaseId: "1.0.0" });
    expect(await gtaHandler.inspect!(gtaDir, makeGame())).toMatchObject({
      runtimePresent: true,
      runtimeBaselineRequired: false,
    });
  });

  it("does not advance release metadata when the official archive is incomplete", async () => {
    mockNetFetch(makeShvZip());
    await installScriptHookV(gtaDir);
    const before = getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME);
    const beforeShv = readFileSync(join(gtaDir, "ScriptHookV.dll"));
    const beforeLoader = readFileSync(join(gtaDir, "dinput8.dll"));

    vi.mocked(fetchLatestShv).mockResolvedValueOnce({ version: "2.0.0", downloadUrl: "https://dev-c/shv-2.zip" });
    const incomplete = new AdmZip();
    incomplete.addFile("bin/ScriptHookV.dll", Buffer.from("new-shv"));
    mockNetFetch(incomplete.toBuffer());

    await expect(installScriptHookV(gtaDir)).rejects.toThrow("missing dinput8.dll");
    expect(getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME)).toEqual(before);
    expect(readFileSync(join(gtaDir, "ScriptHookV.dll"))).toEqual(beforeShv);
    expect(readFileSync(join(gtaDir, "dinput8.dll"))).toEqual(beforeLoader);
  });

  it("rejects duplicate required entries before changing an existing runtime", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "existing-shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "existing-loader");
    const duplicate = new AdmZip(makeShvZip());
    duplicate.addFile("bin/scripthookv.DLL", Buffer.from("ambiguous-shv"));
    mockNetFetch(duplicate.toBuffer());

    await expect(installScriptHookV(gtaDir)).rejects.toThrow("duplicate ScriptHookV.dll");
    expect(readFileSync(join(gtaDir, "ScriptHookV.dll"), "utf8")).toBe("existing-shv");
    expect(readFileSync(join(gtaDir, "dinput8.dll"), "utf8")).toBe("existing-loader");
  });

  it("reaps old app-owned optional payload without touching pre-existing or modified files", async () => {
    const args = join(gtaDir, "args.txt");
    const trainer = join(gtaDir, "NativeTrainer.asi");
    const enhancedLoader = join(gtaDir, "xinput1_4.dll");
    const shv = join(gtaDir, "ScriptHookV.dll");
    const asiLoader = join(gtaDir, "dinput8.dll");
    writeFileSync(args, "streamer launch args");
    writeFileSync(trainer, "old app trainer");
    writeFileSync(enhancedLoader, "old app loader");
    writeFileSync(shv, "old app shv");
    writeFileSync(asiLoader, "old app asi loader");
    const priorFiles = [
      { rel: "args.txt", sha256: hashFile(args) ?? "", preexisted: true },
      { rel: "NativeTrainer.asi", sha256: hashFile(trainer) ?? "", preexisted: false },
      { rel: "xinput1_4.dll", sha256: hashFile(enhancedLoader) ?? "", preexisted: false },
      { rel: "ScriptHookV.dll", sha256: hashFile(shv) ?? "", preexisted: false },
      { rel: "dinput8.dll", sha256: hashFile(asiLoader) ?? "", preexisted: false },
    ];
    beginInstall(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    completeInstall(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME), priorFiles, SCRIPTHOOKV_RUNTIME);
    setRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME, { managedByUs: true, fingerprint: "old-runtime" });

    // Once edited, the trainer is no longer provably ours and must be preserved.
    writeFileSync(trainer, "streamer modified trainer");
    mockNetFetch(makeShvZip());
    await installScriptHookV(gtaDir);

    expect(readFileSync(args, "utf8")).toBe("streamer launch args");
    expect(readFileSync(trainer, "utf8")).toBe("streamer modified trainer");
    expect(existsSync(enhancedLoader)).toBe(false);
    const fp = getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    expect(new Set((fp?.files ?? []).map((file) => file.rel))).toEqual(new Set(["ScriptHookV.dll", "dinput8.dll"]));
  });

  it("preserves owned files across a retry so final uninstall can remove them", async () => {
    mockNetFetch(makeShvZip());
    await installScriptHookV(gtaDir);
    mockNetFetch(makeShvZip());
    await installScriptHookV(gtaDir);

    const fp = getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    expect(fp?.files.every((file) => file.preexisted === false)).toBe(true);

    mockModDownload(makeModZip());
    const game = makeGame();
    await gtaHandler.installMod!(gtaDir, game);
    await gtaHandler.uninstall!(gtaDir, game);
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(false);
    expect(existsSync(join(gtaDir, "dinput8.dll"))).toBe(false);
  });
});

describe("gtaHandler.uninstall", () => {
  it("removes our mod footprint hash-gated and clears install records", async () => {
    mockModDownload(makeModZip());
    const game = makeGame();
    await gtaHandler.installMod!(gtaDir, game);

    const res = await gtaHandler.uninstall!(gtaDir, game);
    expect(res.removed).toContain(MOD_ASI);
    expect(existsSync(join(gtaDir, MOD_ASI))).toBe(false);
    expect(getFootprint(gtaDir, GTA_ID)).toBeNull();
    expect(getInstall(GTA_ID)).toBeNull();
  });

  it("decrefs an owned ScriptHookV when its fingerprint matches and nothing else needs it", async () => {
    mockModDownload(makeModZip());
    const game = makeGame();
    await gtaHandler.installMod!(gtaDir, game);
    mockNetFetch(makeShvZip());
    await installScriptHookV(gtaDir); // we own SHV, footprint + fingerprint recorded

    await gtaHandler.uninstall!(gtaDir, game);
    // SHV removed (its footprint is hash-gated) and the ledger entry cleared — proving the synthetic
    // __runtime__ footprint keys did NOT inflate the refcount and block the decref.
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(false);
    expect(getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME)).toBeNull();
  });

  it("retries a locked args.txt cleanup after the first uninstall removes the required DLLs", async () => {
    const lockedCarryover = join(gtaDir, "args.txt");
    const shv = join(gtaDir, "ScriptHookV.dll");
    const asiLoader = join(gtaDir, "dinput8.dll");
    writeFileSync(lockedCarryover, "old app args");
    writeFileSync(shv, "old app shv");
    writeFileSync(asiLoader, "old app asi loader");
    beginInstall(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    completeInstall(
      gtaDir,
      gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME),
      [
        { rel: "args.txt", sha256: hashFile(lockedCarryover) ?? "", preexisted: false },
        { rel: "ScriptHookV.dll", sha256: hashFile(shv) ?? "", preexisted: false },
        { rel: "dinput8.dll", sha256: hashFile(asiLoader) ?? "", preexisted: false },
      ],
      SCRIPTHOOKV_RUNTIME,
    );
    setRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME, {
      managedByUs: true,
      fingerprint: `${hashFile(shv)}:${hashFile(asiLoader)}`,
      releaseId: "old-copy-all-runtime",
    });

    const unlink = vi.mocked(fs.promises.unlink);
    const realUnlink = unlink.getMockImplementation();
    if (!realUnlink) throw new Error("node:fs promises.unlink mock has no real implementation");
    // The update keeps (rewrites) our own args.txt rather than reaping it, so only the first
    // uninstall hits the lock.
    let lockedFailures = 1;
    unlink.mockImplementation(async (target) => {
      if (String(target) === lockedCarryover && lockedFailures > 0) {
        lockedFailures -= 1;
        throw new Error("EBUSY: resource busy or locked");
      }
      return realUnlink(target);
    });

    try {
      mockNetFetch(makeShvZip());
      await installScriptHookV(gtaDir);
      expect(
        new Set((getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME))?.files ?? []).map((f) => f.rel)),
      ).toEqual(new Set(["ScriptHookV.dll", "args.txt", "dinput8.dll"]));

      mockModDownload(makeModZip());
      const game = makeGame();
      await gtaHandler.installMod!(gtaDir, game);
      const first = await gtaHandler.uninstall!(gtaDir, game);
      expect(first.failed).toEqual(["args.txt"]);
      expect(existsSync(shv)).toBe(false);
      expect(existsSync(asiLoader)).toBe(false);
      expect(existsSync(lockedCarryover)).toBe(true);
      expect(getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME)?.fingerprint).toBe(SCRIPTHOOKV_CLEANUP_PENDING_FINGERPRINT);

      await gtaHandler.uninstall!(gtaDir, game);
      expect(existsSync(lockedCarryover)).toBe(false);
      expect(getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME)).toBeNull();
      expect(getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME))).toBeNull();
    } finally {
      unlink.mockImplementation(realUnlink);
    }
  });

  it("never removes a ScriptHookV we do not own", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "user-shv");
    mockModDownload(makeModZip());
    const game = makeGame();
    await gtaHandler.installMod!(gtaDir, game);

    await gtaHandler.uninstall!(gtaDir, game);
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(true);
  });

  it("transitional cleanup: removes a pre-split SHVDN install (ledger entry + files) hash-gated", async () => {
    // Simulate a pre-split rig: SHVDN on disk, footprinted under its synthetic key, owned by us —
    // exactly what the old installScriptHookVDotNet recorded. We no longer install SHVDN, but
    // uninstall must still self-clean these.
    const shvdnDll = join(gtaDir, "ScriptHookVDotNet3.dll");
    writeFileSync(shvdnDll, "shvdn-dll");
    beginInstall(gtaDir, gtaRuntimeFootprintKey(SHVDN_RUNTIME));
    completeInstall(
      gtaDir,
      gtaRuntimeFootprintKey(SHVDN_RUNTIME),
      [{ rel: "ScriptHookVDotNet3.dll", sha256: hashFile(shvdnDll) ?? "", preexisted: false }],
      undefined,
    );
    setRuntimeOwner(gtaDir, SHVDN_RUNTIME, { managedByUs: true, fingerprint: hashFile(shvdnDll) ?? "" });

    mockModDownload(makeModZip());
    const game = makeGame();
    await gtaHandler.installMod!(gtaDir, game);
    await gtaHandler.uninstall!(gtaDir, game);

    expect(existsSync(shvdnDll)).toBe(false);
    expect(getRuntimeOwner(gtaDir, SHVDN_RUNTIME)).toBeNull();
    expect(getFootprint(gtaDir, gtaRuntimeFootprintKey(SHVDN_RUNTIME))).toBeNull();
  });

  it("decrefs an owned ChaosMod V hash-gated (files + ledger cleared)", async () => {
    const game = makeChaosGame();
    mockNetFetch(makeShvZip());
    mockChaosModDownload(makeChaosModZip());
    await gtaHandler.ensureRuntime!(gtaDir, game); // we own SHV + ChaosMod
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(gtaDir, game);

    await gtaHandler.uninstall!(gtaDir, game);
    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(false);
    expect(existsSync(join(gtaDir, "chaosmod", "version.txt"))).toBe(false);
    expect(getRuntimeOwner(gtaDir, CHAOSMOD_RUNTIME)).toBeNull();
    expect(getFootprint(gtaDir, gtaRuntimeFootprintKey(CHAOSMOD_RUNTIME))).toBeNull();
  });

  it("leaves a streamer's own ChaosMod in place on uninstall", async () => {
    writeFileSync(join(gtaDir, "ChaosMod.asi"), "user-chaos");
    const game = makeChaosGame();
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(gtaDir, game);

    await gtaHandler.uninstall!(gtaDir, game);
    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(true);
    expect(readFileSync(join(gtaDir, "ChaosMod.asi"), "utf8")).toBe("user-chaos");
  });

  it("keeps an owned ScriptHookV when its on-disk fingerprint changed (game update replaced it)", async () => {
    mockModDownload(makeModZip());
    const game = makeGame();
    await gtaHandler.installMod!(gtaDir, game);
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "ours");
    setRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME, { managedByUs: true, fingerprint: "stale" });
    // Record a runtime footprint so removeRuntime would otherwise fire.
    const fp: Footprint = {
      status: "installed",
      files: [{ rel: "ScriptHookV.dll", sha256: hashFile(join(gtaDir, "ScriptHookV.dll")) ?? "", preexisted: false }],
    };
    beginInstall(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    completeInstall(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME), fp.files, SCRIPTHOOKV_RUNTIME);

    await gtaHandler.uninstall!(gtaDir, game);
    // Fingerprint mismatch ⇒ we don't touch it.
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(true);
  });
});

describe("read-only Epic/Rockstar install folders", () => {
  afterEach(() => {
    vi.mocked(ensureUserWritableInstallPath).mockClear();
  });

  it("asks for write access before installing the mod", async () => {
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(gtaDir, makeGame());
    expect(ensureUserWritableInstallPath).toHaveBeenCalledWith(gtaDir);
  });

  it("asks for write access before installing the runtime", async () => {
    mockNetFetch(makeShvZip());
    await gtaHandler.ensureRuntime!(gtaDir, makeGame());
    expect(ensureUserWritableInstallPath).toHaveBeenCalledWith(gtaDir);
  });

  it("asks for write access before uninstall and conflict recovery", async () => {
    await gtaHandler.uninstall!(gtaDir, makeGame());
    expect(ensureUserWritableInstallPath).toHaveBeenCalledWith(gtaDir);
    vi.mocked(ensureUserWritableInstallPath).mockClear();
    await gtaHandler.recoverConflicts!(gtaDir, makeGame());
    expect(ensureUserWritableInstallPath).toHaveBeenCalledWith(gtaDir);
  });

  it("does not extract the mod when the folder stays read-only", async () => {
    vi.mocked(ensureUserWritableInstallPath).mockRejectedValueOnce(new InstallPathNotWritableError("cancelled"));
    await expect(gtaHandler.installMod!(gtaDir, makeGame())).rejects.toMatchObject({
      code: "INSTALL_PATH_WRITE_CANCELLED",
    });
    expect(getFootprint(gtaDir, GTA_ID)).toBeNull();
    expect(vi.mocked(net.fetch)).not.toHaveBeenCalled();
  });

  it("does not download ScriptHookV when the folder stays read-only", async () => {
    vi.mocked(fetchLatestShv).mockClear();
    vi.mocked(net.fetch).mockClear();
    vi.mocked(ensureUserWritableInstallPath).mockRejectedValueOnce(new InstallPathNotWritableError("failed"));
    await expect(gtaHandler.ensureRuntime!(gtaDir, makeGame())).rejects.toMatchObject({
      code: "INSTALL_PATH_NOT_WRITABLE",
    });
    expect(fetchLatestShv).not.toHaveBeenCalled();
    expect(vi.mocked(net.fetch)).not.toHaveBeenCalled();
  });
});

describe("anti-cheat × non-Steam store gate (GTA V is on Game Pass)", () => {
  /** GTA V's real BattlEye config — the SKU shape whose non-Steam copies must be refused. */
  function makeBattlEyeGame(): Game {
    const game = makeGame();
    (game.engineConfig as Record<string, unknown>).antiCheat = {
      type: "launch-flag",
      flag: "-nobattleye",
      steamAppId: "271590",
      label: "BattlEye",
    };
    return game;
  }

  afterEach(() => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(false);
  });

  it("refuses to install ScriptHookV into a manually-picked Game Pass copy", async () => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(gtaHandler.ensureRuntime!(gtaDir, makeBattlEyeGame())).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(false);
    expect(vi.mocked(net.fetch)).not.toHaveBeenCalled();
  });

  it("refuses to install the mod plugin into a Game Pass copy", async () => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(gtaHandler.installMod!(gtaDir, makeBattlEyeGame())).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
    expect(getFootprint(gtaDir, GTA_ID)).toBeNull();
  });

  it("refuses to launch a Game Pass copy rather than bootstrapping a BattlEye opt-out that isn't there", async () => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(gtaHandler.launch!(gtaDir, makeBattlEyeGame())).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("leaves a SKU with no declared anti-cheat untouched on a non-Steam path", async () => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    mockNetFetch(makeShvZip());

    await expect(gtaHandler.ensureRuntime!(gtaDir, makeGame())).resolves.toMatchObject({
      runtime: SCRIPTHOOKV_RUNTIME,
    });
  });

  /** The Legacy copy indexed by an Epic launcher `.item` manifest. */
  function mockEpicOwnedInstall(): void {
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue({
      displayName: "Grand Theft Auto V",
      installLocation: gtaDir,
      appName: "9d2d0eb64d5c44529cece33fe2a46482",
      catalogNamespace: "0584d2013f0149a791e7b9bad0eec102",
      catalogItemId: "b30b6d1b4dfd4dcc93b5490be5e094e5",
      launchExecutable: "PlayGTAV.exe",
    });
  }

  it("refuses an Epic copy of a BattlEye SKU with no declared Epic SKU", async () => {
    mockEpicOwnedInstall();

    await expect(gtaHandler.ensureRuntime!(gtaDir, makeBattlEyeGame())).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
    expect(vi.mocked(net.fetch)).not.toHaveBeenCalled();
  });

  it("a declared Epic SKU (antiCheat: null — BattlEye opt-out is user-set) passes the gate and launches via Epic", async () => {
    mockEpicOwnedInstall();
    const game = makeBattlEyeGame();
    (game.engineConfig as Record<string, unknown>).stores = {
      epic: { antiCheat: null, launch: "epic-launcher-uri" },
    };
    mockNetFetch(makeShvZip());

    await expect(gtaHandler.ensureRuntime!(gtaDir, game)).resolves.toMatchObject({
      runtime: SCRIPTHOOKV_RUNTIME,
    });
    await expect(gtaHandler.launch!(gtaDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith("epic://launch/9d2d0eb64d5c44529cece33fe2a46482");
  });

  it("degrades a stores block this build's schema doesn't know to UNDECLARED — Epic copies blocked, not bricked", async () => {
    // Forward-compat pin (wire-format freeze, see storeOverlaySchema): the catalog is served to
    // every installed client, so a future stores shape must never invalidate the whole
    // engine_config. cfgOf strips the unparseable block; the anti-cheat gate then sees no trusted
    // declaration and refuses the Epic copy exactly as if nothing were declared.
    mockEpicOwnedInstall();
    const game = makeBattlEyeGame();
    (game.engineConfig as Record<string, unknown>).stores = {
      epic: { antiCheat: { type: "launch-flag", flag: "-nobattleye", label: "BattlEye" }, launch: "epic-launcher-uri" },
    };

    await expect(gtaHandler.installMod!(gtaDir, game)).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
    expect(getFootprint(gtaDir, GTA_ID)).toBeNull();
  });

  it("an unknown stores shape never breaks the game's non-Epic copies (Steam fleet safety)", async () => {
    // The same unknown stores block, but the install path is NOT an Epic (or Xbox) copy: setup
    // must proceed normally. This is the regression the wire-format freeze exists to prevent —
    // a catalog evolution bricking every SKU of the game on un-upgraded clients.
    const game = makeBattlEyeGame();
    (game.engineConfig as Record<string, unknown>).stores = {
      epic: { antiCheat: { type: "launch-flag", flag: "-nobattleye", label: "BattlEye" }, launch: "epic-launcher-uri" },
    };
    mockNetFetch(makeShvZip());

    await expect(gtaHandler.ensureRuntime!(gtaDir, game)).resolves.toMatchObject({
      runtime: SCRIPTHOOKV_RUNTIME,
    });
  });
});

describe("gtaHandler.ensureRuntime", () => {
  it("installs ScriptHookV only for a SKU with no pinned prerequisite (SHVDN stays retired)", async () => {
    mockNetFetch(makeShvZip()); // installScriptHookV — the ONLY expected download
    const res = await gtaHandler.ensureRuntime!(gtaDir, makeGame());
    expect(res.runtime).toBe(SCRIPTHOOKV_RUNTIME);
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(true);
    expect(existsSync(join(gtaDir, "ScriptHookVDotNet3.dll"))).toBe(false);
    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(false);
    expect(vi.mocked(net.fetch)).toHaveBeenCalledTimes(1);
  });

  it("auto-installs the manifest-pinned ChaosMod V for the Chaos Mode SKU (root README skipped)", async () => {
    mockNetFetch(makeShvZip());
    mockChaosModDownload(makeChaosModZip());
    await gtaHandler.ensureRuntime!(gtaDir, makeChaosGame());

    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(true);
    expect(existsSync(join(gtaDir, "chaosmod", "version.txt"))).toBe(true);
    expect(existsSync(join(gtaDir, "README.txt"))).toBe(false); // zip's root doc never claimed

    // Pinned URL — no "latest" resolution.
    expect(vi.mocked(downloadFile)).toHaveBeenCalledWith(
      "https://github.com/gta-chaos-mod/ChaosModV/releases/download/2.2.1/chaosmod.zip",
      expect.stringMatching(/chaosmod-\d+\.zip$/),
    );

    const owner = getRuntimeOwner(gtaDir, CHAOSMOD_RUNTIME);
    expect(owner?.managedByUs).toBe(true);
    const fp = getFootprint(gtaDir, gtaRuntimeFootprintKey(CHAOSMOD_RUNTIME));
    expect(new Set((fp?.files ?? []).map((f) => f.rel))).toEqual(
      new Set(["ChaosMod.asi", "chaosmod/version.txt", "chaosmod/README/credits.txt"]),
    );
  });

  it("rejects a pinned ChaosMod asset whose ASI digest does not match the manifest", async () => {
    const zip = new AdmZip();
    zip.addFile("ChaosMod.asi", Buffer.from("unexpected-build"));
    mockNetFetch(makeShvZip());
    mockChaosModDownload(zip.toBuffer());

    await expect(gtaHandler.ensureRuntime!(gtaDir, makeChaosGame())).rejects.toThrow(
      "failed compatibility verification",
    );
    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(false);
  });

  it("zip-slip entries in the ChaosMod release never escape the GTA root", async () => {
    const zip = new AdmZip();
    zip.addFile("ChaosMod.asi", Buffer.from("chaos-asi"));
    // Passes the chaosmod/ prefix filter but resolves outside the install root.
    zip.addFile("chaosmod/../../evil.txt", Buffer.from("escape"));
    mockNetFetch(makeShvZip());
    mockChaosModDownload(zip.toBuffer());
    await gtaHandler.ensureRuntime!(gtaDir, makeChaosGame());

    expect(existsSync(join(gtaDir, "..", "evil.txt"))).toBe(false);
    const fp = getFootprint(gtaDir, gtaRuntimeFootprintKey(CHAOSMOD_RUNTIME));
    expect((fp?.files ?? []).map((f) => f.rel)).toEqual(["ChaosMod.asi"]);
  });

  it("never overwrites or claims a streamer's own ChaosMod install", async () => {
    writeFileSync(join(gtaDir, "ChaosMod.asi"), "user-chaos");
    mockNetFetch(makeShvZip()); // SHV is still the only download — ChaosMod fetch must be skipped
    await gtaHandler.ensureRuntime!(gtaDir, makeChaosGame());

    expect(vi.mocked(net.fetch)).toHaveBeenCalledTimes(1);
    expect(readFileSync(join(gtaDir, "ChaosMod.asi"), "utf8")).toBe("user-chaos");
    expect(getRuntimeOwner(gtaDir, CHAOSMOD_RUNTIME)).toBeNull();
    expect(getFootprint(gtaDir, gtaRuntimeFootprintKey(CHAOSMOD_RUNTIME))).toBeNull();
  });

  it("retries a throttled ChaosMod V download and succeeds on the third attempt", async () => {
    // Only the retry delay is faked: the SHV step before it hashes in the worker (real I/O), so the
    // retry timers are armed after an unknown number of real event-loop turns.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    mockNetFetch(makeShvZip());
    vi.mocked(downloadFile)
      .mockRejectedValueOnce(new Error("Download failed with status 429"))
      .mockRejectedValueOnce(new Error("Download failed with status 429"))
      .mockImplementationOnce(async (_url, dest) => {
        writeFileSync(dest, makeChaosModZip());
      });

    let settled = false;
    const install = gtaHandler.ensureRuntime!(gtaDir, makeChaosGame()).finally(() => {
      settled = true;
    });
    while (!settled) {
      await new Promise((resolve) => setImmediate(resolve));
      await vi.advanceTimersByTimeAsync(1_000);
    }
    await install;

    expect(downloadFile).toHaveBeenCalledTimes(3);
    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(true);
  });
});

describe("gtaHandler San Andreas runtime", () => {
  it("installs the pinned CLEO core, IniFiles plugin, and loader with a hashed footprint", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);

    const result = await gtaHandler.ensureRuntime!(gtaDir, fixture.game);

    expect(result).toEqual({ success: true, runtime: CLEO_REDUX_RUNTIME, managedByUs: true });
    expect(readFileSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/version.dll`.split("/")))).toEqual(
      fixture.loaderBinary,
    );
    expect(readFileSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`.split("/")))).toEqual(
      fixture.cleoBinary,
    );
    expect(
      readFileSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/IniFiles64.cleo`.split("/"))),
    ).toEqual(fixture.iniFilesBinary);
    expect(readFileSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`.split("/")))).toEqual(
      fixture.inputBinary,
    );
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Events64.cleo`.split("/")))).toBe(
      false,
    );
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_REDUX_LICENSE.txt`.split("/")))).toBe(true);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/ULTIMATE_ASI_LOADER_LICENSE.txt`.split("/")))).toBe(
      true,
    );
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toMatchObject({
      managedByUs: true,
      releaseId: "1.5.0+ual-9.7.2",
    });
    expect(getFootprint(gtaDir, gtaRuntimeFootprintKey(CLEO_REDUX_RUNTIME))?.files).toHaveLength(7);
  });

  it("rejects a runtime archive hash mismatch before writing anything", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    const game = makeSanAndreasGame({
      cleoArchiveSha256: "0".repeat(64),
      cleoRuntimeSha256: digest(fixture.cleoBinary),
      iniFilesSha256: digest(fixture.iniFilesBinary),
      inputSha256: digest(fixture.inputBinary),
      loaderArchiveSha256: digest(fixture.loaderArchive),
      loaderSha256: digest(fixture.loaderBinary),
    });
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);

    await expect(gtaHandler.ensureRuntime!(gtaDir, game)).rejects.toThrow("archive failed SHA-256 verification");
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/version.dll`.split("/")))).toBe(false);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`.split("/")))).toBe(false);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
  });

  it("rejects an Input plugin hash mismatch before writing the runtime", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    const game = makeSanAndreasGame({
      cleoArchiveSha256: digest(fixture.cleoArchive),
      cleoRuntimeSha256: digest(fixture.cleoBinary),
      iniFilesSha256: digest(fixture.iniFilesBinary),
      inputSha256: "0".repeat(64),
      loaderArchiveSha256: digest(fixture.loaderArchive),
      loaderSha256: digest(fixture.loaderBinary),
    });
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);

    await expect(gtaHandler.ensureRuntime!(gtaDir, game)).rejects.toThrow(
      "CLEO Redux Input plugin failed SHA-256 verification",
    );
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`.split("/")))).toBe(
      false,
    );
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
  });

  it("respects a complete streamer-managed CLEO stack without downloading or claiming it", async () => {
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/version.dll`, "streamer-loader");
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`, "streamer-cleo");
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/IniFiles64.cleo`, "streamer-ini");
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`, "streamer-input");
    const game = makeSanAndreasGame();

    await expect(gtaHandler.ensureRuntime!(gtaDir, game)).resolves.toEqual({
      success: true,
      runtime: CLEO_REDUX_RUNTIME,
      managedByUs: false,
    });
    expect(downloadFile).not.toHaveBeenCalled();
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
    await expect(gtaHandler.inspect!(gtaDir, game)).resolves.toMatchObject({
      runtimePresent: true,
      runtimeManagedByUs: false,
      runtimeNeedsRepair: false,
    });
  });

  it("detects and repairs an owned runtime missing Input64", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);
    await gtaHandler.ensureRuntime!(gtaDir, fixture.game);
    const inputPath = join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`.split("/"));
    rmSync(inputPath);

    await expect(gtaHandler.inspect!(gtaDir, fixture.game)).resolves.toMatchObject({
      runtimePresent: false,
      runtimeNeedsRepair: true,
    });

    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);
    await gtaHandler.ensureRuntime!(gtaDir, fixture.game);
    expect(readFileSync(inputPath)).toEqual(fixture.inputBinary);
    await expect(gtaHandler.inspect!(gtaDir, fixture.game)).resolves.toMatchObject({
      runtimePresent: true,
      runtimeNeedsRepair: false,
    });
  });

  it("uninstalls owned runtime/mod files while preserving a pre-existing loader", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/version.dll`, fixture.loaderBinary);
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);
    await gtaHandler.ensureRuntime!(gtaDir, fixture.game);
    mockModDownload(makeSanAndreasModZip());
    await gtaHandler.installMod!(gtaDir, fixture.game);

    const result = await gtaHandler.uninstall!(gtaDir, fixture.game);

    expect(result.failed).toEqual([]);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/version.dll`.split("/")))).toBe(true);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`.split("/")))).toBe(false);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`.split("/")))).toBe(
      false,
    );
    for (const rel of SAN_ANDREAS_MOD_FILES) expect(existsSync(join(gtaDir, ...rel.split("/")))).toBe(false);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
  });

  it("keeps the shared runtime and a sibling San Andreas mode when one mode is uninstalled", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    const sibling = makeSecondSanAndreasMode();
    const siblingFiles = SECOND_SAN_ANDREAS_MOD_FILES;
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);
    await gtaHandler.ensureRuntime!(gtaDir, fixture.game);

    mockModDownload(makeSanAndreasModZip());
    await gtaHandler.installMod!(gtaDir, fixture.game);
    mockModDownload(makeSanAndreasModZipFor(siblingFiles));
    await gtaHandler.installMod!(gtaDir, sibling);

    const firstRemoval = await gtaHandler.uninstall!(gtaDir, fixture.game);

    expect(firstRemoval.failed).toEqual([]);
    for (const rel of SAN_ANDREAS_MOD_FILES) expect(existsSync(join(gtaDir, ...rel.split("/")))).toBe(false);
    for (const rel of siblingFiles) expect(existsSync(join(gtaDir, ...rel.split("/")))).toBe(true);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`.split("/")))).toBe(true);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`.split("/")))).toBe(true);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).not.toBeNull();

    const secondRemoval = await gtaHandler.uninstall!(gtaDir, sibling);
    expect(secondRemoval.failed).toEqual([]);
    for (const rel of siblingFiles) expect(existsSync(join(gtaDir, ...rel.split("/")))).toBe(false);
    expect(existsSync(join(gtaDir, ...`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`.split("/")))).toBe(false);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
  });
});

describe("gtaHandler.inspect", () => {
  it("requires every San Andreas mod file, not only the native bridge", async () => {
    const game = makeSanAndreasGame();
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/version.dll`, "loader");
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`, "cleo");
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/IniFiles64.cleo`, "ini");
    writeRelative(gtaDir, `${SAN_ANDREAS_BINARIES}/CLEO/CLEO_PLUGINS/Input64.cleo`, "input");
    writeRelative(gtaDir, SAN_ANDREAS_MOD_FILES[0], "bridge-only");

    await expect(gtaHandler.inspect!(gtaDir, game)).resolves.toMatchObject({
      installed: false,
      runtimePresent: true,
    });

    for (const [index, rel] of SAN_ANDREAS_MOD_FILES.slice(1).entries()) {
      writeRelative(gtaDir, rel, `mod-file-${index}`);
    }
    await expect(gtaHandler.inspect!(gtaDir, game)).resolves.toMatchObject({
      installed: true,
      runtimePresent: true,
    });
  });

  it("detects two active ASI loaders without treating unrelated third-party plugins as conflicts", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    writeFileSync(join(gtaDir, "dsound.dll"), "second-loader");
    writeFileSync(join(gtaDir, "SomeOtherMod.asi"), "legitimate-third-party-mod");

    const state = await gtaHandler.inspect!(gtaDir, makeGame());
    expect(state.conflicts).toEqual([
      expect.objectContaining({
        code: "gta-multiple-asi-loaders",
        paths: ["dsound.dll"],
        recoverable: true,
      }),
    ]);
  });

  it("detects a ChaosMod binary that does not match the manifest-pinned bridge signatures", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    writeFileSync(join(gtaDir, "ChaosMod.asi"), "wrong-chaos-build");

    const state = await gtaHandler.inspect!(gtaDir, makeChaosGame());
    expect(state.runtimePresent).toBe(false);
    expect(state.runtimeNeedsRepair).toBe(true);
    expect(state.conflicts).toEqual([
      expect.objectContaining({ code: "gta-incompatible-chaosmod", paths: ["ChaosMod.asi"] }),
    ]);
  });

  it("requires ScriptHookV and the ASI Loader, and keys 'installed' off the configured modPlugin", async () => {
    const game = makeGame();
    let state = await gtaHandler.inspect!(gtaDir, game);
    expect(state.runtimePresent).toBe(false); // SHV missing

    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    writeFileSync(join(gtaDir, "HypeMyStreamChiliad.asi"), "mod");
    state = await gtaHandler.inspect!(gtaDir, game);
    expect(state.runtimePresent).toBe(true); // SHVDN absence is irrelevant
    expect(state.runtimeBaselineRequired).toBe(true); // pre-version-tracking install
    expect(state.installed).toBe(true);
  });

  it("folds the pinned ChaosMod V into runtimePresent for the Chaos Mode SKU", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    const game = makeChaosGame();
    let state = await gtaHandler.inspect!(gtaDir, game);
    expect(state.runtimePresent).toBe(false); // SHV alone is not enough — ChaosMod is pinned

    writeFileSync(join(gtaDir, "ChaosMod.asi"), "chaos-asi");
    state = await gtaHandler.inspect!(gtaDir, game);
    expect(state.runtimePresent).toBe(true);
  });

  it("requires a baseline for an old managed entry and clears it after an explicit update", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "old-shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "old-loader");
    setRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME, { managedByUs: true, fingerprint: "legacy" });

    let state = await gtaHandler.inspect!(gtaDir, makeGame());
    expect(state.runtimeBaselineRequired).toBe(true);

    mockNetFetch(makeShvZip());
    await gtaHandler.ensureRuntime!(gtaDir, makeGame());
    state = await gtaHandler.inspect!(gtaDir, makeGame());
    expect(state).toMatchObject({ runtimePresent: true, runtimeBaselineRequired: false, runtimeNeedsRepair: false });
    expect(state.runtimeReleaseId).toBe("1.0.0");
  });

  it("marks a partial or hash-mismatched recorded runtime as damaged and baseline-required", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "partial");
    let state = await gtaHandler.inspect!(gtaDir, makeGame());
    expect(state).toMatchObject({ runtimePresent: false, runtimeBaselineRequired: true, runtimeNeedsRepair: true });

    mockNetFetch(makeShvZip());
    await gtaHandler.ensureRuntime!(gtaDir, makeGame());
    writeFileSync(join(gtaDir, "dinput8.dll"), "tampered");
    state = await gtaHandler.inspect!(gtaDir, makeGame());
    expect(state).toMatchObject({ runtimePresent: false, runtimeBaselineRequired: true, runtimeNeedsRepair: true });
  });

  it("shares one path-level runtime baseline across GTA SKUs", async () => {
    mockNetFetch(makeShvZip());
    await gtaHandler.ensureRuntime!(gtaDir, makeGame());
    const secondSku = { ...makeGame(), id: "gta-second", name: "GTA V: Second Mode" };

    expect(await gtaHandler.inspect!(gtaDir, secondSku)).toMatchObject({
      runtimePresent: true,
      runtimeReleaseId: "1.0.0",
      runtimeBaselineRequired: false,
    });
  });
});

describe("gtaHandler.recoverConflicts", () => {
  it("quarantines only implicated files and restores the pinned ChaosMod build", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    writeFileSync(join(gtaDir, "dsound.dll"), "second-loader");
    writeFileSync(join(gtaDir, "ChaosMod.asi"), "wrong-chaos-build");
    fs.mkdirSync(join(gtaDir, "chaosmod"), { recursive: true });
    writeFileSync(join(gtaDir, "chaosmod", "customer-settings.ini"), "custom=true");
    writeFileSync(join(gtaDir, "SomeOtherMod.asi"), "untouched");
    mockChaosModDownload(makeChaosModZip());

    const result = await gtaHandler.recoverConflicts!(gtaDir, makeChaosGame());

    expect(result.status).toBe("complete");
    expect(result.repairFailed).toBe(false);
    expect(result.failed).toEqual([]);
    expect(new Set(result.quarantined)).toEqual(new Set(["dsound.dll", "ChaosMod.asi", "chaosmod"]));
    expect(result.backupPath).toBeTruthy();
    expect(readFileSync(join(gtaDir, result.backupPath!, "dsound.dll"), "utf8")).toBe("second-loader");
    expect(readFileSync(join(gtaDir, result.backupPath!, "ChaosMod.asi"), "utf8")).toBe("wrong-chaos-build");
    expect(readFileSync(join(gtaDir, result.backupPath!, "chaosmod", "customer-settings.ini"), "utf8")).toBe(
      "custom=true",
    );
    expect(readFileSync(join(gtaDir, "ChaosMod.asi"), "utf8")).toBe("chaos-asi");
    expect(readFileSync(join(gtaDir, "SomeOtherMod.asi"), "utf8")).toBe("untouched");
    expect((await gtaHandler.inspect!(gtaDir, makeChaosGame())).conflicts).toEqual([]);
  });

  it("returns backup details when one conflict is quarantined but another move fails", async () => {
    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    writeFileSync(join(gtaDir, "dsound.dll"), "second-loader");
    writeFileSync(join(gtaDir, "ChaosMod.asi"), "wrong-chaos-build");
    fs.mkdirSync(join(gtaDir, "chaosmod"), { recursive: true });
    writeFileSync(join(gtaDir, "chaosmod", "customer-settings.ini"), "custom=true");

    const rename = vi.mocked(fs.renameSync);
    const realRename = rename.getMockImplementation();
    if (!realRename) throw new Error("Expected the filesystem mock to retain its real rename implementation");
    rename.mockImplementationOnce(realRename).mockImplementationOnce(() => {
      throw new Error("locked");
    });

    const result = await gtaHandler.recoverConflicts!(gtaDir, makeChaosGame());

    expect(result).toMatchObject({
      status: "partial",
      quarantined: ["dsound.dll"],
      failed: ["ChaosMod.asi", "chaosmod"],
      repairFailed: false,
    });
    expect(result.backupPath).toBeTruthy();
    expect(readFileSync(join(gtaDir, result.backupPath!, "dsound.dll"), "utf8")).toBe("second-loader");
    expect(readFileSync(join(gtaDir, "ChaosMod.asi"), "utf8")).toBe("wrong-chaos-build");
    expect(downloadFile).not.toHaveBeenCalled();
  });

  it("returns the backup when restoring the supported runtime fails after quarantine", async () => {
    writeFileSync(join(gtaDir, "ChaosMod.asi"), "wrong-chaos-build");
    fs.mkdirSync(join(gtaDir, "chaosmod"), { recursive: true });
    writeFileSync(join(gtaDir, "chaosmod", "customer-settings.ini"), "custom=true");
    const incompatibleRelease = new AdmZip();
    incompatibleRelease.addFile("ChaosMod.asi", Buffer.from("unexpected-release-build"));
    incompatibleRelease.addFile("chaosmod/version.txt", Buffer.from("unexpected"));
    mockChaosModDownload(incompatibleRelease.toBuffer());

    const result = await gtaHandler.recoverConflicts!(gtaDir, makeChaosGame());

    expect(result).toMatchObject({
      status: "partial",
      quarantined: ["ChaosMod.asi", "chaosmod"],
      failed: [],
      repairFailed: true,
    });
    expect(result.backupPath).toBeTruthy();
    expect(readFileSync(join(gtaDir, result.backupPath!, "ChaosMod.asi"), "utf8")).toBe("wrong-chaos-build");
    expect(existsSync(join(gtaDir, "ChaosMod.asi"))).toBe(false);
    expect(downloadFile).toHaveBeenCalledTimes(1);
  });

  it("is a no-op when the detector finds no deterministic conflict", async () => {
    writeFileSync(join(gtaDir, "SomeOtherMod.asi"), "untouched");
    await expect(gtaHandler.recoverConflicts!(gtaDir, makeGame())).resolves.toEqual({
      status: "complete",
      quarantined: [],
      failed: [],
      backupPath: null,
      repairFailed: false,
    });
    expect(readFileSync(join(gtaDir, "SomeOtherMod.asi"), "utf8")).toBe("untouched");
  });
});

describe("gtaHandler.detect", () => {
  it("resolves the Steam install for the configured app id and returns the game's own id", async () => {
    vi.mocked(findSteamGameInstallPath).mockImplementation(async (appId: string) =>
      appId === "271590" ? gtaDir : null,
    );
    const installs = await gtaHandler.detect!(makeGame());
    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ gameId: GTA_ID, path: gtaDir, label: "Steam" });
  });

  it("rejects an Enhanced folder returned for Steam's Legacy app id", async () => {
    writeFileSync(join(gtaDir, "GTA5_Enhanced.exe"), "");
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);

    await expect(gtaHandler.detect!(makeGame())).resolves.toEqual([]);
  });

  it("detects an Epic Legacy install and ignores an Epic Enhanced install", async () => {
    const enhancedDir = mkdtempSync(join(tmpdir(), "gta-enhanced-"));
    writeFileSync(join(enhancedDir, "GTA5.exe"), "");
    writeFileSync(join(enhancedDir, "GTA5_Enhanced.exe"), "");
    vi.mocked(listEpicInstalledApps).mockResolvedValue([
      { installLocation: enhancedDir, appName: "enhanced" },
      { installLocation: gtaDir, appName: "legacy" },
    ] as Awaited<ReturnType<typeof listEpicInstalledApps>>);

    try {
      const installs = await gtaHandler.detect!(makeGame());
      expect(installs).toHaveLength(1);
      expect(installs[0]).toMatchObject({ gameId: GTA_ID, path: gtaDir, label: "Epic Games", source: "epic" });
    } finally {
      rmSync(enhancedDir, { recursive: true, force: true });
    }
  });

  it("falls back to a Legacy install registered by Rockstar Games Launcher", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(gtaDir);

    const installs = await gtaHandler.detect!(makeGame());

    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ gameId: GTA_ID, path: gtaDir, label: "Rockstar Games", source: "rockstar" });
    expect(installs[0]?.details).toContain("Legacy Edition");
  });

  it("lists both copies when a user owns GTA V Legacy on Steam and Rockstar", async () => {
    const rockstarDir = mkdtempSync(join(tmpdir(), "gta-rockstar-copy-"));
    try {
      writeFileSync(join(rockstarDir, "GTA5.exe"), "");
      vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);
      vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(rockstarDir);

      const installs = await gtaHandler.detect!(makeGame());

      expect(installs.map(({ label, source, path }) => ({ label, source, path }))).toEqual([
        { label: "Steam", source: "steam", path: gtaDir },
        { label: "Rockstar Games", source: "rockstar", path: rockstarDir },
      ]);
    } finally {
      rmSync(rockstarDir, { recursive: true, force: true });
    }
  });

  it("does not duplicate a Steam install also registered with Rockstar Launcher", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);
    vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(gtaDir);

    const installs = await gtaHandler.detect!(makeGame());

    expect(installs).toHaveLength(1);
    expect(installs[0]?.label).toBe("Steam");
  });

  it("finds San Andreas through Epic's stable AppName", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    vi.mocked(findEpicGameInstallPathByAppName).mockResolvedValue(gtaDir);
    vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(null);

    const installs = await gtaHandler.detect!(makeSanAndreasGame());

    expect(findEpicGameInstallPathByAppName).toHaveBeenCalledWith("0828ecd4297c4f89bfcc45420e695b67");
    expect(installs).toEqual([
      expect.objectContaining({
        gameId: SAN_ANDREAS_ID,
        path: gtaDir,
        label: "Epic Games",
        source: "epic",
      }),
    ]);
  });

  it("uses title-specific Rockstar markers and deduplicates a path already found by Steam", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);
    vi.mocked(findEpicGameInstallPathByAppName).mockResolvedValue(gtaDir);
    vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(gtaDir);

    const installs = await gtaHandler.detect!(makeSanAndreasGame());

    expect(findRockstarGtaInstallPath).toHaveBeenCalledWith({
      markerPaths: ["PlayGTASanAndreas.exe", `${SAN_ANDREAS_BINARIES}/SanAndreas.exe`],
    });
    expect(installs).toHaveLength(1);
    expect(installs[0]?.label).toBe("Steam");
  });
});

describe("gtaHandler.validateInstallPath", () => {
  it("accepts GTA V Legacy and rejects Enhanced or non-game folders", () => {
    rmSync(join(gtaDir, "GTA5.exe"));
    expect(gtaHandler.validateInstallPath!(gtaDir, makeGame())).toContain("Legacy");

    writeFileSync(join(gtaDir, "GTA5.exe"), "");
    expect(gtaHandler.validateInstallPath!(gtaDir, makeGame())).toBeNull();

    writeFileSync(join(gtaDir, "GTA5_Enhanced.exe"), "");
    expect(gtaHandler.validateInstallPath!(gtaDir, makeGame())).toContain("Enhanced");
  });

  it("refuses runtime installation into a manually selected Enhanced folder", async () => {
    writeFileSync(join(gtaDir, "GTA5_Enhanced.exe"), "");

    await expect(gtaHandler.ensureRuntime!(gtaDir, makeGame())).rejects.toThrow(
      "Select the GTA V Legacy folder containing GTA5.exe. GTA V Enhanced has its own entry",
    );
    expect(net.fetch).not.toHaveBeenCalled();
  });

  it("leaves the separate San Andreas profile validation unchanged", () => {
    expect(gtaHandler.validateInstallPath!(gtaDir, makeSanAndreasGame())).toBeNull();
  });
});

describe("gtaHandler.launch", () => {
  it("keeps the Steam URI launch path for an unclassified recorded install", async () => {
    rmSync(join(gtaDir, "GTA5.exe"));
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null); // enhanced not found → legacy
    await gtaHandler.launch!(gtaDir, makeGame());
    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith("steam://run/271590");
  });

  it("launches a Rockstar install through PlayGTAV.exe", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    const launcher = join(gtaDir, "PlayGTAV.exe");
    writeFileSync(join(gtaDir, "GTA5.exe"), "");
    writeFileSync(launcher, "");
    vi.mocked(shell.openPath).mockResolvedValue("");

    await gtaHandler.launch!(gtaDir, makeGame());

    expect(vi.mocked(shell.openPath)).toHaveBeenCalledWith(launcher);
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("launches an Epic Legacy install through Epic Games Launcher", async () => {
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue({
      installLocation: gtaDir,
      appName: "legacy",
    } as Awaited<ReturnType<typeof findEpicAppByInstallPath>>);

    await gtaHandler.launch!(gtaDir, makeGame());

    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith("epic://launch/legacy");
    expect(vi.mocked(shell.openPath)).not.toHaveBeenCalled();
  });

  it("launches a San Andreas Steam copy through app 1547000", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);

    await gtaHandler.launch!(gtaDir, makeSanAndreasGame());

    expect(shell.openExternal).toHaveBeenCalledWith("steam://run/1547000");
    expect(findEpicAppByInstallPath).not.toHaveBeenCalled();
  });

  it("launches an Epic-owned San Andreas copy through its catalog URI", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    const epicApp = {
      displayName: "Grand Theft Auto: San Andreas – The Definitive Edition",
      installLocation: gtaDir,
      appName: "0828ecd4297c4f89bfcc45420e695b67",
      catalogNamespace: "3262906d93334603b399e106492b1217",
      catalogItemId: "a097ab8e676049db937cf49bba91dcf6",
      launchExecutable: "PlayGTASanAndreas.exe",
    };
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(epicApp);

    await gtaHandler.launch!(gtaDir, makeSanAndreasGame());

    expect(epicLaunchUrl).toHaveBeenCalledWith(epicApp);
    expect(shell.openExternal).toHaveBeenCalledWith(`epic://launch/${epicApp.appName}`);
  });

  it("uses only PlayGTASanAndreas.exe for an unclassified Rockstar/manual copy", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(null);
    writeFileSync(join(gtaDir, "GTA5.exe"), "wrong-title");
    const launcher = join(gtaDir, "PlayGTASanAndreas.exe");
    writeFileSync(launcher, "launcher");
    vi.mocked(shell.openPath).mockResolvedValue("");

    await gtaHandler.launch!(gtaDir, makeSanAndreasGame());

    expect(shell.openPath).toHaveBeenCalledWith(launcher);
    expect(shell.openPath).not.toHaveBeenCalledWith(join(gtaDir, "GTA5.exe"));
  });
});

describe("gtaHandler.fetchRuntimeLatest", () => {
  it("returns the pinned San Andreas runtime pair without querying ScriptHookV", async () => {
    await expect(gtaHandler.fetchRuntimeLatest!(makeSanAndreasGame())).resolves.toEqual({
      releaseId: "1.5.0+ual-9.7.2",
      displayVersion: "CLEO Redux 1.5.0 + Ultimate ASI Loader 9.7.2",
    });
    expect(fetchLatestShv).not.toHaveBeenCalled();
  });

  it("keeps the existing ScriptHookV lookup for GTA V", async () => {
    await expect(gtaHandler.fetchRuntimeLatest!(makeGame())).resolves.toEqual({
      releaseId: "1.0.0",
      displayVersion: "1.0.0",
    });
    expect(fetchLatestShv).toHaveBeenCalledTimes(1);
  });
});

describe("gtaHandler runtime keys", () => {
  it("exposes the SHV + ChaosMod keys plus the transitional SHVDN key (cleanup-only, Phase 4)", () => {
    expect(SCRIPTHOOKV_RUNTIME).toBe("scripthookv");
    expect(CHAOSMOD_RUNTIME).toBe("chaosmodv");
    expect(SHVDN_RUNTIME).toBe("shvdn");
    expect(gtaRuntimeFootprintKey("scripthookv")).toBe("__runtime__:scripthookv");
  });
});

// The Update button installs OVER THE TOP (no uninstall) — ownership continuity + reap, mirroring
// the unity suite, plus the GTA-specific invariant that reap never crosses into __runtime__ ledgers.
describe("GTA V Enhanced edition", () => {
  let enhancedDir: string;
  beforeEach(() => {
    enhancedDir = makeEnhancedDir();
  });
  afterEach(() => {
    rmSync(join(enhancedDir, ".."), { recursive: true, force: true });
  });

  it("validates only Enhanced folders and names the right edition in the error", () => {
    const enhanced = makeEnhancedGame();
    expect(gtaHandler.validateInstallPath!(enhancedDir, enhanced)).toBeNull();
    expect(gtaHandler.validateInstallPath!(gtaDir, enhanced)).toBe(
      "Select the GTA V Enhanced folder containing GTA5_Enhanced.exe. GTA V Legacy has its own entry in the game library.",
    );
    expect(gtaHandler.validateInstallPath!(enhancedDir, makeGame())).toBe(
      "Select the GTA V Legacy folder containing GTA5.exe. GTA V Enhanced has its own entry in the game library.",
    );
  });

  it("refuses to install the runtime into a Legacy folder for the Enhanced SKU", async () => {
    await expect(gtaHandler.ensureRuntime!(gtaDir, makeEnhancedGame())).rejects.toThrow("GTA V Enhanced folder");
    expect(net.fetch).not.toHaveBeenCalled();
  });

  it("detects Steam through app 3240220 and never the Legacy app", async () => {
    vi.mocked(findSteamGameInstallPath).mockImplementation(async (appId: string) =>
      appId === "3240220" ? enhancedDir : appId === "271590" ? gtaDir : null,
    );
    const installs = await gtaHandler.detect!(makeEnhancedGame());
    expect(installs).toEqual([
      expect.objectContaining({ gameId: ENHANCED_ID, path: enhancedDir, label: "Steam", source: "steam" }),
    ]);
    expect(installs[0]?.details?.[0]).toBe("Enhanced Edition");
    expect(findSteamGameInstallPath).not.toHaveBeenCalledWith("271590");
  });

  it("rejects a Legacy folder returned for Steam's Enhanced app id", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);
    await expect(gtaHandler.detect!(makeEnhancedGame())).resolves.toEqual([]);
  });

  it("classifies Epic copies by executable: each SKU sees only its own edition", async () => {
    vi.mocked(listEpicInstalledApps).mockResolvedValue([
      { installLocation: gtaDir, appName: "gta-legacy" },
      { installLocation: enhancedDir, appName: "gta-enhanced" },
    ] as Awaited<ReturnType<typeof listEpicInstalledApps>>);

    const enhanced = await gtaHandler.detect!(makeEnhancedGame());
    expect(enhanced.map(({ path, source }) => ({ path, source }))).toEqual([{ path: enhancedDir, source: "epic" }]);
    const legacy = await gtaHandler.detect!(makeGame());
    expect(legacy.map(({ path, source }) => ({ path, source }))).toEqual([{ path: gtaDir, source: "epic" }]);
  });

  it("asks Rockstar detection for the Enhanced marker and guard, and lists Steam + Rockstar copies", async () => {
    const rockstarDir = makeEnhancedDir("Rockstar Enhanced");
    try {
      // "Rockstar Enhanced" carries no Legacy hint, so the folder-name guard accepts it.
      vi.mocked(findSteamGameInstallPath).mockResolvedValue(enhancedDir);
      vi.mocked(findRockstarGtaInstallPath).mockResolvedValue(rockstarDir);

      const installs = await gtaHandler.detect!(makeEnhancedGame());

      expect(findRockstarGtaInstallPath).toHaveBeenCalledWith(rockstarGtaVEditionOptions("enhanced"));
      expect(installs.map(({ label, source, path }) => ({ label, source, path }))).toEqual([
        { label: "Steam", source: "steam", path: enhancedDir },
        { label: "Rockstar Games", source: "rockstar", path: rockstarDir },
      ]);
    } finally {
      rmSync(join(rockstarDir, ".."), { recursive: true, force: true });
    }
  });

  it("keeps Legacy detection on the Legacy marker and guard", async () => {
    await gtaHandler.detect!(makeGame());
    expect(findRockstarGtaInstallPath).toHaveBeenCalledWith(rockstarGtaVEditionOptions("legacy"));
  });

  it("installs ScriptHookV.dll + xinput1_4.dll + args.txt, never the Legacy loader or the trainer", async () => {
    mockNetFetch(makeShvZip());
    const res = await gtaHandler.ensureRuntime!(enhancedDir, makeEnhancedGame());
    expect(res).toMatchObject({ success: true, runtime: SCRIPTHOOKV_RUNTIME, managedByUs: true });

    expect(readFileSync(join(enhancedDir, "ScriptHookV.dll"), "utf8")).toBe("shv-dll");
    expect(readFileSync(join(enhancedDir, "xinput1_4.dll"), "utf8")).toBe("enhanced-loader");
    expect(readFileSync(join(enhancedDir, "args.txt"), "utf8")).toBe("-nobattleye -noBE");
    expect(existsSync(join(enhancedDir, "dinput8.dll"))).toBe(false);
    expect(existsSync(join(enhancedDir, "NativeTrainer.asi"))).toBe(false);
    const fp = getFootprint(enhancedDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    expect(new Set((fp?.files ?? []).map((f) => f.rel))).toEqual(
      new Set(["ScriptHookV.dll", "xinput1_4.dll", "args.txt"]),
    );
    const shvHash = hashFile(join(enhancedDir, "ScriptHookV.dll"));
    const loaderHash = hashFile(join(enhancedDir, "xinput1_4.dll"));
    expect(getRuntimeOwner(enhancedDir, SCRIPTHOOKV_RUNTIME)?.fingerprint).toBe(`${shvHash}:${loaderHash}`);
    expect(await gtaHandler.inspect!(enhancedDir, makeEnhancedGame())).toMatchObject({
      runtimePresent: true,
      runtimeBaselineRequired: false,
      runtimeNeedsRepair: false,
    });
  });

  it("fails closed when the official archive lacks the Enhanced loader", async () => {
    const legacyOnly = new AdmZip();
    legacyOnly.addFile("bin/ScriptHookV.dll", Buffer.from("shv-dll"));
    legacyOnly.addFile("bin/dinput8.dll", Buffer.from("dinput"));
    mockNetFetch(legacyOnly.toBuffer());
    await expect(installScriptHookV(enhancedDir, "enhanced")).rejects.toThrow("missing xinput1_4.dll");
    expect(existsSync(join(enhancedDir, "ScriptHookV.dll"))).toBe(false);
    expect(getRuntimeOwner(enhancedDir, SCRIPTHOOKV_RUNTIME)).toBeNull();
  });

  it("treats ScriptHookV + dinput8.dll as a missing runtime on Enhanced", async () => {
    writeFileSync(join(enhancedDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(enhancedDir, "dinput8.dll"), "legacy-loader");
    const state = await gtaHandler.inspect!(enhancedDir, makeEnhancedGame());
    expect(state).toMatchObject({ runtimePresent: false, runtimeNeedsRepair: true });

    writeFileSync(join(enhancedDir, "xinput1_4.dll"), "enhanced-loader");
    expect(await gtaHandler.inspect!(enhancedDir, makeEnhancedGame())).toMatchObject({ runtimePresent: true });
  });

  it("flags dsound next to xinput1_4 on Enhanced, but never a harmless stray dinput8", async () => {
    writeFileSync(join(enhancedDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(enhancedDir, "xinput1_4.dll"), "enhanced-loader");
    writeFileSync(join(enhancedDir, "dinput8.dll"), "stray-legacy-loader");
    expect((await gtaHandler.inspect!(enhancedDir, makeEnhancedGame())).conflicts).toEqual([]);

    writeFileSync(join(enhancedDir, "dsound.dll"), "second-loader");
    expect((await gtaHandler.inspect!(enhancedDir, makeEnhancedGame())).conflicts).toEqual([
      expect.objectContaining({
        code: "gta-multiple-asi-loaders",
        detailParams: { loader: "xinput1_4.dll" },
        paths: ["dsound.dll"],
      }),
    ]);
  });

  it("names dinput8.dll as the competing loader on Legacy, and ignores xinput1_4 there", async () => {
    writeFileSync(join(gtaDir, "ScriptHookV.dll"), "shv");
    writeFileSync(join(gtaDir, "xinput1_4.dll"), "enhanced-loader");
    writeFileSync(join(gtaDir, "dsound.dll"), "second-loader");
    expect((await gtaHandler.inspect!(gtaDir, makeGame())).conflicts).toEqual([]);

    writeFileSync(join(gtaDir, "dinput8.dll"), "loader");
    expect((await gtaHandler.inspect!(gtaDir, makeGame())).conflicts).toEqual([
      expect.objectContaining({ code: "gta-multiple-asi-loaders", detailParams: { loader: "dinput8.dll" } }),
    ]);
  });

  it("never writes over a streamer's own args.txt, and rewrites ours on update", async () => {
    writeFileSync(join(enhancedDir, "args.txt"), "-windowed");
    mockNetFetch(makeShvZip());
    await installScriptHookV(enhancedDir, "enhanced");
    expect(readFileSync(join(enhancedDir, "args.txt"), "utf8")).toBe("-windowed");
    expect(
      getFootprint(enhancedDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME))?.files.map((f) => f.rel),
    ).not.toContain("args.txt");

    rmSync(join(enhancedDir, "args.txt"));
    mockNetFetch(makeShvZip());
    await installScriptHookV(enhancedDir, "enhanced");
    mockNetFetch(makeShvZip());
    await installScriptHookV(enhancedDir, "enhanced");
    const args = getFootprint(enhancedDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME))?.files.find(
      (f) => f.rel === "args.txt",
    );
    expect(args).toMatchObject({ preexisted: false });
  });

  it("keeps Legacy and Enhanced ledgers disjoint and decrefs each edition independently", async () => {
    const legacy = makeGame();
    const enhanced = makeEnhancedGame();
    mockNetFetch(makeShvZip());
    await gtaHandler.ensureRuntime!(gtaDir, legacy);
    mockNetFetch(makeShvZip());
    await gtaHandler.ensureRuntime!(enhancedDir, enhanced);
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(gtaDir, legacy);
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(enhancedDir, enhanced);

    expect(getInstall(GTA_ID)?.path).toBe(gtaDir);
    expect(getInstall(ENHANCED_ID)?.path).toBe(enhancedDir);
    expect(getFootprint(gtaDir, ENHANCED_ID)).toBeNull();
    expect(getFootprint(enhancedDir, GTA_ID)).toBeNull();
    expect(getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME))?.files.map((f) => f.rel)).not.toContain(
      "xinput1_4.dll",
    );

    await gtaHandler.uninstall!(enhancedDir, enhanced);
    expect(existsSync(join(enhancedDir, "ScriptHookV.dll"))).toBe(false);
    expect(existsSync(join(enhancedDir, "xinput1_4.dll"))).toBe(false);
    expect(existsSync(join(enhancedDir, "args.txt"))).toBe(false);
    expect(getRuntimeOwner(enhancedDir, SCRIPTHOOKV_RUNTIME)).toBeNull();
    // The Legacy copy is a different install: its runtime, mod and ledger are untouched.
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(true);
    expect(existsSync(join(gtaDir, "dinput8.dll"))).toBe(true);
    expect(getRuntimeOwner(gtaDir, SCRIPTHOOKV_RUNTIME)?.managedByUs).toBe(true);
    expect(getInstall(GTA_ID)?.path).toBe(gtaDir);
  });

  it("launches Steam Enhanced through app 3240220 and Rockstar Enhanced through PlayGTAV.exe", async () => {
    vi.mocked(findSteamGameInstallPath).mockImplementation(async (appId: string) =>
      appId === "3240220" ? enhancedDir : null,
    );
    await gtaHandler.launch!(enhancedDir, makeEnhancedGame());
    expect(shell.openExternal).toHaveBeenCalledWith("steam://run/3240220");

    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    vi.mocked(shell.openPath).mockResolvedValue("");
    await gtaHandler.launch!(enhancedDir, makeEnhancedGame());
    expect(shell.openPath).toHaveBeenCalledWith(join(enhancedDir, "PlayGTAV.exe"));
  });

  it("falls back to GTA5_Enhanced.exe (never GTA5.exe) when PlayGTAV.exe is missing", async () => {
    rmSync(join(enhancedDir, "PlayGTAV.exe"));
    vi.mocked(shell.openPath).mockResolvedValue("");
    await gtaHandler.launch!(enhancedDir, makeEnhancedGame());
    expect(shell.openPath).toHaveBeenCalledWith(join(enhancedDir, "GTA5_Enhanced.exe"));
  });
});

describe("gtaHandler.installMod — update over the top", () => {
  function makeRenamedModZip(): Buffer {
    const zip = new AdmZip();
    zip.addFile(MOD_ASI, Buffer.from("asi-bytes-v2"));
    zip.addFile("scripts/hms-config-v2.lua", Buffer.from("cfg-v2")); // MOD_SCRIPT renamed
    return zip.toBuffer();
  }

  it("keeps unchanged-path files OWNED across an update, so uninstall still removes them", async () => {
    const game = makeGame();
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(gtaDir, game);

    mockModDownload(makeModZip()); // same rels, over the top
    await gtaHandler.installMod!(gtaDir, game);

    const fp = getFootprint(gtaDir, game.id);
    expect(fp?.files.every((f) => f.preexisted === false)).toBe(true);

    await gtaHandler.uninstall!(gtaDir, game);
    expect(existsSync(join(gtaDir, MOD_ASI))).toBe(false);
    expect(existsSync(join(gtaDir, ...MOD_SCRIPT.split("/")))).toBe(false);
  });

  it("reaps a renamed script from disk + footprint, and never touches the __runtime__ SHV footprint", async () => {
    const game = makeGame();
    mockNetFetch(makeShvZip());
    await installScriptHookV(gtaDir); // owned SHV under the synthetic runtime key
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(gtaDir, game);

    mockModDownload(makeRenamedModZip());
    const res = await gtaHandler.installMod!(gtaDir, game);
    expect(res.reaped).toBe(1);

    expect(existsSync(join(gtaDir, ...MOD_SCRIPT.split("/")))).toBe(false); // old script reaped
    // The runtime's files + footprint are a separate ledger key — untouched by the mod update.
    expect(existsSync(join(gtaDir, "ScriptHookV.dll"))).toBe(true);
    const runtimeFp = getFootprint(gtaDir, gtaRuntimeFootprintKey(SCRIPTHOOKV_RUNTIME));
    expect(new Set((runtimeFp?.files ?? []).map((f) => f.rel))).toEqual(
      new Set(["ScriptHookV.dll", "dinput8.dll", "args.txt"]),
    );
  });
});

describe("gtaHandler San Andreas native profile (Mt Chiliad: own winmm.dll proxy, no shared runtime)", () => {
  const exists = (rel: string) => existsSync(join(gtaDir, ...rel.split("/")));

  it("declares no shared runtime, so no runtime gate or runtime release lookup", async () => {
    const game = makeSanAndreasNativeGame();
    expect(gtaHandler.sharedRuntimeFor?.(game)).toBeNull();
    expect(runtimeGateApplies(gtaHandler, game)).toBe(false);
    await expect(gtaHandler.fetchRuntimeLatest!(game)).resolves.toBeNull();
    expect(gtaHandler.validateInstallPath?.(gtaDir, game)).toBeNull();
  });

  it("refuses ensureRuntime without downloading or writing a CLEO stack", async () => {
    await expect(gtaHandler.ensureRuntime!(gtaDir, makeSanAndreasNativeGame())).rejects.toThrow(
      "no separate mod runtime",
    );
    expect(downloadFile).not.toHaveBeenCalled();
    expect(exists(`${SAN_ANDREAS_BINARIES}/version.dll`)).toBe(false);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
  });

  it("installs exactly the two-file footprint with no runtime recorded", async () => {
    const game = makeSanAndreasNativeGame();
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));

    const result = await gtaHandler.installMod!(gtaDir, game);

    expect(result.filesWritten).toBe(2);
    const footprint = getFootprint(gtaDir, game.id);
    expect(footprint?.runtime).toBeUndefined();
    expect(footprint?.files.map((file) => [file.rel, file.preexisted])).toEqual([
      [SA_CHILIAD_PLUGIN, false],
      [SA_CHILIAD_PROXY, false],
    ]);
    for (const rel of SA_CHILIAD_MOD_FILES) expect(exists(rel)).toBe(true);
    await expect(gtaHandler.inspect!(gtaDir, game)).resolves.toMatchObject({
      installed: true,
      runtimePresent: true,
      runtimeNeedsRepair: false,
      runtimeBaselineRequired: false,
      conflicts: [],
    });
  });

  it("rejects an archive carrying anything beyond the two configured files", async () => {
    const game = makeSanAndreasNativeGame();
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES, `${SAN_ANDREAS_BINARIES}/version.dll`));

    await expect(gtaHandler.installMod!(gtaDir, game)).rejects.toThrow("unexpected file");
    for (const rel of SA_CHILIAD_MOD_FILES) expect(exists(rel)).toBe(false);
    expect(getFootprint(gtaDir, game.id)).toBeNull();
  });

  it("requires both the proxy and the mod before reporting installed", async () => {
    const game = makeSanAndreasNativeGame();
    writeRelative(gtaDir, SA_CHILIAD_PLUGIN, "mod-only");
    await expect(gtaHandler.inspect!(gtaDir, game)).resolves.toMatchObject({ installed: false, runtimePresent: true });
  });

  it("never overwrites a winmm.dll it does not own, and reports it as a recoverable conflict", async () => {
    const game = makeSanAndreasNativeGame();
    writeRelative(gtaDir, SA_CHILIAD_PROXY, "someone-elses-loader");

    const state = await gtaHandler.inspect!(gtaDir, game);
    expect(state.conflicts).toEqual([
      expect.objectContaining({
        code: "gta-sa-foreign-proxy-dll",
        severity: "blocking",
        paths: [SA_CHILIAD_PROXY],
        detailParams: { file: "winmm.dll" },
        recoverable: true,
      }),
    ]);

    await expect(gtaHandler.installMod!(gtaDir, game)).rejects.toThrow("was not installed by HypeMyStream");
    expect(net.fetch).not.toHaveBeenCalled();
    expect(readFileSync(join(gtaDir, ...SA_CHILIAD_PROXY.split("/")), "utf8")).toBe("someone-elses-loader");
    expect(exists(SA_CHILIAD_PLUGIN)).toBe(false);
    expect(getFootprint(gtaDir, game.id)).toBeNull();
  });

  it("quarantines the foreign winmm.dll on recovery, then installs and later removes only its own", async () => {
    const game = makeSanAndreasNativeGame();
    writeRelative(gtaDir, SA_CHILIAD_PROXY, "someone-elses-loader");

    const recovery = await gtaHandler.recoverConflicts!(gtaDir, game);
    expect(recovery).toMatchObject({ status: "complete", quarantined: [SA_CHILIAD_PROXY], failed: [] });
    expect(recovery.backupPath).not.toBeNull();
    const backup = join(gtaDir, recovery.backupPath!, ...SA_CHILIAD_PROXY.split("/"));
    expect(readFileSync(backup, "utf8")).toBe("someone-elses-loader");
    expect(exists(SA_CHILIAD_PROXY)).toBe(false);

    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, game);
    await expect(gtaHandler.inspect!(gtaDir, game)).resolves.toMatchObject({ installed: true, conflicts: [] });

    await gtaHandler.uninstall!(gtaDir, game);
    for (const rel of SA_CHILIAD_MOD_FILES) expect(exists(rel)).toBe(false);
    expect(readFileSync(backup, "utf8")).toBe("someone-elses-loader");
  });

  it("updates over its own byte-identical winmm.dll without demoting it", async () => {
    const game = makeSanAndreasNativeGame();
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, game);

    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, game);

    expect(getFootprint(gtaDir, game.id)?.files.every((file) => !file.preexisted)).toBe(true);
  });

  it("treats an owned winmm.dll that changed on disk as foreign (never overwritten)", async () => {
    const game = makeSanAndreasNativeGame();
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, game);
    writeRelative(gtaDir, SA_CHILIAD_PROXY, "replaced-by-another-mod");

    await expect(gtaHandler.installMod!(gtaDir, game)).rejects.toThrow("was not installed by HypeMyStream");
    const uninstall = await gtaHandler.uninstall!(gtaDir, game);
    expect(uninstall.removed).toEqual([SA_CHILIAD_PLUGIN]);
    expect(readFileSync(join(gtaDir, ...SA_CHILIAD_PROXY.split("/")), "utf8")).toBe("replaced-by-another-mod");
  });

  it("uninstalls both files hash-gated and leaves its runtime-written settings file alone", async () => {
    const game = makeSanAndreasNativeGame();
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, game);
    const settings = `${SAN_ANDREAS_BINARIES}/HypeMyStreamSAChiliad.ini`;
    writeRelative(gtaDir, settings, "[hms]\nbackgroundRun=1\n");

    const result = await gtaHandler.uninstall!(gtaDir, game);

    expect(result.failed).toEqual([]);
    expect([...result.removed].sort()).toEqual([SA_CHILIAD_PLUGIN, SA_CHILIAD_PROXY]);
    expect(exists(settings)).toBe(true);
    expect(getFootprint(gtaDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("does not keep Chaos Mode's CLEO runtime alive, nor remove it on its own uninstall", async () => {
    const fixture = makeSanAndreasRuntimeFixture();
    const chiliad = makeSanAndreasNativeGame();
    mockSanAndreasRuntimeDownloads(fixture.cleoArchive, fixture.loaderArchive);
    await gtaHandler.ensureRuntime!(gtaDir, fixture.game);
    mockModDownload(makeSanAndreasModZip());
    await gtaHandler.installMod!(gtaDir, fixture.game);
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, chiliad);

    // Mt Chiliad leaving first must not touch the CLEO stack Chaos Mode still uses.
    await gtaHandler.uninstall!(gtaDir, chiliad);
    expect(exists(`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`)).toBe(true);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).not.toBeNull();

    // Reinstall Mt Chiliad; Chaos Mode leaving now is the last CLEO user, so CLEO goes with it.
    mockModDownload(makeSanAndreasModZipFor(SA_CHILIAD_MOD_FILES));
    await gtaHandler.installMod!(gtaDir, chiliad);
    const chaosRemoval = await gtaHandler.uninstall!(gtaDir, fixture.game);
    expect(chaosRemoval.failed).toEqual([]);
    expect(exists(`${SAN_ANDREAS_BINARIES}/cleo_redux64.asi`)).toBe(false);
    expect(exists(`${SAN_ANDREAS_BINARIES}/version.dll`)).toBe(false);
    expect(getRuntimeOwner(gtaDir, CLEO_REDUX_RUNTIME)).toBeNull();
    for (const rel of SA_CHILIAD_MOD_FILES) expect(exists(rel)).toBe(true);
  });

  it("detects through the shared San Andreas store lookups without CLEO details", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);
    const installs = await gtaHandler.detect!(makeSanAndreasNativeGame());
    expect(findSteamGameInstallPath).toHaveBeenCalledWith("1547000");
    expect(installs).toEqual([
      expect.objectContaining({
        gameId: SA_CHILIAD_ID,
        path: gtaDir,
        label: "Steam",
        details: ["Definitive Edition", "no mod"],
      }),
    ]);
  });

  it("launches a Steam copy through app 1547000 and a manual copy through PlayGTASanAndreas.exe", async () => {
    const game = makeSanAndreasNativeGame();
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(gtaDir);
    await gtaHandler.launch!(gtaDir, game);
    expect(shell.openExternal).toHaveBeenCalledWith("steam://run/1547000");

    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    writeFileSync(join(gtaDir, "PlayGTASanAndreas.exe"), "");
    vi.mocked(shell.openPath).mockResolvedValueOnce("");
    await gtaHandler.launch!(gtaDir, game);
    expect(shell.openPath).toHaveBeenCalledWith(join(gtaDir, "PlayGTASanAndreas.exe"));
  });
});

describe("ChaosMod V hook blacklist (GTA V Enhanced skips IDXGISwapChain::Present)", () => {
  const BLACKLIST = ["chaosmod", ".blacklistedhooks"] as const;
  let enhancedDir: string;

  function makeEnhancedChaosGame(): Game {
    const game = makeChaosGame();
    return {
      ...game,
      id: "game-gta-v-enhanced-chaos-mode",
      name: "GTA V Enhanced: Chaos Mode",
      engineConfig: { ...(game.engineConfig as Record<string, unknown>), port: 9884, edition: "enhanced" },
    } as Game;
  }

  beforeEach(() => {
    enhancedDir = makeEnhancedDir();
    vi.mocked(findSteamGameInstallPath).mockResolvedValue(null);
    vi.mocked(shell.openPath).mockResolvedValue("");
  });
  afterEach(() => {
    rmSync(join(enhancedDir, ".."), { recursive: true, force: true });
  });

  it("writes the blacklist when it installs ChaosMod into an Enhanced folder", async () => {
    mockNetFetch(makeShvZip());
    mockChaosModDownload(makeChaosModZip());
    await gtaHandler.ensureRuntime!(enhancedDir, makeEnhancedChaosGame());

    expect(readFileSync(join(enhancedDir, ...BLACKLIST), "utf8")).toBe("IDXGISwapChain::Present\n");
    // Not part of ChaosMod's footprint: hash-gated runtime removal never has to reason about it.
    const fp = getFootprint(enhancedDir, gtaRuntimeFootprintKey(CHAOSMOD_RUNTIME));
    expect((fp?.files ?? []).map((f) => f.rel)).not.toContain("chaosmod/.blacklistedhooks");
  });

  it("never blacklists the hook on Legacy, where it drives the shader effects", async () => {
    mockNetFetch(makeShvZip());
    mockChaosModDownload(makeChaosModZip());
    await gtaHandler.ensureRuntime!(gtaDir, makeChaosGame());
    writeFileSync(join(gtaDir, "PlayGTAV.exe"), "");
    await gtaHandler.launch!(gtaDir, makeChaosGame());

    expect(existsSync(join(gtaDir, ...BLACKLIST))).toBe(false);
  });

  it("re-asserts before launch, keeping the streamer's lines and converting CRLF to LF", async () => {
    writeFileSync(join(enhancedDir, "ChaosMod.asi"), "user-chaos");
    fs.mkdirSync(join(enhancedDir, "chaosmod"));
    writeFileSync(join(enhancedDir, ...BLACKLIST), "MiscHooks\r\n");

    await gtaHandler.launch!(enhancedDir, makeEnhancedChaosGame());

    expect(readFileSync(join(enhancedDir, ...BLACKLIST), "utf8")).toBe("MiscHooks\nIDXGISwapChain::Present\n");
    expect(vi.mocked(shell.openPath)).toHaveBeenCalledWith(join(enhancedDir, "PlayGTAV.exe"));
  });

  it("leaves an already-correct file untouched and writes nothing without ChaosMod.asi", async () => {
    await gtaHandler.launch!(enhancedDir, makeEnhancedChaosGame());
    expect(existsSync(join(enhancedDir, ...BLACKLIST))).toBe(false);

    writeFileSync(join(enhancedDir, "ChaosMod.asi"), "user-chaos");
    await gtaHandler.launch!(enhancedDir, makeEnhancedChaosGame());
    const file = join(enhancedDir, ...BLACKLIST);
    const before = fs.statSync(file).mtimeMs;
    await gtaHandler.launch!(enhancedDir, makeEnhancedChaosGame());
    expect(fs.statSync(file).mtimeMs).toBe(before);
    expect(readFileSync(file, "utf8")).toBe("IDXGISwapChain::Present\n");
  });

  it("only touches the blacklist for SKUs that pin ChaosMod", async () => {
    writeFileSync(join(enhancedDir, "ChaosMod.asi"), "user-chaos");
    await gtaHandler.launch!(enhancedDir, makeEnhancedGame()); // Mt Chiliad fixture: no chaosModV pin
    expect(existsSync(join(enhancedDir, ...BLACKLIST))).toBe(false);
  });

  it("removes our line (and the emptied file) when uninstall removes our ChaosMod", async () => {
    const game = makeEnhancedChaosGame();
    mockNetFetch(makeShvZip());
    mockChaosModDownload(makeChaosModZip());
    await gtaHandler.ensureRuntime!(enhancedDir, game);
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(enhancedDir, game);

    await gtaHandler.uninstall!(enhancedDir, game);
    expect(existsSync(join(enhancedDir, "ChaosMod.asi"))).toBe(false);
    expect(existsSync(join(enhancedDir, ...BLACKLIST))).toBe(false);
  });

  it("keeps the blacklist while a streamer's own ChaosMod stays installed", async () => {
    writeFileSync(join(enhancedDir, "ChaosMod.asi"), "user-chaos");
    const game = makeEnhancedChaosGame();
    mockModDownload(makeModZip());
    await gtaHandler.installMod!(enhancedDir, game);
    await gtaHandler.launch!(enhancedDir, game);

    await gtaHandler.uninstall!(enhancedDir, game);
    expect(readFileSync(join(enhancedDir, ...BLACKLIST), "utf8")).toBe("IDXGISwapChain::Present\n");
  });
});
