import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let userDataDir: string;
let gameDir: string;

vi.mock("node:https", () => ({ get: vi.fn() }));

// The direct-exe (anti-cheat bypass) and GDK registered-exe launch branches must never start a
// real process from tests.
vi.mock("node:child_process", () => ({ exec: vi.fn(), execFile: vi.fn() }));

// Steam detection must not touch the real machine.
vi.mock("../../steam/library-folders", () => ({
  findSteamGameInstallPath: vi.fn(async () => null),
  listSteamCommonGameDirs: vi.fn(async () => []),
}));

// Xbox (Game Pass) detection must not touch the real machine either.
vi.mock("../../xbox/library", () => ({
  listXboxGameContentDirs: vi.fn(async () => []),
  isXboxInstallPath: vi.fn(async () => false),
}));

// Epic launcher detection must not read the real ProgramData manifests. epicLaunchUrl stays real —
// it's a pure function and the launch tests assert its exact output.
vi.mock("../../epic/library", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../epic/library")>()),
  findEpicGameInstallPath: vi.fn(async () => null),
  findEpicAppByInstallPath: vi.fn(async () => null),
}));

// The GDK registered-exe launch strategy reads MicrosoftGame.config off a real fixture dir; only
// the drive-scan library above is mocked, so this resolver stays real.

// Resolve the "latest UE4SS" without hitting GitHub; the per-test net.fetch mock supplies the ZIP.
vi.mock("./ue4ss-source", () => ({
  fetchLatestUe4ss: vi.fn(async () => ({
    publishedAt: "2024-01-01T00:00:00Z",
    downloadUrl: "https://example.com/ue4ss.zip",
  })),
}));

// The handler logs UE4SS acquisition failures for ops tracking; keep tests free of the collector's
// upload/flush machinery.
vi.mock("../../log", () => ({ log: vi.fn() }));

import { exec, execFile } from "node:child_process";
import * as https from "node:https";
import {
  type EpicInstalledApp,
  epicLaunchUrl,
  findEpicAppByInstallPath,
  findEpicGameInstallPath,
} from "../../epic/library";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { installTestHost } from "../../test-support/test-host";
import { isXboxInstallPath, listXboxGameContentDirs } from "../../xbox/library";
import { getFootprint, getInstall, getRuntimeOwner, setRuntimeOwner } from "../install-state";
import { runtimeGateApplies } from "../types";
import { unrealHandler } from "./handler";

const net = { fetch: vi.fn() };
const shell = { openPath: vi.fn(), openExternal: vi.fn() };
installTestHost({ appDataDir: () => userDataDir, net, shell });

// ── helpers ──────────────────────────────────────────────────────────

const BIN_REL = ["Pal", "Binaries", "Win64"];
const MOD_FILE_URL = "https://example.com/mods/palworld/abc.zip";

function makeGame(): Game {
  return {
    id: "palworld-survival",
    name: "Palworld",
    iconUrl: null,
    bannerUrl: null,
    description: null,
    engine: "unreal",
    gameLocation: null,
    modFileUrl: MOD_FILE_URL,
    modVersion: "1.0.0",
    releaseStatus: "live",
    hmacEnabled: true,
    steamAppId: "1623730",
    engineConfig: {
      engine: "unreal",
      port: 6091,
      binariesPath: "Pal/Binaries/Win64",
      exeName: "Palworld-Win64-Shipping.exe",
      modFolder: "HypeMyStreamMod",
      ue4ss: { variant: "okaetsu-palworld" },
      antiCheat: null,
      ipcDirs: [],
    } as Game["engineConfig"],
    createdAt: "",
    updatedAt: "",
  };
}

/** makeGame() plus Palworld's real direct-exe EAC config — the anti-cheat × Game Pass gate's subject. */
function makeAntiCheatGame(): Game {
  const game = makeGame();
  (game.engineConfig as { antiCheat?: unknown }).antiCheat = {
    type: "direct-exe",
    steamAppId: "1623730",
    label: "Easy Anti-Cheat",
  };
  return game;
}

function win64(): string {
  return join(gameDir, ...BIN_REL);
}

function placeShippingExe(): void {
  mkdirSync(win64(), { recursive: true });
  writeFileSync(join(win64(), "Palworld-Win64-Shipping.exe"), "exe-bytes");
}

function modScripts(): string {
  return join(win64(), "ue4ss", "Mods", "HypeMyStreamMod", "scripts");
}

/**
 * A mod zip whose entries are install-root-relative (the real Palworld mod zips include the full
 * Pal/Binaries/Win64 prefix so they extract straight onto the game root).
 */
const MOD_REL_MAIN = "Pal/Binaries/Win64/ue4ss/Mods/HypeMyStreamMod/scripts/main.lua";
const MOD_REL_ENABLED = "Pal/Binaries/Win64/ue4ss/Mods/HypeMyStreamMod/enabled.txt";
const MOD_REL_RUNTIME = "Pal/Binaries/Win64/ue4ss/Mods/HypeMyStreamMod/scripts/hypemystream-runtime.json";
const MOD_REL_XBOX_SIGNATURE_STAGE =
  "Pal/Binaries/Win64/ue4ss/Mods/HypeMyStreamMod/store-overlays/xbox/UE4SS_Signatures/GUObjectArray.lua";
const XBOX_SIGNATURE = 'function Register() return "xbox-aob" end';
function makeModZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile(MOD_REL_MAIN, Buffer.from("print('hi')"));
  zip.addFile(MOD_REL_ENABLED, Buffer.from("1"));
  zip.addFile(MOD_REL_XBOX_SIGNATURE_STAGE, Buffer.from(XBOX_SIGNATURE));
  return zip.toBuffer();
}

function mockDownload(content: Buffer) {
  vi.mocked(https.get).mockImplementationOnce((_url: unknown, cb: unknown) => {
    const stream = new Readable({
      read() {
        this.push(content);
        this.push(null);
      },
    });
    const res = Object.assign(stream, { statusCode: 200, headers: {} });
    (cb as (r: typeof res) => void)(res);
    return { on: vi.fn() } as unknown as ReturnType<typeof https.get>;
  });
}

/** Lay down a UE4SS install on disk (UE4SS.dll + dwmapi.dll) so hasUe4ss() is true. */
function placeUe4ss(dll = "ue4ss-bytes") {
  const dir = join(win64(), "ue4ss");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "UE4SS.dll"), dll);
  writeFileSync(join(win64(), "dwmapi.dll"), "dwmapi");
}

/** Remove any UE4SS on disk so ensureRuntime takes its install branch (and thus owns what it lays down). */
function clearUe4ss() {
  rmSync(join(win64(), "ue4ss"), { recursive: true, force: true });
  rmSync(join(win64(), "dwmapi.dll"), { force: true });
}

