import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let userDataDir: string;
let gameDir: string;

vi.mock("node:child_process", () => ({ execFile: vi.fn() }));

vi.mock("node:https", () => ({ get: vi.fn() }));

// Steam detection must not touch the real machine.
vi.mock("../../steam/library-folders", () => ({
  findSteamGameInstallPath: vi.fn(async () => null),
}));

// Epic detection must not touch the real machine either.
vi.mock("../../epic/library", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../epic/library")>();
  return {
    ...actual,
    findEpicGameInstallPath: vi.fn(async () => null),
    findEpicAppByInstallPath: vi.fn(async () => null),
  };
});

// Xbox (Game Pass) detection must not touch the real machine either.
vi.mock("../../xbox/library", () => ({
  findXboxGameInstallPath: vi.fn(async () => null),
  isXboxInstallPath: vi.fn(async () => false),
}));

import { execFile } from "node:child_process";
import * as https from "node:https";
import { findEpicAppByInstallPath, findEpicGameInstallPath, parseEpicItemManifest } from "../../epic/library";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { installTestHost } from "../../test-support/test-host";
import { findXboxGameInstallPath, isXboxInstallPath } from "../../xbox/library";
import { getFootprint, getInstall, getRuntimeOwner, hashFile, setRuntimeOwner } from "../install-state";
import { resolveSharedRuntime, runtimeGateApplies } from "../types";
import { unityHandler } from "./handler";

const shell = { openPath: vi.fn(), openExternal: vi.fn() };
installTestHost({ appDataDir: () => userDataDir, shell });

const MOD_FILE_URL = "https://example.com/mods/waterpark/abc.zip";

function makeTfpNativeGame(): Game {
  return {
    ...makeGame(),
    id: "game-seven-days-to-die",
    name: "7 Days to Die",
    modFileUrl: "https://example.com/mods/seven-days-to-die/native.zip",
    steamAppId: "251570",
    engineConfig: {
      engine: "unity",
      port: 6098,
      loader: {
        kind: "tfp-native",
        modFolder: "Mods/Rarvibe",
        marker: "EmbeddedServerPlugin.dll",
      },
      exeName: "7DaysToDie.exe",
      antiCheat: {
        type: "direct-exe",
        steamAppId: "251570",
        label: "Easy Anti-Cheat",
      },
    },
  };
}

function makeGame(): Game {
  return {
    id: "waterpark-simulator",
    name: "Waterpark Simulator",
    iconUrl: null,
    bannerUrl: null,
    description: null,
    engine: "unity",
    gameLocation: null,
    modFileUrl: MOD_FILE_URL,
    modVersion: "1.0.0",
    releaseStatus: "live",
    hmacEnabled: true,
    steamAppId: "2420510",
    engineConfig: {},
    createdAt: "",
    updatedAt: "",
  } as Game;
}

const ES_PLUGIN = "BepInEx/plugins/EmbeddedServer/EmbeddedServerPlugin.dll";
const ES_MOD = "BepInEx/plugins/EmbeddedServer/mods/EmbeddedServer.Mod.dll";
const HMS_PLUGIN = "BepInEx/plugins/HypeMyStream/HypeMyStream.GWYF.Plugin.dll";
const HMS_SERVER = "BepInEx/plugins/HypeMyStream/EmbeddedServer.dll";
const HMS_MOD = "BepInEx/plugins/HypeMyStream/mods/EmbeddedServer.Mod.dll";
const TFP_FILES = [
  "Mods/Rarvibe/ModInfo.xml",
  "Mods/Rarvibe/EmbeddedServer.dll",
  "Mods/Rarvibe/EmbeddedServerPlugin.dll",
  "Mods/Rarvibe/mods/EmbeddedServer.Mod.dll",
];

function makeTfpNativeZip(): Buffer {
  const zip = new AdmZip();
  for (const rel of TFP_FILES) zip.addFile(rel, Buffer.from(rel));
  return zip.toBuffer();
}

/** A Unity mod zip carrying only our EmbeddedServer plugin (BepInEx installed separately). */
function makeModZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile(ES_PLUGIN, Buffer.from("plugin-dll"));
  zip.addFile(ES_MOD, Buffer.from("mod-dll"));
  return zip.toBuffer();
}

/** A rebranded Unity mod zip carrying the plugin under BepInEx/plugins/HypeMyStream. */
function makeHypeMyStreamZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile(HMS_PLUGIN, Buffer.from("plugin-dll"));
  zip.addFile(HMS_SERVER, Buffer.from("server-dll"));
  zip.addFile(HMS_MOD, Buffer.from("mod-dll"));
  return zip.toBuffer();
}

