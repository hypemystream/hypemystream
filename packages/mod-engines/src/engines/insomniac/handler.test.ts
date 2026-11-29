import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let userDataDir: string;
let gameDir: string;

vi.mock("../../steam/library-folders", () => ({ findSteamGameInstallPath: vi.fn(async () => null) }));

import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { installTestHost } from "../../test-support/test-host";
import { getFootprint, getInstall } from "../install-state";
import { runtimeGateApplies } from "../types";
import { insomniacHandler } from "./handler";

const net = { fetch: vi.fn() };
const shell = { openPath: vi.fn(), openExternal: vi.fn() };
installTestHost({ appDataDir: () => userDataDir, net, shell });

const PROXY = "winmm.dll";
const PLUGIN = "HypeMyStreamSpiderMan.dll";
const MOD_FILES = [PROXY, PLUGIN] as const;

function makeGame(): Game {
  return {
    id: "game-spider-man-remastered",
    name: "Marvel's Spider-Man Remastered",
    iconUrl: null,
    bannerUrl: null,
    description: null,
    engine: "insomniac",
    gameLocation: null,
    modFileUrl: "https://example.com/mods/spider-man-remastered/mod.zip",
    modVersion: "0.1.0",
    releaseStatus: "live",
    hmacEnabled: true,
    steamAppId: "1817070",
    engineConfig: {
      engine: "insomniac",
      steamAppId: "1817070",
      port: 9890,
      exeName: "Spider-Man.exe",
      modFiles: [...MOD_FILES],
    },
    createdAt: "",
    updatedAt: "",
  } as Game;
}

function modZip(files: readonly string[] = MOD_FILES, extra?: string, tag = "v1"): Buffer {
  const zip = new AdmZip();
  for (const rel of files) zip.addFile(rel, Buffer.from(`${rel}-${tag}`));
  if (extra) zip.addFile(extra, Buffer.from("unexpected"));
  return zip.toBuffer();
}

function mockModDownload(buf: Buffer): void {
  vi.mocked(net.fetch).mockResolvedValueOnce({
    ok: true,
    arrayBuffer: async () => buf,
    // biome-ignore lint/suspicious/noExplicitAny: minimal Response stand-in for the test
  } as any);
}

const exists = (rel: string) => existsSync(join(gameDir, rel));
const read = (rel: string) => readFileSync(join(gameDir, rel), "utf8");

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), "insomniac-userdata-"));
  gameDir = mkdtempSync(join(tmpdir(), "insomniac-gamedir-"));
  writeFileSync(join(gameDir, "Spider-Man.exe"), "");
});
afterEach(() => {
  rmSync(userDataDir, { recursive: true, force: true });
  rmSync(gameDir, { recursive: true, force: true });
  vi.clearAllMocks();
});