/** A modern-layout UE4SS release ZIP: dwmapi.dll at the root, UE4SS.dll + the given settings under ue4ss/. */
function makeUe4ssZip(settingsIni: string, modsTxt?: string, modsJson?: unknown): Buffer {
  const zip = new AdmZip();
  zip.addFile("dwmapi.dll", Buffer.from("dwmapi"));
  zip.addFile("ue4ss/UE4SS.dll", Buffer.from("ue4ss"));
  zip.addFile("ue4ss/UE4SS-settings.ini", Buffer.from(settingsIni));
  if (modsTxt !== undefined) zip.addFile("ue4ss/Mods/mods.txt", Buffer.from(modsTxt));
  if (modsJson !== undefined) zip.addFile("ue4ss/Mods/mods.json", Buffer.from(JSON.stringify(modsJson, null, 4)));
  return zip.toBuffer();
}

/** Mock the UE4SS download (downloadFile → https.get, same stack as the mod zip) with a ZIP buffer. */
function mockUe4ssDownload(zipBuffer: Buffer) {
  mockDownload(zipBuffer);
}

/** Mock one https.get with a non-200 status (e.g. GitHub throttling the asset download). */
function mockDownloadFailure(status: number) {
  vi.mocked(https.get).mockImplementationOnce((_url: unknown, cb: unknown) => {
    const stream = new Readable({
      read() {
        this.push(null);
      },
    });
    const res = Object.assign(stream, { statusCode: status, headers: {} });
    (cb as (r: typeof res) => void)(res);
    return { on: vi.fn() } as unknown as ReturnType<typeof https.get>;
  });
}

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), "unreal-userdata-"));
  gameDir = mkdtempSync(join(tmpdir(), "unreal-gamedir-"));
  mkdirSync(modScripts(), { recursive: true });
  // installMod now requires UE4SS present and places the mod by the installed layout. Default every
  // test to a modern UE4SS (ue4ss/ subfolder); the flat / no-UE4SS cases override this in-test.
  placeUe4ss();
});
afterEach(() => {
  rmSync(userDataDir, { recursive: true, force: true });
  rmSync(gameDir, { recursive: true, force: true });
  vi.clearAllMocks();
});

// ── descriptor ──────────────────────────────────────────────────────

describe("unrealHandler.descriptor", () => {
  it("declares a localhost-http transport and the ue4ss shared runtime", () => {
    expect(unrealHandler.descriptor.engine).toBe("unreal");
    expect(unrealHandler.descriptor.sharedRuntime).toBe("ue4ss");
    expect(unrealHandler.descriptor.transport).toEqual({ kind: "localhost-http", pathPrefix: "/api" });
  });

  it("stays behind the pre-install runtime gate (separate UE4SS ensureRuntime step)", () => {
    expect(runtimeGateApplies(unrealHandler, makeGame())).toBe(true);
  });
});

// ── installMod: hashed footprint capture ─────────────────────────────

