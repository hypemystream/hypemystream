import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getLocalCatalogDirectory,
  handleLocalApiRequest,
  resetLocalUnlimitedState,
  setLocalObsOrigin,
} from "./local-dev-api";
import { startLocalObsServer, stopLocalObsServer } from "./local-obs-server";

const RELEASE_BASE = "https://github.com/hypemystream/hypemystream/releases/download/mods-v1";
const WEB_GAMES_BASE = "https://github.com/hypemystream/hypemystream/releases/download/web-games-v1";
const WEB_GAME_IDS = ["game-hms-dropper-remote", "game-hms-strimmer-remote", "game-hms-leaf-blower-remote"];
const CATALOG_DIR = join(__dirname, "../../resources/catalog");
const bundled = JSON.parse(readFileSync(join(CATALOG_DIR, "games.json"), "utf8")).games;
const bundledById = new Map(bundled.map((game) => [game.id, game]));
const commandsOf = (gameId) => JSON.parse(readFileSync(join(CATALOG_DIR, "commands", `${gameId}.json`), "utf8"));
const ORIGIN = "http://127.0.0.1:39999";

beforeEach(() => resetLocalUnlimitedState());

async function games() {
  const response = await handleLocalApiRequest("GET", "/api/games");
  expect(response.ok).toBe(true);
  return response.data.games;
}