/** A Unity mod zip that ALSO bundles BepInEx core (to exercise preexisted handling). */
function makeBundledZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile("BepInEx/core/BepInEx.dll", Buffer.from("bepinex-core"));
  zip.addFile(ES_PLUGIN, Buffer.from("plugin-dll"));
  return zip.toBuffer();
}

/** A Unity mod zip carrying BepInEx 6's renamed core assembly. */
function makeBundledV6Zip(): Buffer {
  const zip = new AdmZip();
  zip.addFile("BepInEx/core/BepInEx.Core.dll", Buffer.from("bepinex-6-core"));
  zip.addFile(HMS_PLUGIN, Buffer.from("plugin-dll"));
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

/** Lay down a BepInEx install on disk so hasBepInEx() is true. */
function placeBepInEx(content = "bepinex-core", coreDll = "BepInEx.dll") {
  const dir = join(gameDir, "BepInEx", "core");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, coreDll), content);
}

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), "unity-userdata-"));
  gameDir = mkdtempSync(join(tmpdir(), "unity-gamedir-"));
});
afterEach(() => {
  rmSync(userDataDir, { recursive: true, force: true });
  rmSync(gameDir, { recursive: true, force: true });
  vi.clearAllMocks();
});

function makeEpicApp(installLocation: string) {
  return parseEpicItemManifest(
    JSON.stringify({
      DisplayName: "Tuk Tuk Race",
      InstallLocation: installLocation,
      LaunchExecutable: "Tuk Tuk Race.exe",
      AppName: "tuktukapp",
      CatalogNamespace: "ns",
      CatalogItemId: "item",
    }),
  );
}

describe("unityHandler.detect", () => {
  it("returns an Epic install for a game with no Steam App ID", async () => {
    vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(gameDir);
    const game = { ...makeGame(), steamAppId: null } as Game;
    const installs = await unityHandler.detect?.(game);
    expect(installs).toEqual([
      {
        gameId: game.id,
        path: gameDir,
        label: "Epic Games",
        source: "epic",
        details: ["BepInEx missing", "no mod"],
      },
    ]);
  });

  it("keeps Steam first and dedupes when both point at the same dir", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
    vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(gameDir);
    const installs = await unityHandler.detect?.(makeGame());
    expect(installs?.map((i) => i.label)).toEqual(["Steam"]);
  });

  it("returns both installs for a dual Steam + Epic setup", async () => {
    const epicDir = mkdtempSync(join(tmpdir(), "unity-epicdir-"));
    try {
      vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
      vi.mocked(findEpicGameInstallPath).mockResolvedValueOnce(epicDir);
      const installs = await unityHandler.detect?.(makeGame());
      expect(installs?.map((i) => i.label)).toEqual(["Steam", "Epic Games"]);
    } finally {
      rmSync(epicDir, { recursive: true, force: true });
    }
  });

  it("normalizes a nested Steam depot to its only Unity executable root", async () => {
    const nested = join(gameDir, "How to Fish");
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, "How to Fish.exe"), "exe");
    mkdirSync(join(nested, "How to Fish_Data"));
    vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);

    const game = {
      ...makeGame(),
      id: "game-how-to-fish",
      name: "How to Fish",
      steamAppId: "4001890",
    } as Game;
    const installs = await unityHandler.detect?.(game);

    expect(installs).toEqual([
      {
        gameId: game.id,
        path: nested,
        label: "Steam",
        source: "steam",
        details: ["BepInEx missing", "no mod"],
      },
    ]);
  });

  it("keeps a real Unity root even when a child directory also resembles a Unity game", async () => {
    writeFileSync(join(gameDir, "Waterpark Simulator.exe"), "exe");
    mkdirSync(join(gameDir, "Waterpark Simulator_Data"));
    const nested = join(gameDir, "Nested Tool");
    mkdirSync(join(nested, "Nested Tool_Data"), { recursive: true });
    writeFileSync(join(nested, "Nested Tool.exe"), "exe");
    vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);

    const installs = await unityHandler.detect?.(makeGame());

    expect(installs?.[0]?.path).toBe(gameDir);
  });

  it("does not guess when a container has multiple nested Unity roots", async () => {
    for (const name of ["First Game", "Second Game"]) {
      const nested = join(gameDir, name);
      mkdirSync(join(nested, `${name}_Data`), { recursive: true });
      writeFileSync(join(nested, `${name}.exe`), "exe");
    }
    vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);

    const installs = await unityHandler.detect?.(makeGame());

    expect(installs?.[0]?.path).toBe(gameDir);
  });

  it("ignores nested executables without a matching Unity data directory", async () => {
    const nested = join(gameDir, "Launcher");
    mkdirSync(nested);
    writeFileSync(join(nested, "Launcher.exe"), "exe");
    vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);

    const installs = await unityHandler.detect?.(makeGame());

    expect(installs?.[0]?.path).toBe(gameDir);
  });
});