describe("unrealHandler.installMod", () => {
  it("captures a hashed footprint of exactly the files written", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    const res = await unrealHandler.installMod!(gameDir, game);
    // 4 = the 3 zip entries + the injected hypemystream-runtime.json the installer writes.
    expect(res.filesWritten).toBe(4);

    const fp = getFootprint(gameDir, game.id);
    expect(fp?.status).toBe("installed");
    expect(fp?.runtime).toBe("ue4ss");
    const rels = (fp?.files ?? []).map((f) => f.rel).sort();
    expect(rels).toEqual([MOD_REL_ENABLED, MOD_REL_RUNTIME, MOD_REL_MAIN, MOD_REL_XBOX_SIGNATURE_STAGE].sort());
    for (const f of fp?.files ?? []) {
      expect(f.preexisted).toBe(false);
      expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it("records installs.json with path + source hash", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    const rec = getInstall(game.id);
    expect(rec?.path).toBe(gameDir);
    expect(rec?.sourceHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("extracts the mod onto disk", async () => {
    mockDownload(makeModZip());
    await unrealHandler.installMod!(gameDir, makeGame());
    expect(existsSync(join(modScripts(), "main.lua"))).toBe(true);
    expect(existsSync(join(gameDir, ...MOD_REL_XBOX_SIGNATURE_STAGE.split("/")))).toBe(true);
    expect(existsSync(join(win64(), "ue4ss", "UE4SS_Signatures", "GUObjectArray.lua"))).toBe(false);
  });

  it("injects the catalog port next to main.lua and folds it into the footprint", async () => {
    mockDownload(makeModZip());
    const game = makeGame(); // engineConfig.port = 6091
    await unrealHandler.installMod!(gameDir, game);

    // The mod reads this at startup and binds engine_config.port (single source of truth).
    const injected = join(modScripts(), "hypemystream-runtime.json");
    expect(existsSync(injected)).toBe(true);
    expect(JSON.parse(readFileSync(injected, "utf8"))).toEqual({ port: 6091 });

    // It is part of the hashed footprint, so uninstall removes it like any owned file.
    const fp = getFootprint(gameDir, game.id);
    expect((fp?.files ?? []).some((f) => f.rel === MOD_REL_RUNTIME)).toBe(true);
  });

  it("injects whatever engine_config.port says (no hard-coded value)", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    (game.engineConfig as { port: number }).port = 6199; // a port that lives in no source file
    await unrealHandler.installMod!(gameDir, game);

    const injected = join(modScripts(), "hypemystream-runtime.json");
    expect(JSON.parse(readFileSync(injected, "utf8"))).toEqual({ port: 6199 });
  });

  it("relocates the mod into the flat Mods dir when the installed UE4SS is the flat layout", async () => {
    mockDownload(makeModZip());
    // Replace beforeEach's modern UE4SS with a flat one: UE4SS.dll + dwmapi straight in Win64.
    rmSync(join(win64(), "ue4ss", "UE4SS.dll"), { force: true });
    writeFileSync(join(win64(), "UE4SS.dll"), "flat-ue4ss");
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);

    // Mod files moved to <bin>/Mods/<mod> — where a flat UE4SS loads from — not the zip's ue4ss/Mods.
    expect(existsSync(join(win64(), "Mods", "HypeMyStreamMod", "scripts", "main.lua"))).toBe(true);
    expect(existsSync(join(win64(), "ue4ss", "Mods", "HypeMyStreamMod", "scripts", "main.lua"))).toBe(false);
    // The injected port file rode along into the flat location.
    expect(existsSync(join(win64(), "Mods", "HypeMyStreamMod", "scripts", "hypemystream-runtime.json"))).toBe(true);
    // Footprint rels point at the flat location so uninstall stays hash-gated + accurate.
    const rels = (getFootprint(gameDir, game.id)?.files ?? []).map((f) => f.rel);
    expect(rels.length).toBeGreaterThan(0);
    expect(rels.every((r) => r.includes("/Mods/HypeMyStreamMod/") && !r.includes("/ue4ss/Mods/"))).toBe(true);
  });

  it("refuses to install the mod when UE4SS is not present", async () => {
    // No mockDownload: the guard throws before any download — a queued mock would leak into later
    // tests (vi.clearAllMocks does NOT drop unconsumed mockImplementationOnce queues).
    rmSync(join(win64(), "ue4ss", "UE4SS.dll"), { force: true });
    rmSync(join(win64(), "dwmapi.dll"), { force: true });
    await expect(unrealHandler.installMod!(gameDir, makeGame())).rejects.toThrow(/UE4SS is not installed/);
  });

  it("never touches UE4SS-settings.ini — the mod zip carries no settings file, so a customer's is safe", async () => {
    // The prescribed mod zip owns only its Mods/<modFolder> tree; UE4SS settings are forced by
    // ensureRuntime on a runtime we own, never bundled. So installMod can't clobber a customer's tuning.
    const settingsAbs = join(win64(), "ue4ss", "UE4SS-settings.ini");
    writeFileSync(settingsAbs, "[Debug]\nConsoleEnabled = 1 ; customer tuning\n");
    mockDownload(makeModZip()); // no settings entry
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);

    // Their settings survive byte-for-byte and are never folded into our footprint.
    expect(readFileSync(settingsAbs, "utf8")).toBe("[Debug]\nConsoleEnabled = 1 ; customer tuning\n");
    const rels = (getFootprint(gameDir, game.id)?.files ?? []).map((f) => f.rel);
    expect(rels.some((r) => r.endsWith("UE4SS-settings.ini"))).toBe(false);
  });
});

// ── inspect: disk facts only ─────────────────────────────────────────

describe("unrealHandler.ensureRuntime", () => {
  it("does not re-install over a UE4SS it does not own", async () => {
    // beforeEach placed a UE4SS we have no ownership record for — i.e. the customer's.
    const res = await unrealHandler.ensureRuntime!(gameDir, makeGame());
    expect(res.managedByUs).toBe(false);
    expect(vi.mocked(https.get)).not.toHaveBeenCalled();
    // Their UE4SS is left exactly as it was — never re-dumped over.
    expect(readFileSync(join(win64(), "ue4ss", "UE4SS.dll"), "utf8")).toBe("ue4ss-bytes");
  });

  it("forces engine_config.ue4ss.settingsPatch into the settings.ini of a runtime we install", async () => {
    clearUe4ss(); // nothing on disk → ensureRuntime installs (and owns) the runtime
    // The UE4SS release ships its settings with the debug console ON and the ObjectDumper cache ON.
    mockUe4ssDownload(
      makeUe4ssZip(
        "[Debug]\nConsoleEnabled = 1\nGuiConsoleEnabled = 1\nGuiConsoleVisible = 1\n\n[ObjectDumper]\nbUseUObjectArrayCache = true\n",
      ),
    );
    const game = makeGame();
    (game.engineConfig as { ue4ss: unknown }).ue4ss = {
      variant: "okaetsu-palworld",
      settingsPatch: {
        ConsoleEnabled: "0",
        GuiConsoleEnabled: "0",
        GuiConsoleVisible: "0",
        bUseUObjectArrayCache: "false",
      },
    };

    const res = await unrealHandler.ensureRuntime!(gameDir, game);
    expect(res.managedByUs).toBe(true);
    expect(getRuntimeOwner(gameDir, "ue4ss")).toMatchObject({
      releaseId: "2024-01-01T00:00:00Z",
      sourceUrl: "https://example.com/ue4ss.zip",
    });

    // Each key forced to our value in place; the end user never sees a console and Palworld doesn't crash.
    const ini = readFileSync(join(win64(), "ue4ss", "UE4SS-settings.ini"), "utf8");
    expect(ini).toMatch(/^ConsoleEnabled = 0$/m);
    expect(ini).toMatch(/^GuiConsoleEnabled = 0$/m);
    expect(ini).toMatch(/^GuiConsoleVisible = 0$/m);
    expect(ini).toMatch(/^bUseUObjectArrayCache = false$/m);
  });

  it("disables only manifest-listed stock mods in both managed UE4SS registries", async () => {
    clearUe4ss();
    const modsTxt = "ConsoleEnablerMod : 1\nKeybinds : 1\nOtherMod : 1\n";
    const modsJson = [
      { mod_name: "ConsoleEnablerMod", mod_enabled: true },
      { mod_name: "Keybinds", mod_enabled: true },
      { mod_name: "OtherMod", mod_enabled: true },
    ];
    mockUe4ssDownload(makeUe4ssZip("[Debug]\nConsoleEnabled = 0\n", modsTxt, modsJson));
    const game = makeGame();
    (game.engineConfig as { ue4ss: unknown }).ue4ss = {
      variant: "stock",
      disabledMods: ["ConsoleEnablerMod", "Keybinds"],
    };

    const res = await unrealHandler.ensureRuntime!(gameDir, game);

    expect(res.managedByUs).toBe(true);
    const modsDir = join(win64(), "ue4ss", "Mods");
    expect(readFileSync(join(modsDir, "mods.txt"), "utf8")).toBe("ConsoleEnablerMod : 0\nKeybinds : 0\nOtherMod : 1\n");
    expect(JSON.parse(readFileSync(join(modsDir, "mods.json"), "utf8"))).toEqual([
      { mod_name: "ConsoleEnablerMod", mod_enabled: false },
      { mod_name: "Keybinds", mod_enabled: false },
      { mod_name: "OtherMod", mod_enabled: true },
    ]);
  });

  it("leaves the settings.ini byte-identical when no settingsPatch is configured", async () => {
    clearUe4ss();
    const stockIni = "[Debug]\nConsoleEnabled = 1\n";
    mockUe4ssDownload(makeUe4ssZip(stockIni));
    const game = makeGame();
    (game.engineConfig as { ue4ss: unknown }).ue4ss = { variant: "stock" }; // no settingsPatch

    await unrealHandler.ensureRuntime!(gameDir, game);

    expect(readFileSync(join(win64(), "ue4ss", "UE4SS-settings.ini"), "utf8")).toBe(stockIni);
  });

  // The retry tests run with REAL timers (1s + 3s backoffs): the failed-attempt cleanup chain
  // (stream open → close → unlink) is real libuv IO that fake timers can't drive deterministically.
  it("retries a transient UE4SS download failure and still installs", { timeout: 15_000 }, async () => {
    clearUe4ss();
    // First attempt: GitHub throttles (429). Second attempt: the ZIP arrives.
    mockDownloadFailure(429);
    mockUe4ssDownload(makeUe4ssZip("[Debug]\nConsoleEnabled = 1\n"));

    const res = await unrealHandler.ensureRuntime!(gameDir, makeGame());

    expect(res.managedByUs).toBe(true);
    expect(existsSync(join(win64(), "ue4ss", "UE4SS.dll"))).toBe(true);
    expect(vi.mocked(https.get)).toHaveBeenCalledTimes(2);
  });

  it(
    "gives up after three attempts with an actionable message carrying the HTTP status",
    { timeout: 15_000 },
    async () => {
      clearUe4ss();
      mockDownloadFailure(429);
      mockDownloadFailure(429);
      mockDownloadFailure(429);
      const tmpZips = () => readdirSync(tmpdir()).filter((f) => /^ue4ss-palworld-survival-.*\.zip$/.test(f));
      const before = tmpZips();

      await expect(unrealHandler.ensureRuntime!(gameDir, makeGame())).rejects.toThrow(
        /Couldn't download the mod loader \(UE4SS\) — Download failed with status 429/,
      );

      expect(vi.mocked(https.get)).toHaveBeenCalledTimes(3);
      // Nothing half-installed and nothing owned: the runtime layer is exactly as absent as before.
      expect(existsSync(join(win64(), "ue4ss"))).toBe(false);
      expect(getRuntimeOwner(gameDir, "ue4ss")).toBeNull();
      // And no orphaned temp zip: total failure must clean up after itself.
      expect(tmpZips()).toEqual(before);
    },
  );

  it("never writes settings for a UE4SS we do not own (settingsPatch is ignored)", async () => {
    // beforeEach placed an unowned UE4SS. Even with a patch configured, we must not write a customer's
    // settings — ensureRuntime early-returns without installing or configuring.
    const settingsAbs = join(win64(), "ue4ss", "UE4SS-settings.ini");
    writeFileSync(settingsAbs, "[Debug]\nConsoleEnabled = 1 ; customer tuning\n");
    const modsTxt = join(win64(), "ue4ss", "Mods", "mods.txt");
    mkdirSync(join(win64(), "ue4ss", "Mods"), { recursive: true });
    writeFileSync(modsTxt, "Keybinds : 1\n");
    const game = makeGame();
    (game.engineConfig as { ue4ss: unknown }).ue4ss = {
      variant: "stock",
      settingsPatch: { ConsoleEnabled: "0" },
      disabledMods: ["Keybinds"],
    };

    const res = await unrealHandler.ensureRuntime!(gameDir, game);

    expect(res.managedByUs).toBe(false);
    expect(vi.mocked(https.get)).not.toHaveBeenCalled();
    expect(readFileSync(settingsAbs, "utf8")).toBe("[Debug]\nConsoleEnabled = 1 ; customer tuning\n");
    expect(readFileSync(modsTxt, "utf8")).toBe("Keybinds : 1\n");
  });
});

describe("unrealHandler.fetchRuntimeLatest", () => {
  it("maps the UE4SS release timestamp into the generalized opaque release shape", async () => {
    await expect(unrealHandler.fetchRuntimeLatest!(makeGame())).resolves.toEqual({
      releaseId: "2024-01-01T00:00:00Z",
      displayVersion: "2024-01-01T00:00:00Z",
    });
  });
});

describe("unrealHandler.inspect", () => {
  it("reports installed=true once the mod is on disk, runtimePresent from UE4SS, ledger ownership", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    placeUe4ss();
    setRuntimeOwner(gameDir, "ue4ss", { managedByUs: true, fingerprint: "x" });

    const state = await unrealHandler.inspect!(gameDir, game);
    expect(state.installed).toBe(true);
    expect(state.runtimePresent).toBe(true);
    expect(state.runtimeManagedByUs).toBe(true);
  });

  it("reports the installed marker version instead of the catalog version", async () => {
    writeFileSync(join(modScripts(), "main.lua"), "print('old build')");
    writeFileSync(join(win64(), "ue4ss", "Mods", "HypeMyStreamMod", "hypemystream-version.txt"), "0.3\n");

    const state = await unrealHandler.inspect!(gameDir, makeGame());
    expect(state.installedVersion).toBe("0.3");
  });

  it("reports an unknown installed version when the marker is absent", async () => {
    writeFileSync(join(modScripts(), "main.lua"), "print('unversioned build')");
    const state = await unrealHandler.inspect!(gameDir, makeGame());
    expect(state.installedVersion).toBeNull();
  });

  it("reports runtimeManagedByUs=false when there is no ledger entry", async () => {
    const game = makeGame();
    placeUe4ss();
    const state = await unrealHandler.inspect!(gameDir, game);
    expect(state.runtimePresent).toBe(true);
    expect(state.runtimeManagedByUs).toBe(false);
    expect(state.installed).toBe(false);
  });
});