describe("insomniacHandler", () => {
  it("has no shared runtime, so no runtime gate", () => {
    const game = makeGame();
    expect(insomniacHandler.sharedRuntimeFor?.(game)).toBeNull();
    expect(runtimeGateApplies(insomniacHandler, game)).toBe(false);
  });

  it("requires the game exe in the chosen folder", () => {
    expect(insomniacHandler.validateInstallPath?.(gameDir, makeGame())).toBeNull();
    rmSync(join(gameDir, "Spider-Man.exe"));
    expect(insomniacHandler.validateInstallPath?.(gameDir, makeGame())).toContain("Spider-Man.exe");
  });

  it("detects the Steam install and whether the mod is present", async () => {
    vi.mocked(findSteamGameInstallPath).mockResolvedValueOnce(gameDir);
    await expect(insomniacHandler.detect!(makeGame())).resolves.toEqual([
      expect.objectContaining({ path: gameDir, source: "steam", details: ["no mod"] }),
    ]);
  });

  it("installs exactly the two-file footprint and reports installed with no conflicts", async () => {
    const game = makeGame();
    mockModDownload(modZip());

    const result = await insomniacHandler.installMod!(gameDir, game);

    expect(result.filesWritten).toBe(2);
    const footprint = getFootprint(gameDir, game.id);
    expect(footprint?.runtime).toBeUndefined();
    expect(footprint?.files.map((file) => [file.rel, file.preexisted]).sort()).toEqual([
      [PLUGIN, false],
      [PROXY, false],
    ]);
    expect(getInstall(game.id)?.path).toBe(gameDir);
    await expect(insomniacHandler.inspect!(gameDir, game)).resolves.toMatchObject({
      installed: true,
      runtimePresent: true,
      conflicts: [],
    });
  });

  it("rejects an archive carrying anything beyond the configured files, writing nothing", async () => {
    const game = makeGame();
    mockModDownload(modZip(MOD_FILES, "dinput8.dll"));

    await expect(insomniacHandler.installMod!(gameDir, game)).rejects.toThrow("unexpected file");
    for (const rel of MOD_FILES) expect(exists(rel)).toBe(false);
    expect(exists("dinput8.dll")).toBe(false);
    expect(getFootprint(gameDir, game.id)).toBeNull();
  });

  it("rejects an archive missing the proxy", async () => {
    mockModDownload(modZip([PLUGIN]));
    await expect(insomniacHandler.installMod!(gameDir, makeGame())).rejects.toThrow("missing: winmm.dll");
    expect(exists(PLUGIN)).toBe(false);
  });

  it("never overwrites a winmm.dll it does not own, and reports a recoverable conflict", async () => {
    const game = makeGame();
    writeFileSync(join(gameDir, PROXY), "someone-elses-loader");

    const state = await insomniacHandler.inspect!(gameDir, game);
    expect(state.conflicts).toEqual([
      expect.objectContaining({
        code: "insomniac-foreign-proxy-dll",
        severity: "blocking",
        paths: [PROXY],
        detailParams: { file: PROXY },
        recoverable: true,
      }),
    ]);

    await expect(insomniacHandler.installMod!(gameDir, game)).rejects.toThrow("was not installed by HypeMyStream");
    expect(net.fetch).not.toHaveBeenCalled();
    expect(read(PROXY)).toBe("someone-elses-loader");
    expect(exists(PLUGIN)).toBe(false);
  });

  it("quarantines the foreign winmm.dll, then installs and later removes only its own files", async () => {
    const game = makeGame();
    writeFileSync(join(gameDir, PROXY), "someone-elses-loader");

    const recovery = await insomniacHandler.recoverConflicts!(gameDir, game);
    expect(recovery).toMatchObject({ status: "complete", quarantined: [PROXY], failed: [] });
    const backup = join(gameDir, recovery.backupPath!, PROXY);
    expect(readFileSync(backup, "utf8")).toBe("someone-elses-loader");
    expect(exists(PROXY)).toBe(false);

    mockModDownload(modZip());
    await insomniacHandler.installMod!(gameDir, game);
    await expect(insomniacHandler.inspect!(gameDir, game)).resolves.toMatchObject({ installed: true, conflicts: [] });

    const removed = await insomniacHandler.uninstall!(gameDir, game);
    expect([...removed.removed].sort()).toEqual([PLUGIN, PROXY].sort());
    for (const rel of MOD_FILES) expect(exists(rel)).toBe(false);
    expect(readFileSync(backup, "utf8")).toBe("someone-elses-loader");
    expect(getFootprint(gameDir, game.id)).toBeNull();
    expect(getInstall(game.id)).toBeNull();
  });

  it("updates over its own files without demoting them", async () => {
    const game = makeGame();
    mockModDownload(modZip());
    await insomniacHandler.installMod!(gameDir, game);

    mockModDownload(modZip(MOD_FILES, undefined, "v2"));
    await insomniacHandler.installMod!(gameDir, game);

    expect(read(PLUGIN)).toBe(`${PLUGIN}-v2`);
    expect(getFootprint(gameDir, game.id)?.files.every((file) => !file.preexisted)).toBe(true);
  });

  it("treats an owned winmm.dll changed on disk as foreign: never overwritten, never removed", async () => {
    const game = makeGame();
    mockModDownload(modZip());
    await insomniacHandler.installMod!(gameDir, game);
    writeFileSync(join(gameDir, PROXY), "replaced-by-another-mod");

    await expect(insomniacHandler.installMod!(gameDir, game)).rejects.toThrow("was not installed by HypeMyStream");
    const result = await insomniacHandler.uninstall!(gameDir, game);
    expect(result.removed).toEqual([PLUGIN]);
    expect(read(PROXY)).toBe("replaced-by-another-mod");
  });

  it("leaves files the mod writes at runtime alone on uninstall", async () => {
    const game = makeGame();
    mockModDownload(modZip());
    await insomniacHandler.installMod!(gameDir, game);
    writeFileSync(join(gameDir, "HypeMyStreamSpiderMan.log"), "log");

    const result = await insomniacHandler.uninstall!(gameDir, game);
    expect(result.failed).toEqual([]);
    expect(exists("HypeMyStreamSpiderMan.log")).toBe(true);
  });

  it("uninstall with nothing installed is a clean no-op", async () => {
    await expect(insomniacHandler.uninstall!(gameDir, makeGame())).resolves.toEqual({ removed: [], failed: [] });
  });

  it("launches through Steam", async () => {
    await insomniacHandler.launch!(gameDir, makeGame());
    expect(shell.openExternal).toHaveBeenCalledWith("steam://run/1817070");
  });
});
