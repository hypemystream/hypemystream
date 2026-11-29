import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import AdmZip from "adm-zip";
import { downloadFile, withExpectedSha256 } from "@hms/mod-engines";
import { getLocalWebGame } from "../local-dev-api";

/**
 * Self-hosted hosted web games (engine "hms-remote"). The original game files were published as zips on the
 * GitHub release "web-games-v1" (tools/package-web-games.py); the catalog's `webGame` field carries each zip's
 * URL, sha256, size and version. The first play downloads the zip, checks it and extracts it into
 * <userData>/web-games/<gameKey>/<version>/; the local server (local-obs-server) then serves the folder at
 * http://127.0.0.1:<port>/play/<gameKey>/ and the game window loads it from there. A finished install is marked by
 * <gameKey>/<version>.installed.json next to the folder, so a half-extracted folder is never served.
 */

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9.-]*$/;
const SHA256 = /^[0-9a-f]{64}$/;
const DOWNLOADS = ".downloads";
const SKIPPED_ENTRIES = new Set([".DS_Store"]);
const SYMLINK_MODE = 0o120000;
const FILE_TYPE_MASK = 0o170000;

let webGamesRoot = null;

/** Set once at startup (desktop: <userData>/web-games). Null = no web game is installed or served. */
export function setWebGamesRoot(directory) {
  webGamesRoot = directory ? path.resolve(directory) : null;
}

export function getWebGamesRoot() {
  return webGamesRoot;
}