// ── uninstall: hash-gated removal ────────────────────────────────────

describe("unrealHandler.uninstall", () => {
  it("removes only our untouched footprint files", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);

    const res = await unrealHandler.uninstall!(gameDir, game);
    expect(res.removed).toContain(MOD_REL_MAIN);
    expect(existsSync(join(modScripts(), "main.lua"))).toBe(false);
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("leaves a footprint file the user has since edited (hash mismatch)", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);

    // User edits one of our files after install — its hash no longer matches.
    const edited = join(win64(), "ue4ss", "Mods", "HypeMyStreamMod", "enabled.txt");
    writeFileSync(edited, "user-changed-this");

    const res = await unrealHandler.uninstall!(gameDir, game);
    expect(res.removed).toContain(MOD_REL_MAIN);
    // The edited file is NOT ours to delete.
    expect(existsSync(edited)).toBe(true);
    expect(readFileSync(edited, "utf8")).toBe("user-changed-this");
  });

  it("never removes a UE4SS we do not own (no ledger entry)", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    placeUe4ss(); // user's pre-existing UE4SS — never recorded as ours

    await unrealHandler.uninstall!(gameDir, game);

    expect(existsSync(join(win64(), "ue4ss", "UE4SS.dll"))).toBe(true);
    expect(existsSync(join(win64(), "dwmapi.dll"))).toBe(true);
  });

  it("removes a UE4SS we own when its fingerprint still matches and nothing else uses it", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    placeUe4ss("ours");
    // Record ownership with the matching on-disk fingerprint (sha256 of "ours").
    const { hashFile } = await import("../install-state");
    const fp = hashFile(join(win64(), "ue4ss", "UE4SS.dll"))!;
    setRuntimeOwner(gameDir, "ue4ss", { managedByUs: true, fingerprint: fp });

    await unrealHandler.uninstall!(gameDir, game);

    expect(existsSync(join(win64(), "ue4ss", "UE4SS.dll"))).toBe(false);
    expect(getRuntimeOwner(gameDir, "ue4ss")).toBeNull();
  });

  it("keeps an owned UE4SS when its on-disk fingerprint changed (game update replaced it)", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    placeUe4ss("new-bytes-from-game-update");
    setRuntimeOwner(gameDir, "ue4ss", { managedByUs: true, fingerprint: "stale-fingerprint" });

    await unrealHandler.uninstall!(gameDir, game);

    // Fingerprint mismatch ⇒ we don't touch it.
    expect(existsSync(join(win64(), "ue4ss", "UE4SS.dll"))).toBe(true);
  });
});

