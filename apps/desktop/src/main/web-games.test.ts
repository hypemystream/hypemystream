import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import AdmZip from "adm-zip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  extractWebGameArchive,
  installedWebGameDir,
  installWebGame,
  isAllowedLocalWebGameRequest,
  servedWebGameDir,
  setWebGamesRoot,
  webGamePackage,
} from "./internal-game/web-games";
import { resetLocalUnlimitedState } from "./local-dev-api";
import { startLocalObsServer, stopLocalObsServer } from "./local-obs-server";

const FILES = {
  "index.html": '<!doctype html><script type="module" src="./assets/app.js"></script>',
  "assets/app.js": "export const ok = true;",
  "assets/worker.mjs": "self.onmessage = () => {};",
  "assets/model.glb": "glTF-binary",
  "assets/font.woff2": "wOF2",
  "assets/decoder.wasm": "\0asm",
  "assets/style.css": "body{}",
  "assets/tex.webp": "RIFF",
  "assets/data.json": "{}",
};

let work;
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function buildZip(name, files = FILES, mutate = null) {
  const zip = new AdmZip();
  for (const [file, content] of Object.entries(files)) zip.addFile(file, Buffer.from(content));
  if (mutate) mutate(zip);
  const buffer = zip.toBuffer();
  return { file: writeZip(name, buffer), buffer };
}

function writeZip(name, buffer) {
  const file = join(work, "fixtures", name);
  mkdirSync(join(work, "fixtures"), { recursive: true });
  writeFileSync(file, buffer);
  return file;
}

/** A zip whose entry name is rewritten byte for byte (adm-zip would not write a hostile name itself). */
function zipWithEntryName(name, placeholder, hostile) {
  expect(placeholder.length).toBe(hostile.length);
  const zip = new AdmZip();
  zip.addFile("index.html", Buffer.from("<!doctype html>"));
  zip.addFile(placeholder, Buffer.from("escaped"));
  const buffer = zip.toBuffer();
  const from = Buffer.from(placeholder);
  const to = Buffer.from(hostile);
  let index = buffer.indexOf(from);
  expect(index).toBeGreaterThan(-1);
  while (index !== -1) {
    to.copy(buffer, index);
    index = buffer.indexOf(from, index + 1);
  }
  return { file: writeZip(name, buffer), buffer };
}

function pkgFor(fixture, overrides = {}) {
  return {
    gameKey: "dropper",
    version: "1.0",
    url: "https://github.com/hypemystream/hypemystream/releases/download/web-games-v1/dropper-1.0.zip",
    sha256: sha256(fixture.buffer),
    size: fixture.buffer.length,
    ...overrides,
  };
}

/** A download that never touches the network: it copies the fixture (and counts its calls). */
function copyDownload(source) {
  const download = async (_url, dest) => {
    download.calls += 1;
    writeFileSync(dest, readFileSync(source));
  };
  download.calls = 0;
  return download;
}

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "hms-web-games-"));
  resetLocalUnlimitedState();
});

afterEach(() => {
  setWebGamesRoot(null);
  rmSync(work, { recursive: true, force: true });
});

