import { createHash, createHmac } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Store discovery must not touch the real machine (anti-cheat guard + detect consult these).
vi.mock("./epic/library", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./epic/library")>()),
  findEpicGameInstallPath: vi.fn(async () => null),
  findEpicAppByInstallPath: vi.fn(async () => null),
}));
vi.mock("./xbox/library", () => ({
  findXboxGameInstallPath: vi.fn(async () => null),
  isXboxInstallPath: vi.fn(async () => false),
  listXboxGameContentDirs: vi.fn(async () => []),
}));
vi.mock("./steam/library-folders", () => ({
  findSteamGameInstallPath: vi.fn(async () => null),
  listSteamCommonGameDirs: vi.fn(async () => []),
  findSteamInstallDir: vi.fn(async () => null),
}));

import { installModFromArtifact, materializeArtifact, resolveGameInstall, sendCommand, uninstallMod } from "./bench";
import { hashSourceUrl, readLedger } from "./engines/install-state-core";
import { createNodeHost } from "./node-host";
import type { Game } from "./shared/game-types";

const PLUGIN = "BepInEx/plugins/HypeMyStream/HypeMyStream.Test.Plugin.dll";
const CATALOG_URL = "https://x.supabase.co/storage/v1/object/public/mods/waterpark/abc.zip";

let root: string;
let gameDir: string;
let stagingDir: string;
let devDir: string;

function game(): Game {
  return {
    id: "waterpark-simulator",
    name: "Waterpark Simulator",
    iconUrl: null,
    bannerUrl: null,
    description: null,
    engine: "unity",
    gameLocation: null,
    modFileUrl: CATALOG_URL,
    modVersion: "1.0.0",
    releaseStatus: "live",
    hmacEnabled: true,
    steamAppId: "2420510",
    engineConfig: {},
    createdAt: "",
    updatedAt: "",
  } as Game;
}

function writeArtifact(): string {
  const zip = new AdmZip();
  zip.addFile("BepInEx/core/BepInEx.dll", Buffer.from("bepinex-core"));
  zip.addFile(PLUGIN, Buffer.from("plugin-dll"));
  const file = join(root, "artifact.zip");
  writeFileSync(file, zip.toBuffer());
  return file;
}

const quiet = () => {};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "bench-"));
  gameDir = join(root, "game");
  stagingDir = join(root, "hypemystream-staging");
  devDir = join(root, "hypemystream-dev");
  mkdirSync(gameDir, { recursive: true });
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("bench API", () => {
  it("installs a local artifact through the real handler as one channel, then uninstalls it", async () => {
    const staging = createNodeHost({ appDataDir: stagingDir, tempDir: root, log: quiet });
    const dev = createNodeHost({ appDataDir: devDir, tempDir: root, log: quiet });

    const result = await installModFromArtifact({
      host: staging,
      game: game(),
      installPath: gameDir,
      artifact: { path: writeArtifact() },
    });
    expect(result.install.filesWritten).toBeGreaterThan(0);
    expect(existsSync(join(gameDir, PLUGIN))).toBe(true);

    // Recorded in the STAGING ledger only, with the catalog identity as sourceHash.
    const ledger = readLedger(stagingDir, { fresh: true });
    expect(ledger.installs[game().id]).toEqual({ path: gameDir, sourceHash: hashSourceUrl(CATALOG_URL) });
    expect(ledger.footprints[`${gameDir}::${game().id}`]?.status).toBe("installed");
    expect(readLedger(devDir, { fresh: true }).installs).toEqual({});

    // The recorded path is what resolveGameInstall returns for that channel.
    await expect(resolveGameInstall(staging, game())).resolves.toMatchObject({ path: gameDir, recorded: true });
    await expect(resolveGameInstall(dev, game())).resolves.toBeNull();

    // Uninstalling as the dev channel owns nothing; as staging removes exactly our footprint.
    const devRemoval = await uninstallMod(dev, game(), gameDir);
    expect(devRemoval.removed).toEqual([]);
    expect(existsSync(join(gameDir, PLUGIN))).toBe(true);
    const removal = await uninstallMod(staging, game(), gameDir);
    expect(removal.removed).toContain(PLUGIN);
    expect(existsSync(join(gameDir, PLUGIN))).toBe(false);
    expect(readLedger(stagingDir, { fresh: true }).installs).toEqual({});
  });

  it("rejects a downloaded artifact whose sha256 does not match", async () => {
    const artifact = writeArtifact();
    const sha = createHash("sha256").update(readFileSync(artifact)).digest("hex");
    const host = createNodeHost({ appDataDir: stagingDir, tempDir: root, log: quiet, allowFileUrls: true });
    const url = pathToFileURL(artifact).toString();
    await expect(materializeArtifact(host, { url, sha256: "0".repeat(64) })).rejects.toThrow("sha256 mismatch");
    const ok = await materializeArtifact(host, { url, sha256: sha });
    expect(ok.sha256).toBe(sha);
    ok.cleanup();
    expect(existsSync(ok.path)).toBe(false);
  });

  it("signs localhost-http commands with the given token + action map", async () => {
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/command"))
        return new Response(JSON.stringify({ success: true, message: "ok", resultCode: 0 }));
      throw new Error(`unexpected ${url} ${init?.method}`);
    });
    const host = createNodeHost({ appDataDir: stagingDir, log: quiet, fetch });
    const res = await sendCommand(host, {
      engine: "unity",
      command: "spawn_duck",
      params: { count: "2" },
      modToken: "secret",
      actionMap: [{ commandCode: "spawn_duck", actionId: "a1" }],
      port: 6090,
      awaitDequeue: false,
    });
    expect(res.ok).toBe(true);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://127.0.0.1:6090/api/command");
    const body = JSON.parse(String(init.body)) as {
      actionId: string;
      ts: number;
      sig: string;
      params: Record<string, string>;
    };
    expect(body.actionId).toBe("a1");
    expect(body.sig).toBe(
      createHmac("sha256", "secret")
        .update(`a1.${body.ts}.${JSON.stringify(body.params)}`)
        .digest("hex"),
    );
  });
});