// deepClean is the user-consented destructive recovery: unlike uninstall it deliberately bypasses
// the ownership/fingerprint gates and wipes the whole runtime layer, leaving the path as if UE4SS
// was never installed. These tests pin the two behaviours that differ from uninstall (removes an
// unowned runtime; refuses a shared install path) plus the ledger + ipcDir safety rails.
describe("unrealHandler.deepClean", () => {
  it("wipes the runtime layer, the mod, and this game's ledger records", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    setRuntimeOwner(gameDir, "ue4ss", { managedByUs: true, fingerprint: "whatever" });

    const res = await unrealHandler.deepClean!(gameDir, game);

    expect(res.failed).toEqual([]);
    expect(res.removed).toContain("ue4ss/");
    expect(existsSync(join(win64(), "ue4ss"))).toBe(false);
    expect(existsSync(join(win64(), "dwmapi.dll"))).toBe(false);
    expect(getRuntimeOwner(gameDir, "ue4ss")).toBeNull();
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("removes even a UE4SS we do NOT own — the consented difference from uninstall", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    // No runtime-owner record at all: the exact state uninstall refuses to touch.
    expect(getRuntimeOwner(gameDir, "ue4ss")).toBeNull();

    const res = await unrealHandler.deepClean!(gameDir, game);

    expect(res.failed).toEqual([]);
    expect(existsSync(join(win64(), "ue4ss", "UE4SS.dll"))).toBe(false);
    expect(existsSync(join(win64(), "dwmapi.dll"))).toBe(false);
  });

  it("refuses (touching nothing) when another game's footprint shares the install path", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unrealHandler.installMod!(gameDir, game);
    mockDownload(makeModZip());
    const other = { ...makeGame(), id: "other-game" };
    await unrealHandler.installMod!(gameDir, other);

    await expect(unrealHandler.deepClean!(gameDir, game)).rejects.toThrow(
      /shared with another game's mod \(other-game\)/,
    );

    expect(existsSync(join(win64(), "ue4ss", "UE4SS.dll"))).toBe(true);
    expect(getFootprint(gameDir, game.id)).not.toBeNull();
    expect(getInstall(game.id)).not.toBeNull();
  });

  it("never targets an ipcDir whose env var didn't resolve to a drive-rooted path", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    const cfg = game.engineConfig as { ipcDirs: string[] };
    cfg.ipcDirs = ["%HMS_TEST_DEFINITELY_UNSET%/HypeMyStreamX"];
    await unrealHandler.installMod!(gameDir, game);

    const res = await unrealHandler.deepClean!(gameDir, game);

    // The unresolved dir ("/HypeMyStreamX") is skipped outright — neither removed nor failed.
    expect(res.failed).toEqual([]);
    expect(res.removed).not.toContain("HypeMyStreamX/");
  });
});

// Update over the top: unreal has no preexisted sampling (the Mods/<modFolder> tree is exclusively
// ours), so the update-path concerns are reaping dropped files at their FINAL (layout-resolved) rels
// and keeping the port config out of the reap set.
describe("unrealHandler.installMod — update over the top", () => {
  // These tests depend on download ORDER (v1 then v2) — start from a clean https.get queue so a
  // stale unconsumed mockImplementationOnce from an earlier test can't shift the sequence.
  beforeEach(() => {
    vi.mocked(https.get).mockReset();
  });

  function makeModZipV2(): Buffer {
    const zip = new AdmZip();
    zip.addFile(MOD_REL_MAIN, Buffer.from("print('hi v2')"));
    zip.addFile(MOD_REL_XBOX_SIGNATURE_STAGE, Buffer.from(XBOX_SIGNATURE));
    // enabled.txt dropped in v2 — must be reaped from disk + footprint.
    return zip.toBuffer();
  }

  it("reaps a dropped mod file at its final rel; port config and kept files stay owned", async () => {
    const game = makeGame();
    mockDownload(makeModZip());
    await unrealHandler.installMod!(gameDir, game);
    expect(existsSync(join(gameDir, ...MOD_REL_ENABLED.split("/")))).toBe(true);

    mockDownload(makeModZipV2());
    const res = await unrealHandler.installMod!(gameDir, game);
    expect(res.reaped).toBe(1);
    expect(res.reapFailed).toBe(0);

    expect(existsSync(join(gameDir, ...MOD_REL_ENABLED.split("/")))).toBe(false); // dropped file reaped
    const fp = getFootprint(gameDir, game.id);
    const rels = new Set((fp?.files ?? []).map((f) => f.rel));
    expect(rels.has(MOD_REL_ENABLED)).toBe(false);
    expect(rels.has(MOD_REL_MAIN)).toBe(true);
    expect(rels.has(MOD_REL_RUNTIME)).toBe(true); // written by both installs — never superseded
    expect(existsSync(join(gameDir, ...MOD_REL_RUNTIME.split("/")))).toBe(true);
    expect(fp?.files.every((f) => f.preexisted === false)).toBe(true); // unreal semantics unchanged
  });

  it("restores the prior footprint when an update download fails", async () => {
    const game = makeGame();
    mockDownload(makeModZip());
    await unrealHandler.installMod!(gameDir, game);
    const before = getFootprint(gameDir, game.id);

    vi.mocked(https.get).mockImplementationOnce((_url: unknown, cb: unknown) => {
      const stream = new Readable({
        read() {
          this.push(null);
        },
      });
      const res = Object.assign(stream, { statusCode: 500, headers: {} });
      (cb as (r: typeof res) => void)(res);
      return { on: vi.fn() } as unknown as ReturnType<typeof https.get>;
    });
    await expect(unrealHandler.installMod!(gameDir, game)).rejects.toThrow("Download failed");

    const after = getFootprint(gameDir, game.id);
    expect(after?.status).toBe("installed");
    expect(after?.files).toEqual(before?.files);
  });
});