describe("unityHandler.launch", () => {
  it("launches an Epic install through the Epic launcher URI", async () => {
    vi.mocked(findEpicAppByInstallPath).mockResolvedValueOnce(makeEpicApp(gameDir));
    const game = { ...makeGame(), steamAppId: null } as Game;
    await unityHandler.launch?.(gameDir, game);
    expect(shell.openExternal).toHaveBeenCalledWith(
      "com.epicgames.launcher://apps/ns%3Aitem%3Atuktukapp?action=launch&silent=true",
    );
  });

  it("launches a non-Epic install via the Steam URI", async () => {
    await unityHandler.launch?.(gameDir, makeGame());
    expect(shell.openExternal).toHaveBeenCalledWith("steam://run/2420510");
  });

  it("throws for a non-Epic install with no Steam App ID", async () => {
    const game = { ...makeGame(), steamAppId: null } as Game;
    await expect(unityHandler.launch?.(gameDir, game)).rejects.toThrow(/No Steam App ID/);
  });
});

describe("unityHandler.descriptor", () => {
  it("declares a localhost-http transport and the bepinex shared runtime", () => {
    expect(unityHandler.descriptor.engine).toBe("unity");
    expect(unityHandler.descriptor.sharedRuntime).toBe("bepinex");
    expect(unityHandler.descriptor.transport).toEqual({ kind: "localhost-http", pathPrefix: "/api" });
    expect(resolveSharedRuntime(unityHandler, makeGame())).toBe("bepinex");
    expect(resolveSharedRuntime(unityHandler, makeTfpNativeGame())).toBeNull();
  });

  // Regression (0.3.115): the IPC runtime gate refused GAME_INSTALL_MOD when inspect() reported
  // runtimePresent=false — but for unity that is the normal fresh-install state, because BepInEx
  // ships inside the mod zip and there is no wizard runtime step to satisfy the refusal. The gate
  // must only apply to engines with a separate ensureRuntime installer.
  it("is never subject to the pre-install runtime gate (BepInEx arrives with the mod zip)", () => {
    expect(unityHandler.ensureRuntime).toBeUndefined();
    expect(runtimeGateApplies(unityHandler, makeGame())).toBe(false);
    expect(runtimeGateApplies(unityHandler, makeTfpNativeGame())).toBe(false);
  });
});

describe("unityHandler.installMod", () => {
  it("captures a hashed footprint of exactly the files written + records installs.json", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    const res = await unityHandler.installMod!(gameDir, game);
    expect(res.filesWritten).toBe(2);

    const fp = getFootprint(gameDir, game.id);
    expect(fp?.status).toBe("installed");
    expect(fp?.runtime).toBe("bepinex");
    expect(new Set((fp?.files ?? []).map((f) => f.rel))).toEqual(new Set([ES_MOD, ES_PLUGIN]));
    for (const f of fp?.files ?? []) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);

    const rec = getInstall(game.id);
    expect(rec?.path).toBe(gameDir);
    expect(rec?.sourceHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("claims BepInEx ownership only when WE first wrote it (it wasn't already present)", async () => {
    mockDownload(makeBundledZip());
    await unityHandler.installMod!(gameDir, makeGame());
    expect(getRuntimeOwner(gameDir, "bepinex")?.managedByUs).toBe(true);
  });

  it("never claims a BepInEx the streamer already had on disk", async () => {
    placeBepInEx();
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, makeGame());
    expect(getRuntimeOwner(gameDir, "bepinex")?.managedByUs).toBe(false);
  });

  it("recognizes and fingerprints a bundled BepInEx 6 runtime", async () => {
    mockDownload(makeBundledV6Zip());
    const game = makeGame();
    await unityHandler.installMod!(gameDir, game);

    const core = join(gameDir, "BepInEx", "core", "BepInEx.Core.dll");
    expect(await unityHandler.inspect!(gameDir, game)).toMatchObject({
      installed: true,
      runtimePresent: true,
      runtimeManagedByUs: true,
    });
    expect(getRuntimeOwner(gameDir, "bepinex")?.fingerprint).toBe(hashFile(core));
  });

  it("never claims a pre-existing BepInEx 6 runtime", async () => {
    placeBepInEx("user-bepinex-6", "BepInEx.Core.dll");
    mockDownload(makeHypeMyStreamZip());
    await unityHandler.installMod!(gameDir, makeGame());
    expect(getRuntimeOwner(gameDir, "bepinex")?.managedByUs).toBe(false);
  });
});