describe("web game install (download, verify, extract)", () => {
  it("installs a verified zip into <root>/<gameKey>/<version>/ and reuses it afterwards", async () => {
    const root = join(work, "web-games");
    const fixture = buildZip("game.zip");
    const download = copyDownload(fixture.file);
    const progress = [];

    const dir = await installWebGame(root, pkgFor(fixture), { download, onProgress: (p) => progress.push(p) });

    expect(dir).toBe(join(root, "dropper", "1.0"));
    for (const [file, content] of Object.entries(FILES)) expect(readFileSync(join(dir, file), "utf8")).toBe(content);
    expect(installedWebGameDir(root, "dropper", "1.0")).toBe(dir);
    const marker = JSON.parse(readFileSync(join(root, "dropper", "1.0.installed.json"), "utf8"));
    expect(marker).toMatchObject({ gameKey: "dropper", version: "1.0", sha256: sha256(fixture.buffer), files: 9 });
    expect(readdirSync(join(root, ".downloads"))).toEqual([]);
    expect(readdirSync(join(root, "dropper")).sort()).toEqual(["1.0", "1.0.installed.json"]);
    expect(progress.at(-1)).toEqual({ received: fixture.buffer.length, total: fixture.buffer.length });

    expect(await installWebGame(root, pkgFor(fixture), { download })).toBe(dir);
    expect(download.calls).toBe(1);
  });

  it("shares one download between concurrent launches", async () => {
    const root = join(work, "web-games");
    const fixture = buildZip("game.zip");
    const download = copyDownload(fixture.file);
    const [a, b] = await Promise.all([
      installWebGame(root, pkgFor(fixture), { download }),
      installWebGame(root, pkgFor(fixture), { download }),
    ]);
    expect(a).toBe(b);
    expect(download.calls).toBe(1);
  });

  it("rejects a download whose sha256 does not match and deletes it", async () => {
    const root = join(work, "web-games");
    const fixture = buildZip("game.zip");
    const pkg = pkgFor(fixture, { sha256: "0".repeat(64) });
    await expect(installWebGame(root, pkg, { download: copyDownload(fixture.file) })).rejects.toThrow(
      /does not match its published checksum/,
    );
    expect(readdirSync(join(root, ".downloads"))).toEqual([]);
    expect(readdirSync(join(root, "dropper"))).toEqual([]);
    expect(installedWebGameDir(root, "dropper", "1.0")).toBeNull();
  });

  it("rejects a download of the wrong size", async () => {
    const root = join(work, "web-games");
    const fixture = buildZip("game.zip");
    const pkg = pkgFor(fixture, { size: fixture.buffer.length + 1 });
    await expect(installWebGame(root, pkg, { download: copyDownload(fixture.file) })).rejects.toThrow(/bytes, expected/);
    expect(readdirSync(join(root, ".downloads"))).toEqual([]);
  });

  it("deletes the partial file when the download fails", async () => {
    const root = join(work, "web-games");
    const fixture = buildZip("game.zip");
    const download = async (_url, dest) => {
      writeFileSync(dest, fixture.buffer.subarray(0, 100));
      throw new Error("The mod download was interrupted.");
    };
    await expect(installWebGame(root, pkgFor(fixture), { download })).rejects.toThrow(/interrupted/);
    expect(readdirSync(join(root, ".downloads"))).toEqual([]);
    expect(existsSync(join(root, "dropper", "1.0"))).toBe(false);
  });

  it("passes the catalog sha256 to the download helper", async () => {
    const root = join(work, "web-games");
    const fixture = buildZip("game.zip");
    const seen = [];
    const download = async (url, dest, expected) => {
      seen.push({ url, expected });
      writeFileSync(dest, fixture.buffer);
    };
    const pkg = pkgFor(fixture);
    await installWebGame(root, pkg, { download });
    expect(seen).toEqual([{ url: pkg.url, expected: pkg.sha256 }]);
  });

  it.each([
    ["a parent-directory entry", "xx/evil.txt", "../evil.txt"],
    ["a nested parent-directory entry", "assets/xx/xx/evil.txt", "assets/../../evil.txt"],
    ["an absolute entry", "xevil.txt", "/evil.txt"],
    ["a backslash entry", "xx/evil.txt", "..\\evil.txt"],
    ["a drive-letter entry", "xxevil.txt", "C:evil.txt"],
  ])("refuses %s and writes nothing outside the game folder", async (_label, placeholder, hostile) => {
    const root = join(work, "web-games");
    const fixture = zipWithEntryName("evil.zip", placeholder, hostile);
    await expect(installWebGame(root, pkgFor(fixture), { download: copyDownload(fixture.file) })).rejects.toThrow(
      /game archive/,
    );
    expect(existsSync(join(root, "evil.txt"))).toBe(false);
    expect(existsSync(join(root, "dropper", "evil.txt"))).toBe(false);
    expect(existsSync(join(work, "evil.txt"))).toBe(false);
    expect(readdirSync(join(root, "dropper"))).toEqual([]);
    expect(readdirSync(join(root, ".downloads"))).toEqual([]);
  });

  it("refuses symbolic links in the archive", () => {
    const fixture = buildZip("link.zip", { "index.html": "x", "link": "/etc/passwd" }, (zip) => {
      zip.getEntry("link").attr = (0o120777 << 16) >>> 0;
    });
    expect(() => extractWebGameArchive(fixture.file, join(work, "out"))).toThrow(/Symbolic link/);
    expect(existsSync(join(work, "out"))).toBe(false);
  });

  it("replaces an older version once the new one is installed", async () => {
    const root = join(work, "web-games");
    const first = buildZip("v1.zip");
    await installWebGame(root, pkgFor(first, { version: "1.0" }), { download: copyDownload(first.file) });
    const second = buildZip("v2.zip", { ...FILES, "index.html": "<!doctype html><p>v2</p>" });
    const dir = await installWebGame(root, pkgFor(second, { version: "1.1" }), { download: copyDownload(second.file) });
    expect(readFileSync(join(dir, "index.html"), "utf8")).toContain("v2");
    expect(readdirSync(join(root, "dropper")).sort()).toEqual(["1.1", "1.1.installed.json"]);
    expect(installedWebGameDir(root, "dropper", "1.0")).toBeNull();
  });

  it("treats a folder without its install marker as not installed", () => {
    const root = join(work, "web-games");
    mkdirSync(join(root, "dropper", "1.0"), { recursive: true });
    writeFileSync(join(root, "dropper", "1.0", "index.html"), "half");
    expect(installedWebGameDir(root, "dropper", "1.0")).toBeNull();
    expect(installedWebGameDir(null, "dropper", "1.0")).toBeNull();
    expect(installedWebGameDir(root, "../dropper", "1.0")).toBeNull();
  });

  it("reads only well-formed webGame records from the catalog", () => {
    const good = {
      engineConfig: { gameKey: "strimmer" },
      webGame: { url: "https://github.com/x/y.zip", sha256: "a".repeat(64), size: 10, version: "1.0" },
    };
    expect(webGamePackage(good)).toEqual({
      gameKey: "strimmer",
      version: "1.0",
      url: "https://github.com/x/y.zip",
      sha256: "a".repeat(64),
      size: 10,
    });
    expect(webGamePackage({ ...good, webGame: undefined })).toBeNull();
    expect(webGamePackage({ ...good, webGame: { ...good.webGame, url: "http://example.test/y.zip" } })).toBeNull();
    expect(webGamePackage({ ...good, webGame: { ...good.webGame, sha256: "nope" } })).toBeNull();
    expect(webGamePackage({ ...good, webGame: { ...good.webGame, version: "../1" } })).toBeNull();
    expect(webGamePackage({ ...good, engineConfig: { gameKey: "../strimmer" } })).toBeNull();
  });

  it("limits the game window to the local server's /play/ files", () => {
    const origin = "http://127.0.0.1:39217";
    expect(isAllowedLocalWebGameRequest(`${origin}/play/strimmer/index.html?v=1`, origin)).toBe(true);
    expect(isAllowedLocalWebGameRequest(`${origin}/play/strimmer/assets/a.glb`, origin)).toBe(true);
    expect(isAllowedLocalWebGameRequest("data:image/png;base64,AAAA", origin)).toBe(true);
    expect(isAllowedLocalWebGameRequest(`blob:${origin}/5d3c`, origin)).toBe(true);
    expect(isAllowedLocalWebGameRequest(`${origin}/api/games`, origin)).toBe(false);
    expect(isAllowedLocalWebGameRequest(`${origin}/obs/lucky/wheel/x`, origin)).toBe(false);
    expect(isAllowedLocalWebGameRequest("http://127.0.0.1:7324/sm3b7d9l1t", origin)).toBe(false);
    expect(isAllowedLocalWebGameRequest("https://example.com/play/strimmer/index.html", origin)).toBe(false);
    expect(isAllowedLocalWebGameRequest(`${origin}/play/strimmer/index.html`, null)).toBe(false);
  });
});