describe("unrealHandler.detect", () => {
  /** Lay the configured exe down inside `dir` so the exe-existence filter accepts it. */
  function placeExe(dir: string) {
    const bin = join(dir, ...BIN_REL);
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "Palworld-Win64-Shipping.exe"), "exe-bytes");
  }

  it("detects an Xbox (Game Pass) Content dir that contains the configured exe", async () => {
    const game = makeGame();
    placeExe(gameDir);
    vi.mocked(listXboxGameContentDirs).mockResolvedValueOnce([gameDir]);

    const installs = await unrealHandler.detect!(game);

    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ path: gameDir, label: "Xbox", source: "xbox" });
  });

  it("filters out an Xbox Content dir without the configured exe", async () => {
    const game = makeGame();
    vi.mocked(listXboxGameContentDirs).mockResolvedValueOnce([gameDir]);

    await expect(unrealHandler.detect!(game)).resolves.toEqual([]);
  });

  it("returns the Steam install first when both stores have the game", async () => {
    const game = makeGame();
    const xboxDir = mkdtempSync(join(tmpdir(), "unreal-xbox-"));
    try {
      placeExe(gameDir);
      placeExe(xboxDir);
      vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
      vi.mocked(listXboxGameContentDirs).mockResolvedValueOnce([xboxDir]);

      const installs = await unrealHandler.detect!(game);

      expect(installs.map((i) => i.source)).toEqual(["steam", "xbox"]);
      expect(installs[0].path).toBe(gameDir);
    } finally {
      rmSync(xboxDir, { recursive: true, force: true });
    }
  });
});