describe("unityHandler.inspect", () => {
  it("reports disk facts: mod present, runtime present, ledger ownership", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unityHandler.installMod!(gameDir, game);
    placeBepInEx();
    setRuntimeOwner(gameDir, "bepinex", { managedByUs: true, fingerprint: "x" });

    const state = await unityHandler.inspect!(gameDir, game);
    expect(state.installed).toBe(true);
    expect(state.runtimePresent).toBe(true);
    expect(state.runtimeManagedByUs).toBe(true);
  });

  it("recognizes rebranded HypeMyStream plugin folders as installed", async () => {
    mockDownload(makeHypeMyStreamZip());
    const game = makeGame();
    await unityHandler.installMod!(gameDir, game);

    const state = await unityHandler.inspect!(gameDir, game);
    expect(state.installed).toBe(true);
  });

  it("runtimeManagedByUs=false with no ledger entry", async () => {
    placeBepInEx();
    const state = await unityHandler.inspect!(gameDir, makeGame());
    expect(state.runtimePresent).toBe(true);
    expect(state.runtimeManagedByUs).toBe(false);
    expect(state.installed).toBe(false);
  });

  it("reports a BepInEx 6 core assembly as a present runtime", async () => {
    placeBepInEx("bepinex-6-core", "BepInEx.Core.dll");
    const state = await unityHandler.inspect!(gameDir, makeGame());
    expect(state.runtimePresent).toBe(true);
  });
});