describe("local server /play/<gameKey>/", () => {
  const previousPort = process.env.HMS_LOCAL_OBS_PORT;
  let origin;
  let root;

  beforeEach(async () => {
    root = join(work, "web-games");
    setWebGamesRoot(root);
    process.env.HMS_LOCAL_OBS_PORT = "0";
    origin = await startLocalObsServer();
    // The bundled catalog lists dropper with webGame version 1.0; install a local fixture as that version.
    const fixture = buildZip("dropper.zip");
    await installWebGame(root, pkgFor(fixture), { download: copyDownload(fixture.file) });
  });

  afterEach(async () => {
    await stopLocalObsServer();
    if (previousPort === undefined) delete process.env.HMS_LOCAL_OBS_PORT;
    else process.env.HMS_LOCAL_OBS_PORT = previousPort;
  });

  it("serves an installed game's files with their content types", async () => {
    expect(servedWebGameDir("dropper")).toBe(join(root, "dropper", "1.0"));
    const expected = {
      "index.html": "text/html; charset=utf-8",
      "assets/app.js": "text/javascript; charset=utf-8",
      "assets/worker.mjs": "text/javascript; charset=utf-8",
      "assets/model.glb": "model/gltf-binary",
      "assets/font.woff2": "font/woff2",
      "assets/decoder.wasm": "application/wasm",
      "assets/style.css": "text/css; charset=utf-8",
      "assets/tex.webp": "image/webp",
      "assets/data.json": "application/json; charset=utf-8",
    };
    for (const [file, type] of Object.entries(expected)) {
      const response = await fetch(`${origin}/play/dropper/${file}?v=123`);
      expect(response.status, file).toBe(200);
      expect(response.headers.get("content-type"), file).toBe(type);
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(await response.text(), file).toBe(FILES[file]);
    }
    const page = await fetch(`${origin}/play/dropper/index.html`);
    expect(page.headers.get("content-security-policy")).toMatch(/default-src 'self'/);
    const head = await fetch(`${origin}/play/dropper/assets/model.glb`, { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe(String(FILES["assets/model.glb"].length));
  });

  it("refuses traversal, directories and files outside the game folder", async () => {
    writeFileSync(join(work, "secret.txt"), "secret");
    for (const path of [
      "/play/dropper/..%2F1.0.installed.json",
      "/play/dropper/..%2F..%2F..%2Fsecret.txt",
      "/play/dropper/%2E%2E/%2E%2E/secret.txt",
      "/play/dropper/assets%2F..%2F..%2F1.0.installed.json",
      "/play/dropper/assets",
      "/play/dropper/",
      "/play/dropper",
      "/play/dropper/missing.js",
      "/play/..%2Fweb-games/dropper/1.0/index.html",
    ]) {
      const response = await fetch(`${origin}${path}`);
      expect(response.status, path).toBe(404);
      expect(await response.text()).not.toContain("secret");
    }
    expect((await fetch(`${origin}/play/dropper/index.html`, { method: "POST" })).status).toBe(404);
  });

  it("answers 404 for games that are not installed, hidden or unknown", async () => {
    // Strimmer is in the catalog but not installed.
    expect((await fetch(`${origin}/play/strimmer/index.html`)).status).toBe(404);
    // Let's Build Up stays hidden: even a folder with a marker is not served.
    mkdirSync(join(root, "lets-build-up", "1.0"), { recursive: true });
    writeFileSync(join(root, "lets-build-up", "1.0", "index.html"), "x");
    writeFileSync(join(root, "lets-build-up", "1.0.installed.json"), "{}");
    expect((await fetch(`${origin}/play/lets-build-up/index.html`)).status).toBe(404);
    expect((await fetch(`${origin}/play/no-such-game/index.html`)).status).toBe(404);
    // A different version on disk than the catalog's is not served either.
    mkdirSync(join(root, "strimmer", "0.9"), { recursive: true });
    writeFileSync(join(root, "strimmer", "0.9", "index.html"), "old");
    writeFileSync(join(root, "strimmer", "0.9.installed.json"), "{}");
    expect((await fetch(`${origin}/play/strimmer/index.html`)).status).toBe(404);

    setWebGamesRoot(null);
    expect((await fetch(`${origin}/play/dropper/index.html`)).status).toBe(404);
  });
});