describe("unrealHandler.launch", () => {
  it("refuses to Steam-launch an Xbox (Game Pass) install and never opens the Steam URI", async () => {
    const game = makeGame();
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unrealHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "XBOX_LAUNCH_UNSUPPORTED" });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("refuses an Xbox copy of an anti-cheat game before the direct-exe bypass branch can run", async () => {
    const game = makeAntiCheatGame();
    // The exe exists — proving the refusal comes from the Xbox check, not a missing-exe error.
    placeShippingExe();
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unrealHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "XBOX_ANTICHEAT_UNSUPPORTED" });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("launches a Steam install via the steam://run URI", async () => {
    const game = makeGame();

    await expect(unrealHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith(`steam://run/${game.steamAppId}`);
  });

  it("starts a non-Steam Blueprint-only game through its root launcherExe stub, not the bare engine exe", async () => {
    const game = makeGame();
    game.steamAppId = null;
    (game.engineConfig as { launcherExe?: string }).launcherExe = "InfinitePizza.exe";
    placeShippingExe();
    writeFileSync(join(gameDir, "InfinitePizza.exe"), "stub-bytes");

    await expect(unrealHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(execFile)).toHaveBeenCalledWith(join(gameDir, "InfinitePizza.exe"), [], { cwd: gameDir });
    expect(vi.mocked(exec)).not.toHaveBeenCalled();
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });
});

describe("Epic Games Store (engine-level; no stores.epic block required)", () => {
  function epicApp(installLocation: string): EpicInstalledApp {
    return {
      displayName: "Palworld",
      installLocation,
      appName: "abc123",
      catalogNamespace: "ns",
      catalogItemId: "item",
      launchExecutable: "Pal/Binaries/Win64/Palworld-Win64-Shipping.exe",
    };
  }

  // Handlers consult the provenance probes more than once per call; these tests set persistent
  // implementations, and clearAllMocks resets calls but NOT implementations — restore them here.
  afterEach(() => {
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(null);
    vi.mocked(findEpicGameInstallPath).mockResolvedValue(null);
  });

  it("detects an Epic install with the BASE (Steam-shaped) layout — no stores.epic block involved", async () => {
    const game = makeGame();
    placeShippingExe();
    vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(gameDir);

    const installs = await unrealHandler.detect!(game);

    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ path: gameDir, label: "Epic Games", source: "epic" });
  });

  it("never offers an Epic copy whose layout deviates from the Steam shape (exe gate)", async () => {
    const game = makeGame();
    // gameDir exists but has no Pal/Binaries/Win64/<exe> — the per-machine layout gate rejects it.
    vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(gameDir);

    await expect(unrealHandler.detect!(game)).resolves.toEqual([]);
  });

  it("orders Steam before Epic and dedupes when both probes resolve the same dir", async () => {
    const game = makeGame();
    const epicDir = mkdtempSync(join(tmpdir(), "unreal-epic-"));
    try {
      placeShippingExe();
      mkdirSync(join(epicDir, ...BIN_REL), { recursive: true });
      writeFileSync(join(epicDir, ...BIN_REL, "Palworld-Win64-Shipping.exe"), "exe-bytes");
      vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
      vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(epicDir);

      const installs = await unrealHandler.detect!(game);
      expect(installs.map((i) => i.source)).toEqual(["steam", "epic"]);

      // Same dir from both probes → one card, labeled by the first (Steam) probe.
      vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
      vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(gameDir);
      const deduped = await unrealHandler.detect!(game);
      expect(deduped).toHaveLength(1);
      expect(deduped[0]).toMatchObject({ path: gameDir, source: "steam" });
    } finally {
      rmSync(epicDir, { recursive: true, force: true });
    }
  });

  it("launches an Epic-provenance install through the launcher URI, never steam:// or a bare exe", async () => {
    const game = makeGame();
    placeShippingExe();
    const app = epicApp(gameDir);
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(app);

    await expect(unrealHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith(epicLaunchUrl(app));
    expect(vi.mocked(exec)).not.toHaveBeenCalled();
    expect(vi.mocked(execFile)).not.toHaveBeenCalled();
  });

  it("refuses an Epic copy of an anti-cheat game at launch (Steam-shaped bypass is unvalidated on Epic)", async () => {
    const game = makeAntiCheatGame();
    placeShippingExe();
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(epicApp(gameDir));

    await expect(unrealHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "EPIC_ANTICHEAT_UNSUPPORTED" });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
    expect(vi.mocked(exec)).not.toHaveBeenCalled();
  });

  it("a declared stores.epic block (validated SKU) lets an anti-cheat game start via the launcher URI", async () => {
    const game = makeAntiCheatGame();
    (game.engineConfig as Record<string, unknown>).stores = {
      epic: { antiCheat: null, launch: "epic-launcher-uri" },
    };
    const app = epicApp(gameDir);
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(app);

    await expect(unrealHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith(epicLaunchUrl(app));
  });

  it("a declared launcher-only Epic SKU refuses with its own code (user starts it from Epic)", async () => {
    const game = makeGame();
    (game.engineConfig as Record<string, unknown>).stores = {
      epic: { antiCheat: null, launch: "launcher-only" },
    };
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(epicApp(gameDir));

    await expect(unrealHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "EPIC_LAUNCH_UNSUPPORTED" });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("ensureRuntime refuses an Epic path for an anti-cheat game", async () => {
    const game = makeAntiCheatGame();
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(epicApp(gameDir));

    await expect(unrealHandler.ensureRuntime!(gameDir, game)).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
    expect(getRuntimeOwner(gameDir, "ue4ss")).toBeNull();
  });

  it("installMod refuses an Epic path for an anti-cheat game before touching disk", async () => {
    const game = makeAntiCheatGame();
    placeUe4ss();
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(epicApp(gameDir));

    await expect(unrealHandler.installMod!(gameDir, game)).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });
});

describe("stores.xbox overlay (declared Game Pass SKU, issue #1004)", () => {
  // These tests set a persistent isXboxInstallPath implementation (the handlers consult it more
  // than once per call); clearAllMocks resets calls but NOT implementations, so restore it here.
  afterEach(() => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(false);
  });

  /** Palworld's anti-cheat config plus a validated GDK declaration. */
  function makeDeclaredXboxGame(launch: "gdk-registered-exe" | "launcher-only" = "gdk-registered-exe"): Game {
    const game = makeAntiCheatGame();
    (game.engineConfig as Record<string, unknown>).stores = {
      xbox: {
        binariesPath: "Pal/Binaries/WinGDK",
        exeName: "Palworld-WinGDK-Shipping.exe",
        ue4ssSettingsPatch: { MajorVersion: "4", MinorVersion: "27" },
        antiCheat: null,
        launch,
      },
    };
    return game;
  }

  function placeGdkExe(): void {
    const gdk = join(gameDir, "Pal", "Binaries", "WinGDK");
    mkdirSync(gdk, { recursive: true });
    writeFileSync(join(gdk, "Palworld-WinGDK-Shipping.exe"), "gdk-exe");
  }

  it("detects an Xbox install by the declared GDK exe, which the Steam-shaped filter would reject", async () => {
    const game = makeDeclaredXboxGame();
    placeGdkExe(); // note: no Win64 exe on disk
    vi.mocked(listXboxGameContentDirs).mockResolvedValueOnce([gameDir]);

    const installs = await unrealHandler.detect!(game);

    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ path: gameDir, source: "xbox" });
  });

  it("still rejects a GDK-declared game's Xbox dir when the declared exe is absent", async () => {
    const game = makeDeclaredXboxGame();
    placeShippingExe(); // only the Steam-shaped Win64 exe exists
    vi.mocked(listXboxGameContentDirs).mockResolvedValueOnce([gameDir]);

    await expect(unrealHandler.detect!(game)).resolves.toEqual([]);
  });

  it("lets a declared SKU through the anti-cheat gate and starts its registered executable", async () => {
    const game = makeDeclaredXboxGame("gdk-registered-exe");
    const executable = join(gameDir, "Palworld.exe");
    writeFileSync(
      join(gameDir, "MicrosoftGame.config"),
      '<Game><ExecutableList><Executable Name="Palworld.exe" TargetDeviceFamily="PC" /></ExecutableList></Game>',
    );
    writeFileSync(executable, "exe");
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(unrealHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(execFile)).toHaveBeenCalledWith(executable, [], { cwd: gameDir });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("routes a launcher-only SKU to the launch-from-Xbox-app message, not the anti-cheat refusal", async () => {
    const game = makeDeclaredXboxGame("launcher-only");
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(unrealHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "XBOX_LAUNCH_UNSUPPORTED" });
  });

  it("applies the declared Xbox UE4SS settings patch to a managed runtime", async () => {
    const game = makeDeclaredXboxGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    const settings = "[EngineVersionOverride]\nMajorVersion = \nMinorVersion = \n";
    mockUe4ssDownload(makeUe4ssZip(settings));

    await unrealHandler.ensureRuntime!(gameDir, game);

    const installed = readFileSync(join(gameDir, "Pal", "Binaries", "WinGDK", "ue4ss", "UE4SS-settings.ini"), "utf8");
    expect(installed).toContain("MajorVersion = 4");
    expect(installed).toContain("MinorVersion = 27");
  });

  it("fails ensureRuntime loudly when the shipped ini lacks a store-required settings key", async () => {
    // The 4.27 override is load-bearing on WinGDK — without it UE4SS crashes the game ~25s in. If a
    // UE4SS release stops shipping the [EngineVersionOverride] keys, the old soft skip (console.warn)
    // would reintroduce that crash while the UI reports the runtime installed. It must fail instead.
    const game = makeDeclaredXboxGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    mockUe4ssDownload(makeUe4ssZip("[Debug]\nConsoleEnabled = 1\n")); // no MajorVersion/MinorVersion keys

    await expect(unrealHandler.ensureRuntime!(gameDir, game)).rejects.toThrow(
      /required UE4SS settings \(MajorVersion, MinorVersion\)/,
    );
    // Ownership was recorded before the failed patch: the extracted runtime is provably OURS, so a
    // retry reinstalls it instead of adopting the misconfigured copy as a customer-owned UE4SS.
    expect(getRuntimeOwner(gameDir, "ue4ss")).toMatchObject({ managedByUs: true });
  });

  it("still soft-skips a missing base settingsPatch key — only store-declared keys are hard", async () => {
    const game = makeDeclaredXboxGame();
    (game.engineConfig as { ue4ss: unknown }).ue4ss = {
      variant: "okaetsu-palworld",
      settingsPatch: { ConsoleEnabled: "0" }, // base-config nicety, absent from this release's ini
    };
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    mockUe4ssDownload(makeUe4ssZip("[EngineVersionOverride]\nMajorVersion = \nMinorVersion = \n"));

    const res = await unrealHandler.ensureRuntime!(gameDir, game);

    expect(res.managedByUs).toBe(true);
    const ini = readFileSync(join(gameDir, "Pal", "Binaries", "WinGDK", "ue4ss", "UE4SS-settings.ini"), "utf8");
    expect(ini).toContain("MajorVersion = 4");
    expect(ini).toContain("MinorVersion = 27");
  });

  it("relocates a Steam-authored mod zip onto the declared GDK binaries dir", async () => {
    // The real Palworld zip carries Pal/Binaries/Win64/... in its entry paths (it extracts onto the
    // install root), so without relocation the mod lands in a dir the GDK build's UE4SS never loads
    // from — present on disk, silently inert. Observed on a real Game Pass install.
    const game = makeDeclaredXboxGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    const gdk = join(gameDir, "Pal", "Binaries", "WinGDK");
    mkdirSync(join(gdk, "ue4ss"), { recursive: true });
    writeFileSync(join(gdk, "ue4ss", "UE4SS.dll"), "ue4ss");
    writeFileSync(join(gdk, "dwmapi.dll"), "dwmapi");
    mockDownload(makeModZip()); // entries are Pal/Binaries/Win64/...

    const res = await unrealHandler.installMod!(gameDir, game);

    const modScriptsGdk = join(gdk, "ue4ss", "Mods", "HypeMyStreamMod", "scripts");
    expect(existsSync(join(modScriptsGdk, "main.lua"))).toBe(true);
    const activeSignature = join(gdk, "ue4ss", "UE4SS_Signatures", "GUObjectArray.lua");
    expect(readFileSync(activeSignature, "utf8")).toBe(XBOX_SIGNATURE);
    expect(
      existsSync(join(gdk, "ue4ss", "Mods", "HypeMyStreamMod", "store-overlays", "xbox", "UE4SS_Signatures")),
    ).toBe(false);
    // No mod FILE may remain under the Steam-SKU binaries dir. (The dir itself can survive here —
    // beforeEach pre-creates the Win64 tree and places a UE4SS in it, so it is never empty to prune.)
    expect(
      existsSync(join(gameDir, "Pal", "Binaries", "Win64", "ue4ss", "Mods", "HypeMyStreamMod", "scripts", "main.lua")),
    ).toBe(false);
    expect(
      existsSync(join(gameDir, "Pal", "Binaries", "Win64", "ue4ss", "Mods", "HypeMyStreamMod", "enabled.txt")),
    ).toBe(false);
    // The footprint must describe the FINAL location, or uninstall would miss the files entirely.
    const fp = getFootprint(gameDir, game.id);
    expect(fp?.files.every((f) => f.rel.startsWith("Pal/Binaries/WinGDK/"))).toBe(true);
    expect(fp?.files.some((f) => f.rel.endsWith("ue4ss/UE4SS_Signatures/GUObjectArray.lua"))).toBe(true);
    expect(fp?.files.some((f) => f.rel.includes("store-overlays/xbox"))).toBe(false);
    expect(res.filesWritten).toBeGreaterThan(0);
  });

  it("refuses to replace a streamer-owned Xbox UE4SS signature", async () => {
    const game = makeDeclaredXboxGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    const gdk = join(gameDir, "Pal", "Binaries", "WinGDK");
    mkdirSync(join(gdk, "ue4ss", "UE4SS_Signatures"), { recursive: true });
    writeFileSync(join(gdk, "ue4ss", "UE4SS.dll"), "ue4ss");
    writeFileSync(join(gdk, "dwmapi.dll"), "dwmapi");
    const signature = join(gdk, "ue4ss", "UE4SS_Signatures", "GUObjectArray.lua");
    writeFileSync(signature, "streamer-owned-signature");
    mockDownload(makeModZip());

    await expect(unrealHandler.installMod!(gameDir, game)).rejects.toThrow(
      "Refusing to overwrite an existing UE4SS signature",
    );
    expect(readFileSync(signature, "utf8")).toBe("streamer-owned-signature");
    // The refusal is a PREFLIGHT on the downloaded zip: nothing was extracted or relocated, and no
    // footprint survives — the install path is exactly as it was before the attempt. (The empty
    // Win64 mod scripts dir is beforeEach's fixture, so assert on the zip's FILES.)
    expect(existsSync(join(gdk, "ue4ss", "Mods", "HypeMyStreamMod"))).toBe(false);
    expect(existsSync(join(modScripts(), "main.lua"))).toBe(false);
    expect(existsSync(join(win64(), "ue4ss", "Mods", "HypeMyStreamMod", "enabled.txt"))).toBe(false);
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });

  it("prunes the empty Win64 tree the extract created rather than leaving a phantom mod folder", async () => {
    // Same flow, but on a game dir with NO pre-existing Win64 tree — i.e. a real GDK install, where
    // every directory under the Steam-SKU binaries path was created by the extract and must go.
    const game = makeDeclaredXboxGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    rmSync(join(gameDir, "Pal", "Binaries", "Win64"), { recursive: true, force: true });
    const gdk = join(gameDir, "Pal", "Binaries", "WinGDK");
    mkdirSync(join(gdk, "ue4ss"), { recursive: true });
    writeFileSync(join(gdk, "ue4ss", "UE4SS.dll"), "ue4ss");
    writeFileSync(join(gdk, "dwmapi.dll"), "dwmapi");
    mockDownload(makeModZip());

    await unrealHandler.installMod!(gameDir, game);

    expect(existsSync(join(gameDir, "Pal", "Binaries", "Win64"))).toBe(false);
    expect(existsSync(join(gdk, "ue4ss", "Mods", "HypeMyStreamMod", "scripts", "main.lua"))).toBe(true);
  });

  it("installs into the declared GDK binaries dir instead of Win64", async () => {
    const game = makeDeclaredXboxGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    const gdk = join(gameDir, "Pal", "Binaries", "WinGDK");
    mkdirSync(join(gdk, "ue4ss"), { recursive: true });
    writeFileSync(join(gdk, "ue4ss", "UE4SS.dll"), "ue4ss");
    writeFileSync(join(gdk, "dwmapi.dll"), "dwmapi");

    const state = await unrealHandler.inspect!(gameDir, game);

    expect(state.runtimePresent).toBe(true); // read from WinGDK, not Win64
  });
});

describe("anti-cheat × Game Pass install gate", () => {
  // Handlers consult isXboxInstallPath more than once per call (effective-config resolution plus
  // the guard), so these use a persistent implementation and restore it afterwards.
  afterEach(() => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(false);
  });

  it("ensureRuntime refuses an Xbox path for an anti-cheat game", async () => {
    const game = makeAntiCheatGame();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(unrealHandler.ensureRuntime!(gameDir, game)).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
    expect(getRuntimeOwner(gameDir, "ue4ss")).toBeNull();
  });

  it("installMod refuses an Xbox path for an anti-cheat game before touching disk", async () => {
    const game = makeAntiCheatGame();
    placeUe4ss();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);

    await expect(unrealHandler.installMod!(gameDir, game)).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("leaves a Steam path untouched by the gate (anti-cheat game, non-Xbox install)", async () => {
    const game = makeAntiCheatGame();
    placeShippingExe();

    await expect(unrealHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled(); // direct-exe bypass, not steam://run
    expect(vi.mocked(exec)).toHaveBeenCalledWith(
      expect.stringContaining("Palworld-Win64-Shipping.exe"),
      expect.objectContaining({ env: expect.objectContaining({ SteamAppId: "1623730" }) }),
    );
  });
});