describe("unityHandler.uninstall", () => {
  it("removes only our untouched footprint files, then prunes the empty EmbeddedServer folder", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unityHandler.installMod!(gameDir, game);

    const res = await unityHandler.uninstall!(gameDir, game);
    expect(res.removed).toContain(ES_PLUGIN);
    expect(existsSync(join(gameDir, "BepInEx", "plugins", "EmbeddedServer"))).toBe(false);
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("leaves a footprint file the streamer has since edited (hash mismatch)", async () => {
    mockDownload(makeModZip());
    const game = makeGame();
    await unityHandler.installMod!(gameDir, game);

    const edited = join(gameDir, ...ES_MOD.split("/"));
    writeFileSync(edited, "user-changed-this");

    const res = await unityHandler.uninstall!(gameDir, game);
    expect(res.removed).toContain(ES_PLUGIN);
    expect(existsSync(edited)).toBe(true);
    expect(readFileSync(edited, "utf8")).toBe("user-changed-this");
  });

  it("never deletes a BepInEx the streamer had before we installed (preexisted-gated)", async () => {
    // BepInEx core is on disk first; our bundled zip overwrites it. Because preexisted is sampled
    // before extract, that file is recorded preexisted=true and is NOT removed on uninstall.
    placeBepInEx("user-bepinex");
    mockDownload(makeBundledZip());
    const game = makeGame();
    await unityHandler.installMod!(gameDir, game);

    await unityHandler.uninstall!(gameDir, game);
    expect(existsSync(join(gameDir, "BepInEx", "core", "BepInEx.dll"))).toBe(true);
  });
});

describe("unityHandler TFP-native lifecycle", () => {
  it("refuses to install a game with no supported loader", async () => {
    const game = makeTfpNativeGame();
    game.engineConfig = {
      engine: "unity",
      port: 6139,
      antiCheat: null,
      loader: { kind: "none", modFolder: "HypeMyStream/LeafItAlone", marker: "Leaf.NativeBootstrap.dll" },
    };
    await expect(unityHandler.installMod!(gameDir, game)).rejects.toThrow(/no supported mod loader/);
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });
  it("resolves no shared runtime and reports setup-ready without BepInEx", async () => {
    const game = makeTfpNativeGame();

    expect(unityHandler.sharedRuntimeFor?.(game)).toBeNull();
    expect(await unityHandler.inspect!(gameDir, game)).toEqual({
      installed: false,
      runtimePresent: true,
      runtimeManagedByUs: false,
    });
  });

  it("installs the native Mods/Rarvibe footprint without touching or claiming BepInEx", async () => {
    placeBepInEx("streamer-owned-bepinex");
    mockDownload(makeTfpNativeZip());
    const game = makeTfpNativeGame();

    const result = await unityHandler.installMod!(gameDir, game);

    expect(result.filesWritten).toBe(TFP_FILES.length);
    expect(getFootprint(gameDir, game.id)).toMatchObject({
      status: "installed",
      runtime: undefined,
    });
    expect(new Set(getFootprint(gameDir, game.id)?.files.map((file) => file.rel))).toEqual(new Set(TFP_FILES));
    expect(getRuntimeOwner(gameDir, "bepinex")).toBeNull();
    expect(readFileSync(join(gameDir, "BepInEx", "core", "BepInEx.dll"), "utf8")).toBe("streamer-owned-bepinex");
    expect(await unityHandler.inspect!(gameDir, game)).toMatchObject({
      installed: true,
      runtimePresent: true,
      runtimeManagedByUs: false,
    });
  });

  it("uninstalls only the owned native folder and preserves sibling mods", async () => {
    const sibling = join(gameDir, "Mods", "OtherMod", "Other.dll");
    mkdirSync(join(gameDir, "Mods", "OtherMod"), { recursive: true });
    writeFileSync(sibling, "third-party");

    mockDownload(makeTfpNativeZip());
    const game = makeTfpNativeGame();
    await unityHandler.installMod!(gameDir, game);
    const result = await unityHandler.uninstall!(gameDir, game);

    expect(new Set(result.removed)).toEqual(new Set(TFP_FILES));
    expect(existsSync(join(gameDir, "Mods", "Rarvibe"))).toBe(false);
    expect(readFileSync(sibling, "utf8")).toBe("third-party");
  });

  it("launches the manifest executable directly with SteamAppId instead of the EAC Steam route", async () => {
    const game = makeTfpNativeGame();
    const exe = join(gameDir, "7DaysToDie.exe");
    writeFileSync(exe, "fixture");

    await unityHandler.launch!(gameDir, game);

    expect(execFile).toHaveBeenCalledWith(exe, [], {
      cwd: gameDir,
      env: expect.objectContaining({ SteamAppId: "251570" }),
    });
  });
});
// The Update button installs OVER THE TOP (no uninstall first) — these cover ownership continuity,
// superseded-file reaping, and the crash/failure journal across that path.
describe("unityHandler.installMod — update over the top", () => {
  /** v2 of the bundled zip: same BepInEx core bytes, new plugin bytes. */
  function makeBundledZipV2(): Buffer {
    const zip = new AdmZip();
    zip.addFile("BepInEx/core/BepInEx.dll", Buffer.from("bepinex-core"));
    zip.addFile(ES_PLUGIN, Buffer.from("plugin-dll-v2"));
    return zip.toBuffer();
  }

  /** v2 that RENAMES the mod DLL (ES_MOD dropped, replacement added). */
  function makeRenamedModZip(): Buffer {
    const zip = new AdmZip();
    zip.addFile(ES_PLUGIN, Buffer.from("plugin-dll-v2"));
    zip.addFile("BepInEx/plugins/EmbeddedServer/mods/EmbeddedServer.Mod.V2.dll", Buffer.from("mod-dll-v2"));
    return zip.toBuffer();
  }

  function mockDownloadFailure() {
    vi.mocked(https.get).mockImplementationOnce((_url: unknown, cb: unknown) => {
      const stream = new Readable({
        read() {
          this.push(null);
        },
      });
      const res = Object.assign(stream, { statusCode: 404, headers: {} });
      (cb as (r: typeof res) => void)(res);
      return { on: vi.fn() } as unknown as ReturnType<typeof https.get>;
    });
  }

  it("keeps unchanged-path files OWNED across an update (no ownership decay), so uninstall still removes them", async () => {
    const game = makeGame();
    mockDownload(makeBundledZip());
    await unityHandler.installMod!(gameDir, game); // fresh: everything owned

    mockDownload(makeBundledZipV2());
    await unityHandler.installMod!(gameDir, game); // over the top

    const fp = getFootprint(gameDir, game.id);
    // Both files existed pre-write, but the prior footprint owned them byte-identical → still ours.
    expect(fp?.files.every((f) => f.preexisted === false)).toBe(true);

    await unityHandler.uninstall!(gameDir, game);
    expect(existsSync(join(gameDir, "BepInEx", "core", "BepInEx.dll"))).toBe(false);
    expect(existsSync(join(gameDir, ...ES_PLUGIN.split("/")))).toBe(false);
  });

  it("reaps a renamed mod DLL from disk and footprint (no double-load leftover)", async () => {
    const game = makeGame();
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, game);

    mockDownload(makeRenamedModZip());
    const res = await unityHandler.installMod!(gameDir, game);
    expect(res.reaped).toBe(1);
    expect(res.reapFailed).toBe(0);

    expect(existsSync(join(gameDir, ...ES_MOD.split("/")))).toBe(false); // old name gone from disk
    const rels = new Set(getFootprint(gameDir, game.id)?.files.map((f) => f.rel));
    expect(rels.has(ES_MOD)).toBe(false);
    expect(rels.has("BepInEx/plugins/EmbeddedServer/mods/EmbeddedServer.Mod.V2.dll")).toBe(true);
  });

  it("demotes a file the user edited between installs to preexisted (no longer provably ours)", async () => {
    const game = makeGame();
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, game);
    writeFileSync(join(gameDir, ...ES_MOD.split("/")), "user-changed-this");

    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, game);

    const entry = getFootprint(gameDir, game.id)?.files.find((f) => f.rel === ES_MOD);
    expect(entry?.preexisted).toBe(true);

    await unityHandler.uninstall!(gameDir, game);
    expect(existsSync(join(gameDir, ...ES_MOD.split("/")))).toBe(true); // preexisted → never deleted
  });

  it("keeps a streamer's pre-existing BepInEx preexisted across an update (never flips to owned)", async () => {
    placeBepInEx("user-bepinex");
    const game = makeGame();
    mockDownload(makeBundledZip());
    await unityHandler.installMod!(gameDir, game); // BepInEx.dll recorded preexisted=true

    mockDownload(makeBundledZipV2());
    await unityHandler.installMod!(gameDir, game);

    const entry = getFootprint(gameDir, game.id)?.files.find((f) => f.rel === "BepInEx/core/BepInEx.dll");
    expect(entry?.preexisted).toBe(true); // prior entry was preexisted → not inheritable
  });

  it("restores the prior footprint when an update download fails (Repair path, not next-boot cleanup)", async () => {
    const game = makeGame();
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, game);
    const before = getFootprint(gameDir, game.id);

    mockDownloadFailure();
    await expect(unityHandler.installMod!(gameDir, game)).rejects.toThrow("Download failed");

    const after = getFootprint(gameDir, game.id);
    expect(after?.status).toBe("installed");
    expect(after?.files).toEqual(before?.files);
    expect(getInstall(game.id)?.path).toBe(gameDir); // install record untouched
  });

  it("clears the journal when a FRESH install fails (no prior to restore)", async () => {
    const game = makeGame();
    mockDownloadFailure();
    await expect(unityHandler.installMod!(gameDir, game)).rejects.toThrow("Download failed");
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });
});