describe("original game library (local catalog)", () => {
  it("bundles the 112 original games plus Leaf Blower and hides the 6 hosted web games without files", async () => {
    expect(getLocalCatalogDirectory()).toBe(CATALOG_DIR);
    expect(bundled).toHaveLength(113);
    const hosted = bundled.filter((game) => game.engine === "hms-remote");
    expect(hosted).toHaveLength(9);
    const hidden = hosted.filter((game) => !game.webGame);
    expect(hidden).toHaveLength(6);
    expect(hidden.every((game) => game.selfHosted?.available === false)).toBe(true);
    expect(hosted.filter((game) => game.webGame).map((game) => game.id)).toEqual(WEB_GAME_IDS);
    const served = await games();
    expect(served).toHaveLength(107);
    expect(served.filter((game) => game.engine === "hms-remote").map((game) => game.id)).toEqual(WEB_GAME_IDS);
    for (const game of hidden) expect(served.some((item) => item.id === game.id)).toBe(false);
    for (const game of served) {
      const original = bundledById.get(game.id);
      expect(original).toBeDefined();
      expect(game.name).toBe(original.name);
      expect(game.engine).toBe(original.engine);
      expect(game.description).toBe(original.description);
      expect(game.engineConfig).toEqual(original.engineConfig);
    }
  });

  it("only links to GitHub releases, Roblox pages and loopback game servers", () => {
    const files = [
      join(CATALOG_DIR, "games.json"),
      join(CATALOG_DIR, "gifts", "tiktok.json"),
      ...bundled.map((game) => join(CATALOG_DIR, "commands", `${game.id}.json`)),
    ];
    const hosts = new Set(
      files.flatMap((file) => [...readFileSync(file, "utf8").matchAll(/https?:\/\/([^/:"\\\s]+)/g)].map((m) => m[1])),
    );
    expect([...hosts].sort()).toEqual(["127.0.0.1", "github.com", "localhost", "www.roblox.com"]);
    // The project's own release files: mods on mods-v1, hosted web games on web-games-v1.
    const ownUrls = files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/https:\/\/github\.com\/hypemystream\/[^"\\\s]+/g)].map((m) => m[0]),
    );
    expect(ownUrls).toHaveLength(85 + WEB_GAME_IDS.length);
    for (const url of ownUrls) {
      expect(url).toMatch(/^https:\/\/github\.com\/hypemystream\/hypemystream\/releases\/download\/(mods-v1|web-games-v1)\/[^/]+\.zip$/);
    }
    expect(ownUrls.filter((url) => url.startsWith(`${WEB_GAMES_BASE}/`))).toHaveLength(WEB_GAME_IDS.length);
  });

  it("points the three hosted web games at the web-games-v1 release with sha256, size and version", async () => {
    for (const id of WEB_GAME_IDS) {
      const game = bundledById.get(id);
      expect(game.modFileUrl, id).toBeNull();
      expect(game.selfHosted, id).toBeUndefined();
      expect(Object.keys(game.webGame).sort()).toEqual(["sha256", "size", "url", "version"]);
      expect(game.webGame.url).toBe(`${WEB_GAMES_BASE}/${game.engineConfig.gameKey}-${game.webGame.version}.zip`);
      expect(game.webGame.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(game.webGame.size).toBeGreaterThan(100_000);
      expect(game.engineConfig).toMatchObject({ engine: "hms-remote", entry: "index.html" });
    }
    expect(bundledById.get("game-hms-strimmer-remote").engineConfig.gameKey).toBe("strimmer");
    expect(bundledById.get("game-hms-dropper-remote").engineConfig.gameKey).toBe("dropper");
    const leafBlower = bundledById.get("game-hms-leaf-blower-remote");
    expect(leafBlower).toMatchObject({
      name: "HMS - Leaf Blower",
      engine: "hms-remote",
      engineConfig: { gameKey: "leaf-blower", webhookPort: 7325, window: { width: 1280, height: 720 } },
      iconUrl: "/catalog/art/game-hms-leaf-blower-remote/icon.webp",
      bannerUrl: "/catalog/art/game-hms-leaf-blower-remote/banner.webp",
      posterUrl: "/catalog/art/game-hms-leaf-blower-remote/poster.webp",
    });
    const commands = commandsOf("game-hms-leaf-blower-remote");
    expect(commands).toHaveLength(43);
    expect(commands.every((command) => command.gameId === leafBlower.id)).toBe(true);
    expect(commands.every((command) => command.webhookUrl.startsWith("http://127.0.0.1:7325/"))).toBe(true);
    expect(new Set(commands.map((command) => command.code)).size).toBe(43);

    // Each hosted game listens on its own loopback webhook port.
    const ports = bundled.filter((game) => game.engine === "hms-remote").map((game) => game.engineConfig.webhookPort);
    expect(new Set(ports).size).toBe(ports.length);
  });

  it("resolves artwork to the local server and hides it until the server is up", async () => {
    const before = await games();
    expect(before.every((game) => game.iconUrl === null)).toBe(true);

    setLocalObsOrigin(ORIGIN);
    const after = await games();
    const quarantine = after.find((game) => game.id === "game-quarantine-zone");
    expect(quarantine.iconUrl).toBe(`${ORIGIN}/catalog/art/game-quarantine-zone/icon.webp`);
    expect(quarantine.bannerUrl).toBe(`${ORIGIN}/catalog/art/game-quarantine-zone/banner.webp`);
    expect(quarantine.posterUrl).toBe(`${ORIGIN}/catalog/art/game-quarantine-zone/poster.webp`);
    expect(after.filter((game) => game.iconUrl).length).toBeGreaterThan(100);
    expect(after.every((game) => !game.iconUrl || game.iconUrl.startsWith(`${ORIGIN}/catalog/art/`))).toBe(true);
  });

  it("points every original mod at the GitHub release with its sha256 and version", async () => {
    const withMods = bundled.filter((game) => game.modFileUrl);
    expect(withMods).toHaveLength(85);
    for (const game of withMods) {
      expect(game.modFileUrl).toBe(`${RELEASE_BASE}/${game.id}-${game.modVersion}.zip`);
      expect(game.modSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(game.modSize).toBeGreaterThan(0);
    }

    const response = await handleLocalApiRequest("GET", "/api/games/game-quarantine-zone/mod-download");
    expect(response).toEqual({
      ok: true,
      data: {
        url: `${RELEASE_BASE}/game-quarantine-zone-0.1.1.zip`,
        sha256: "9b14ff89d2d4c1165ac00f1c772b5f3ff732a1f5d53282072cf3ce636be513b5",
        version: "0.1.1",
        size: bundledById.get("game-quarantine-zone").modSize,
      },
    });
    expect((await handleLocalApiRequest("POST", "/api/games/game-quarantine-zone/mod-download", {})).ok).toBe(true);
  });

  it("refuses mod downloads for unknown, hosted and package-less games", async () => {
    const unknown = await handleLocalApiRequest("GET", "/api/games/no-such-game/mod-download");
    expect(unknown).toMatchObject({ ok: false, code: "NOT_FOUND" });
    const hosted = await handleLocalApiRequest("GET", "/api/games/game-hms-dropper-remote/mod-download");
    expect(hosted).toMatchObject({ ok: false, code: "NOT_FOUND" });
    const ravioli = await handleLocalApiRequest("GET", "/api/games/game-rollin-ravioli/mod-download");
    expect(ravioli).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(ravioli.message).toMatch(/not available/);
    expect((await games()).find((game) => game.id === "game-rollin-ravioli").state).toBe("locked:unavailable");
  });

  it("serves the original commands unchanged", async () => {
    let total = 0;
    for (const game of bundled) {
      const response = await handleLocalApiRequest("GET", `/api/games/${encodeURIComponent(game.id)}/commands`);
      expect(response.ok).toBe(true);
      expect(response.data.commands).toEqual(commandsOf(game.id));
      total += response.data.commands.length;
    }
    expect(total).toBeGreaterThan(5000);
  });

  it("mints a fresh mod token and an action map of the game's commands on mod-init", async () => {
    const first = await handleLocalApiRequest("POST", "/api/games/game-quarantine-zone/mod-init", {});
    const second = await handleLocalApiRequest("POST", "/api/games/game-quarantine-zone/mod-init", {});
    expect(first.ok).toBe(true);
    expect(first.data.modToken).toMatch(/^[0-9a-f]{64}$/);
    expect(second.data.modToken).not.toBe(first.data.modToken);
    const commands = commandsOf("game-quarantine-zone");
    expect(first.data.actionMap).toEqual(
      commands.map((command) => ({ commandCode: command.code, actionId: command.id })),
    );
    expect((await handleLocalApiRequest("POST", "/api/games/no-such-game/mod-init", {})).ok).toBe(false);
  });

  it("hands HMAC-enabled games a mod token when a live session starts or switches game", async () => {
    const start = await handleLocalApiRequest("POST", "/api/sessions/start", { gameId: "game-quarantine-zone" });
    expect(start.data.modToken).toMatch(/^[0-9a-f]{64}$/);
    expect(start.data.actionMap.length).toBe(commandsOf("game-quarantine-zone").length);

    const webhookGame = bundled.find((game) => game.engine === "http_webhook" && !game.hmacEnabled);
    const switched = await handleLocalApiRequest("POST", `/api/sessions/${start.data.session.id}/game`, {
      gameId: webhookGame.id,
    });
    expect(switched.ok).toBe(true);
    expect(switched.data.modToken).toBeUndefined();

    const none = await handleLocalApiRequest("POST", "/api/sessions/start", { gameId: null });
    expect(none.data.modToken).toBeUndefined();
  });

  it("serves the original TikTok gift catalog with local icons", async () => {
    setLocalObsOrigin(ORIGIN);
    const response = await handleLocalApiRequest("GET", "/api/gifts?platform=tiktok");
    expect(response.ok).toBe(true);
    expect(response.data.gifts).toHaveLength(1075);
    const rose = response.data.gifts.find((gift) => gift.id === "5655");
    expect(rose).toMatchObject({ name: "Rose", coinValue: 1, platform: "tiktok" });
    expect(rose.iconUrl).toMatch(new RegExp(`^${ORIGIN}/catalog/gifts/tiktok/5655\\.`));
    expect(response.data.gifts.every((gift) => gift.iconUrl?.startsWith(`${ORIGIN}/catalog/gifts/tiktok/`))).toBe(true);

    expect((await handleLocalApiRequest("GET", "/api/gifts?platform=twitch")).data.gifts).toEqual([]);
    expect((await handleLocalApiRequest("GET", "/api/gifts")).data.gifts).toHaveLength(1075);
  });
});

describe("local server catalog files", () => {
  const previousPort = process.env.HMS_LOCAL_OBS_PORT;
  afterEach(async () => {
    await stopLocalObsServer();
    if (previousPort === undefined) delete process.env.HMS_LOCAL_OBS_PORT;
    else process.env.HMS_LOCAL_OBS_PORT = previousPort;
  });

  it("serves artwork and gift icons on loopback and nothing outside the art folders", async () => {
    process.env.HMS_LOCAL_OBS_PORT = "0";
    const origin = await startLocalObsServer();
    const game = (await games()).find((item) => item.id === "game-quarantine-zone");

    const icon = await fetch(game.iconUrl);
    expect(icon.status).toBe(200);
    expect(icon.headers.get("content-type")).toBe("image/webp");
    expect((await icon.arrayBuffer()).byteLength).toBeGreaterThan(0);

    const gifts = await handleLocalApiRequest("GET", "/api/gifts?platform=tiktok");
    expect((await fetch(gifts.data.gifts[0].iconUrl)).status).toBe(200);

    for (const path of [
      "/catalog/games.json",
      "/catalog/gifts/tiktok.json",
      "/catalog/commands/game-quarantine-zone.json",
      "/catalog/art/..%2Fgames.json",
      "/catalog/art/game-quarantine-zone/missing.webp",
    ]) {
      expect((await fetch(`${origin}${path}`)).status).toBe(404);
    }
  });
});