function safeSegment(value, label) {
  if (typeof value !== "string" || !SAFE_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Unsafe web game ${label}: ${String(value)}`);
  }
  return value;
}

export function webGameDir(root, gameKey, version) {
  return path.join(root, safeSegment(gameKey, "key"), safeSegment(version, "version"));
}

function markerFile(root, gameKey, version) {
  return path.join(root, safeSegment(gameKey, "key"), `${safeSegment(version, "version")}.installed.json`);
}

/** The installed folder of this exact version, or null when it is missing or was never finished. */
export function installedWebGameDir(root, gameKey, version) {
  if (!root) return null;
  let dir;
  try {
    dir = webGameDir(root, gameKey, version);
    if (!fs.statSync(markerFile(root, gameKey, version)).isFile()) return null;
    if (!fs.statSync(dir).isDirectory()) return null;
  } catch {
    return null;
  }
  return dir;
}

/** The catalog's webGame record of a hosted game, validated, or null when the game has none. */
export function webGamePackage(game) {
  const web = game?.webGame;
  const gameKey = game?.engineConfig?.gameKey;
  if (!web || typeof web !== "object" || typeof gameKey !== "string") return null;
  if (typeof web.url !== "string" || !web.url.startsWith("https://")) return null;
  if (typeof web.sha256 !== "string" || !SHA256.test(web.sha256)) return null;
  if (!SAFE_SEGMENT.test(gameKey) || typeof web.version !== "string" || !SAFE_SEGMENT.test(web.version)) return null;
  return {
    gameKey,
    version: web.version,
    url: web.url,
    sha256: web.sha256,
    size: Number.isFinite(web.size) ? web.size : null,
  };
}

/**
 * The folder the local server may serve for /play/<gameKey>/: only a hosted game the self-hosted catalog lists, and
 * only once its current version is fully installed.
 */
export function servedWebGameDir(gameKey) {
  const game = getLocalWebGame(gameKey);
  const pkg = game ? webGamePackage(game) : null;
  return pkg ? installedWebGameDir(webGamesRoot, pkg.gameKey, pkg.version) : null;
}

/** A zip entry name as path segments, or an error for anything that could land outside the target folder. */
function entrySegments(name) {
  if (typeof name !== "string" || name.length === 0 || name.includes("\0") || name.includes("\\")) {
    throw new Error(`Unsafe path in the game archive: ${JSON.stringify(name)}`);
  }
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) {
    throw new Error(`Absolute path in the game archive: ${JSON.stringify(name)}`);
  }
  const segments = name.split("/").filter((segment, index, all) => !(segment === "" && index === all.length - 1));
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new Error(`Unsafe path in the game archive: ${JSON.stringify(name)}`);
  }
  return segments;
}

/**
 * Extract a game zip into `destDir` (which must not exist yet). Every entry is checked before anything is written:
 * no absolute paths, no `..`, no backslashes, no symlinks, nothing that resolves outside `destDir`.
 * Returns the number of files written.
 */
export function extractWebGameArchive(zipFile, destDir) {
  const root = path.resolve(destDir);
  const zip = new AdmZip(zipFile);
  const planned = [];
  for (const entry of zip.getEntries()) {
    const segments = entrySegments(entry.entryName);
    if (segments[0] === "__MACOSX" || SKIPPED_ENTRIES.has(segments[segments.length - 1])) continue;
    if (((entry.attr >>> 16) & FILE_TYPE_MASK) === SYMLINK_MODE) {
      throw new Error(`Symbolic link in the game archive: ${JSON.stringify(entry.entryName)}`);
    }
    const target = path.resolve(root, ...segments);
    if (!target.startsWith(`${root}${path.sep}`)) {
      throw new Error(`Path outside the game folder in the archive: ${JSON.stringify(entry.entryName)}`);
    }
    if (!entry.isDirectory) planned.push({ entry, target });
  }
  fs.mkdirSync(root, { recursive: false });
  for (const { entry, target } of planned) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, entry.getData(), { flag: "wx" });
  }
  return planned.length;
}

async function sha256File(file) {
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

function removeQuietly(target) {
  try {
    fs.rmSync(target, { recursive: true, force: true });
  } catch {}
}

/** Report the partial download's size while `download` runs (the download helpers have no progress callback). */
function watchProgress(file, total, onProgress) {
  if (!onProgress) return () => {};
  let last = -1;
  const tick = () => {
    let received = 0;
    try {
      received = fs.statSync(file).size;
    } catch {}
    if (received !== last) {
      last = received;
      onProgress({ received, total });
    }
  };
  const timer = setInterval(tick, 500);
  return () => {
    clearInterval(timer);
    tick();
  };
}

const defaultDownload = (url, dest, sha256) => downloadFile(withExpectedSha256(url, sha256), dest);
const inFlight = new Map();

/**
 * Make sure `pkg` (from webGamePackage) is installed under `root` and return its folder. Downloads and checks the
 * zip (sha256, size), extracts it into a staging folder, then moves it into place and writes the marker. Any
 * failure deletes the download and the staging folder. Older versions of the same game are removed afterwards.
 * Concurrent calls for the same game share one install.
 */
export function installWebGame(root, pkg, { download = defaultDownload, onProgress = null } = {}) {
  if (!root) return Promise.reject(new Error("Web games have no install folder yet."));
  const key = `${path.resolve(root)}::${pkg.gameKey}::${pkg.version}`;
  const running = inFlight.get(key);
  if (running) return running;
  const job = runInstall(path.resolve(root), pkg, download, onProgress).finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

async function runInstall(root, pkg, download, onProgress) {
  const { gameKey, version, sha256 } = pkg;
  const dir = webGameDir(root, gameKey, version);
  const existing = installedWebGameDir(root, gameKey, version);
  if (existing) return existing;

  const downloads = path.join(root, DOWNLOADS);
  const zipFile = path.join(downloads, `${gameKey}-${version}.zip`);
  const staging = path.join(root, gameKey, `.${version}.staging-${process.pid}-${Date.now()}`);
  fs.mkdirSync(downloads, { recursive: true });
  fs.mkdirSync(path.join(root, gameKey), { recursive: true });
  removeQuietly(zipFile);
  try {
    const stopWatching = watchProgress(zipFile, pkg.size, onProgress);
    try {
      await download(pkg.url, zipFile, sha256);
    } finally {
      stopWatching();
    }
    const size = fs.statSync(zipFile).size;
    if (pkg.size !== null && pkg.size !== undefined && size !== pkg.size) {
      throw new Error(`The downloaded game is ${size} bytes, expected ${pkg.size}. Try again.`);
    }
    const actual = await sha256File(zipFile);
    if (actual !== sha256) {
      throw new Error(
        `The downloaded game does not match its published checksum (sha256 ${actual}, expected ${sha256}). Try again.`,
      );
    }
    const files = extractWebGameArchive(zipFile, staging);
    removeQuietly(dir);
    fs.renameSync(staging, dir);
    fs.writeFileSync(
      markerFile(root, gameKey, version),
      `${JSON.stringify({ gameKey, version, sha256, files, installedAt: new Date().toISOString() }, null, 2)}\n`,
    );
  } catch (error) {
    removeQuietly(staging);
    throw error;
  } finally {
    removeQuietly(zipFile);
  }
  for (const name of fs.readdirSync(path.join(root, gameKey))) {
    if (name !== version && name !== `${version}.installed.json`) removeQuietly(path.join(root, gameKey, name));
  }
  return dir;
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".ktx2": "image/ktx2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export function webGameMimeType(file) {
  return MIME_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

/**
 * The game window's content security policy: the game's own files only, nothing from the network. The local API
 * shares the origin, so the window's session also cancels every request outside /play/ (remote-game-window).
 */
export const WEB_GAME_CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

/** Local mode: the hosted game window may load only the local server's /play/ files (plus data: and blob:). */
export function isAllowedLocalWebGameRequest(url, origin) {
  if (!origin) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol === "data:" || parsed.protocol === "blob:" || parsed.protocol === "devtools:") return true;
  return parsed.origin === origin && parsed.pathname.startsWith("/play/");
}