describe("unityHandler.detect", () => {
  it("detects an Xbox (Game Pass) install by game name when Steam has nothing", async () => {
    const game = makeGame();
    vi.mocked(findXboxGameInstallPath).mockResolvedValueOnce(gameDir);

    const installs = await unityHandler.detect!(game);

    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ gameId: game.id, path: gameDir, label: "Xbox", source: "xbox" });
    expect(vi.mocked(findXboxGameInstallPath)).toHaveBeenCalledWith(game.name);
  });

  it("returns Steam first when both stores have the game installed", async () => {
    const game = makeGame();
    const xboxDir = mkdtempSync(join(tmpdir(), "unity-xbox-"));
    try {
      vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
      vi.mocked(findXboxGameInstallPath).mockResolvedValueOnce(xboxDir);

      const installs = await unityHandler.detect!(game);

      expect(installs.map((i) => i.source)).toEqual(["steam", "xbox"]);
      expect(installs[0].path).toBe(gameDir);
      expect(installs[1].path).toBe(xboxDir);
    } finally {
      rmSync(xboxDir, { recursive: true, force: true });
    }
  });

  it("still detects an Xbox install for a game with no Steam App ID", async () => {
    const game = { ...makeGame(), steamAppId: null } as Game;
    vi.mocked(findXboxGameInstallPath).mockResolvedValueOnce(gameDir);

    const installs = await unityHandler.detect!(game);

    expect(installs).toHaveLength(1);
    expect(installs[0].source).toBe("xbox");
  });
});

