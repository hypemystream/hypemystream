import * as path from "node:path";
import * as fs from "node:fs";
import { protocol, session, BrowserWindow } from "electron";
import { IpcChannels } from "../../shared/ipc-channels";
import { get } from "../api-client";
import { log } from "../log-collector";
import { startInternalWebhookServer, stopInternalWebhookServer } from "./internal-webhook-server";
import { internalGameDir, INTERNAL_GAME_SCHEME } from "./paths";
import { parseHmsInternalEngineConfig } from "@hms/game-manifest";

const PARTITION = "persist:hms-internal";
const DEFAULT_WINDOW = { width: 1280, height: 720 };
const DEFAULT_ENTRY = "index.html";
const DEFAULT_WEBHOOK_PORT = 7311;
const HOSTED_CSP = [
  "default-src 'self' hms-game:",
  "script-src 'self' hms-game:",
  "style-src 'self' 'unsafe-inline' hms-game:",
  "img-src 'self' hms-game: data: blob:",
  "font-src 'self' hms-game: data:",
  "connect-src 'self' hms-game:",
  "media-src 'self' hms-game: data: blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");
const windows = new Map();
let getMainWindow = () => null;
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".txt": "text/plain",
};
function mimeFor(filePath2) {
  return MIME[path.extname(filePath2).toLowerCase()] ?? "application/octet-stream";
}
function pushState(gameId, open, ready) {
  const mw = getMainWindow();
  if (mw && !mw.isDestroyed()) {
    mw.webContents.send(IpcChannels.INTERNAL_GAME_STATE, { gameId, open, ready });
  }
}
const MAX_PENDING_EVENTS = 200;
function deliverEvent(gameId, event) {
  const hosted = windows.get(gameId);
  if (!hosted || hosted.win.isDestroyed()) return;
  if (!hosted.ready) {
    hosted.pending.push(event);
    if (hosted.pending.length > MAX_PENDING_EVENTS) hosted.pending.shift();
    return;
  }
  hosted.win.webContents.send("live-event", event);
}
async function startInboundBridge(game, webhookPort) {
  let commands = [];
  try {
    const res = await get(`/api/games/${encodeURIComponent(game.id)}/commands`);
    if (res.ok) commands = res.data.commands;
    else log("error", `internal-game commands fetch failed: ${res.code} ${res.message}`);
  } catch (err) {
    log("error", `internal-game commands fetch threw: ${String(err)}`);
  }
  if (!windows.has(game.id)) return;
  startInternalWebhookServer(webhookPort, commands, (event) => deliverEvent(game.id, event));
}
async function serveBundleFile(request) {
  try {
    const url = new URL(request.url);
    const root = path.resolve(internalGameDir(url.hostname));
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || DEFAULT_ENTRY;
    const abs = path.resolve(root, rel);
    if (abs !== root && !abs.startsWith(root + path.sep)) {
      return new Response("Forbidden", { status: 403 });
    }
    const data = await fs.promises.readFile(abs);
    return new Response(new Uint8Array(data), { headers: { "content-type": mimeFor(abs) } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export function registerInternalGameSchemes() {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: INTERNAL_GAME_SCHEME,
      // No corsEnabled: the bundle is fully offline + same-origin, so it never needs cross-origin reads,
      // and omitting it keeps another origin from fetching the hosted files.
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
    },
  ]);
}

export function initInternalGame(mainWindowGetter) {
  getMainWindow = mainWindowGetter;
  const ses = session.fromPartition(PARTITION);
  ses.protocol.handle(INTERNAL_GAME_SCHEME, serveBundleFile);
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  ses.webRequest.onHeadersReceived((details, cb) => {
    cb({ responseHeaders: { ...details.responseHeaders, "Content-Security-Policy": [HOSTED_CSP] } });
  });
}

export function openInternalGameWindow(game, _installPath) {
  const existing = windows.get(game.id);
  if (existing && !existing.win.isDestroyed()) {
    existing.win.focus();
    return;
  }
  const cfg = parseHmsInternalEngineConfig(game.engineConfig);
  const width = cfg?.window.width ?? DEFAULT_WINDOW.width;
  const height = cfg?.window.height ?? DEFAULT_WINDOW.height;
  const entry2 = cfg?.entry ?? DEFAULT_ENTRY;
  const webhookPort = cfg?.webhookPort ?? DEFAULT_WEBHOOK_PORT;
  const win = new BrowserWindow({
    width,
    height,
    title: game.name,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#000000",
    webPreferences: {
      preload: path.join(__dirname, "../preload/internal-game-preload.js"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: PARTITION,
    },
  });
  const hosted = { win, ready: false, pending: [], webhookPort };
  windows.set(game.id, hosted);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const ownOrigin = `${INTERNAL_GAME_SCHEME}://${game.id}/`;
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(ownOrigin)) e.preventDefault();
  });
  void startInboundBridge(game, webhookPort);
  win.webContents.on("did-finish-load", () => {
    const h = windows.get(game.id);
    if (!h || h.win.isDestroyed()) return;
    h.ready = true;
    for (const ev of h.pending) h.win.webContents.send("live-event", ev);
    h.pending = [];
    h.win.show();
    pushState(game.id, true, true);
  });
  win.webContents.on("did-fail-load", (_e, errorCode, errorDescription, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    log("error", `internal-game did-fail-load (${errorCode}): ${errorDescription}`);
    if (!win.isDestroyed()) win.destroy();
  });
  win.on("closed", () => {
    windows.delete(game.id);
    stopInternalWebhookServer(webhookPort);
    pushState(game.id, false, false);
  });
  win.loadURL(`${ownOrigin}${entry2}`).catch((err) => log("error", `internal-game load failed: ${String(err)}`));
  pushState(game.id, true, false);
}

export function closeInternalGameWindow(gameId) {
  const hosted = windows.get(gameId);
  if (hosted && !hosted.win.isDestroyed()) hosted.win.destroy();
}

export function closeAllInternalGameWindows() {
  for (const { win } of Array.from(windows.values())) {
    if (!win.isDestroyed()) win.destroy();
  }
}