describe("unityHandler.launch", () => {
  it("direct-launches the executable registered by an Xbox install without opening Steam", async () => {
    const game = makeGame();
    const executable = join(gameDir, "Wheel World.exe");
    writeFileSync(
      join(gameDir, "MicrosoftGame.config"),
      '<Game><ExecutableList><Executable Name="Wheel World.exe" TargetDeviceFamily="PC" /></ExecutableList></Game>',
    );
    writeFileSync(executable, "exe");
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unityHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(execFile)).toHaveBeenCalledWith(executable, [], { cwd: gameDir });
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("fails closed when an Xbox install has no registered executable", async () => {
    const game = makeGame();
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unityHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "XBOX_LAUNCH_UNSUPPORTED" });
    expect(vi.mocked(execFile)).not.toHaveBeenCalled();
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("refuses an Xbox copy of an anti-cheat game instead of direct-starting its registered exe", async () => {
    const game = makeTfpNativeGame();
    // A registered executable exists — proving the refusal is the anti-cheat gate, not a resolve miss.
    const executable = join(gameDir, "7DaysToDie.exe");
    writeFileSync(
      join(gameDir, "MicrosoftGame.config"),
      '<Game><ExecutableList><Executable Name="7DaysToDie.exe" TargetDeviceFamily="PC" /></ExecutableList></Game>',
    );
    writeFileSync(executable, "exe");
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unityHandler.launch!(gameDir, game)).rejects.toMatchObject({ code: "XBOX_ANTICHEAT_UNSUPPORTED" });
    expect(vi.mocked(execFile)).not.toHaveBeenCalled();
    expect(vi.mocked(shell.openExternal)).not.toHaveBeenCalled();
  });

  it("launches a Steam install via the steam://run URI", async () => {
    const game = makeGame();

    await expect(unityHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(shell.openExternal)).toHaveBeenCalledWith(`steam://run/${game.steamAppId}`);
  });
});

describe("anti-cheat × Game Pass install gate", () => {
  it("installMod refuses an Xbox path for an anti-cheat game before touching disk", async () => {
    const game = makeTfpNativeGame();
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unityHandler.installMod!(gameDir, game)).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("does not gate a non-anti-cheat game's Xbox install (Wheel World keeps working)", async () => {
    const game = makeGame();
    const executable = join(gameDir, "Wheel World.exe");
    writeFileSync(
      join(gameDir, "MicrosoftGame.config"),
      '<Game><ExecutableList><Executable Name="Wheel World.exe" TargetDeviceFamily="PC" /></ExecutableList></Game>',
    );
    writeFileSync(executable, "exe");
    vi.mocked(isXboxInstallPath).mockResolvedValueOnce(true);

    await expect(unityHandler.launch!(gameDir, game)).resolves.toEqual({ success: true });
    expect(vi.mocked(execFile)).toHaveBeenCalledWith(executable, [], { cwd: gameDir });
  });
});

function versionBlob(key: string, value: string): Buffer {
  const needle = Buffer.from(`${key}\0`, "utf16le");
  const pad = Buffer.alloc((4 - (needle.length % 4)) % 4);
  const val = Buffer.from(`${value}\0`, "utf16le");
  return Buffer.concat([needle, pad, val]);
}

function makeStampedZip(unity: string, libs: string): Buffer {
  const zip = new AdmZip();
  zip.addFile(ES_PLUGIN, Buffer.from("plugin-dll"));
  zip.addFile(ES_MOD, Buffer.from("mod-dll"));
  zip.addFile("BepInEx/hms-il2cpp.stamp", Buffer.from(`unity=${unity}\nlibs=${libs}\n`));
  zip.addFile("BepInEx/config/BepInEx.cfg", Buffer.from(`UnityBaseLibrariesSource = ${libs}\n`));
  zip.addFile(`BepInEx/unity-libs/${libs}`, Buffer.from("zip-bytes"));
  return zip.toBuffer();
}

function placeGeneratedCaches() {
  mkdirSync(join(gameDir, "BepInEx", "interop"), { recursive: true });
  mkdirSync(join(gameDir, "BepInEx", "cache"), { recursive: true });
  mkdirSync(join(gameDir, "BepInEx", "unity-libs"), { recursive: true });
  mkdirSync(join(gameDir, "BepInEx", "plugins", "OtherMod"), { recursive: true });
  writeFileSync(join(gameDir, "BepInEx", "interop", "x.dll"), "interop");
  writeFileSync(join(gameDir, "BepInEx", "cache", "c"), "cache");
  writeFileSync(join(gameDir, "BepInEx", "unity-libs", "UnityEngine.dll"), "extracted");
  writeFileSync(join(gameDir, "BepInEx", "unity-libs", "6000.3.6.zip"), "keep");
  writeFileSync(join(gameDir, "BepInEx", "plugins", "OtherMod", "Other.dll"), "third-party");
}

describe("unityHandler IL2CPP interop heal", () => {
  it("inspect reports il2cppInteropStale when stamp is missing on an IL2CPP install", async () => {
    placeBepInEx();
    mkdirSync(join(gameDir, "BepInEx", "plugins", "EmbeddedServer"), { recursive: true });
    writeFileSync(join(gameDir, ...ES_PLUGIN.split("/")), "plugin");
    mkdirSync(join(gameDir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(gameDir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");

    const state = await unityHandler.inspect!(gameDir, makeGame());
    expect(state.installed).toBe(true);
    expect(state.il2cppInteropStale).toBe(true);
  });

  it("inspect is not stale when UnityPlayer matches the stamp", async () => {
    placeBepInEx();
    mkdirSync(join(gameDir, "BepInEx", "plugins", "EmbeddedServer"), { recursive: true });
    writeFileSync(join(gameDir, "BepInEx", "plugins", "EmbeddedServer", "EmbeddedServerPlugin.dll"), "plugin");
    mkdirSync(join(gameDir, "BepInEx", "unity-libs"), { recursive: true });
    writeFileSync(join(gameDir, "BepInEx", "unity-libs", "6000.3.6.zip"), "zip");
    writeFileSync(join(gameDir, "BepInEx", "hms-il2cpp.stamp"), "unity=6000.3.6f1\nlibs=6000.3.6.zip\n");
    writeFileSync(join(gameDir, "UnityPlayer.dll"), versionBlob("ProductVersion", "6000.3.6f1"));

    const state = await unityHandler.inspect!(gameDir, makeGame());
    expect(state.il2cppInteropStale).toBe(false);
  });

  it("TFP-native inspect does not set il2cppInteropStale", async () => {
    const state = await unityHandler.inspect!(gameDir, makeTfpNativeGame());
    expect(state.il2cppInteropStale).toBeUndefined();
  });

  it("installMod does not wipe when the stamp is unchanged", async () => {
    mockDownload(makeStampedZip("6000.3.6f1", "6000.3.6.zip"));
    await unityHandler.installMod!(gameDir, makeGame());
    placeGeneratedCaches();
    mockDownload(makeStampedZip("6000.3.6f1", "6000.3.6.zip"));
    await unityHandler.installMod!(gameDir, makeGame());

    expect(existsSync(join(gameDir, "BepInEx", "interop", "x.dll"))).toBe(true);
    expect(existsSync(join(gameDir, "BepInEx", "unity-libs", "UnityEngine.dll"))).toBe(true);
    expect(readFileSync(join(gameDir, "BepInEx", "plugins", "OtherMod", "Other.dll"), "utf8")).toBe("third-party");
  });

  it("installMod wipes generated caches when the stamp libs change, leaving third-party plugins", async () => {
    mockDownload(makeStampedZip("6000.3.6f1", "6000.3.6.zip"));
    await unityHandler.installMod!(gameDir, makeGame());
    placeGeneratedCaches();
    mockDownload(makeStampedZip("6000.3.6f1", "6000.3.18.zip"));
    await unityHandler.installMod!(gameDir, makeGame());

    expect(existsSync(join(gameDir, "BepInEx", "interop"))).toBe(false);
    expect(existsSync(join(gameDir, "BepInEx", "cache"))).toBe(false);
    expect(existsSync(join(gameDir, "BepInEx", "unity-libs", "UnityEngine.dll"))).toBe(false);
    expect(readFileSync(join(gameDir, "BepInEx", "plugins", "OtherMod", "Other.dll"), "utf8")).toBe("third-party");
  });

  it("installMod wipes when the previous stamp is missing and the new zip has one", async () => {
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, makeGame());
    placeGeneratedCaches();
    mockDownload(makeStampedZip("6000.3.6f1", "6000.3.6.zip"));
    await unityHandler.installMod!(gameDir, makeGame());

    expect(existsSync(join(gameDir, "BepInEx", "interop"))).toBe(false);
    expect(readFileSync(join(gameDir, "BepInEx", "plugins", "OtherMod", "Other.dll"), "utf8")).toBe("third-party");
  });

  it("installMod does not wipe an unstamped pack that cannot backfill", async () => {
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, makeGame());
    placeGeneratedCaches();
    mockDownload(makeModZip());
    await unityHandler.installMod!(gameDir, makeGame());

    expect(existsSync(join(gameDir, "BepInEx", "interop", "x.dll"))).toBe(true);
  });
});
