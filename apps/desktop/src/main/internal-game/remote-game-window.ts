import { session, BrowserWindow } from "electron";
import * as path from "node:path";
import { IpcChannels } from "../../shared/ipc-channels";
import { get } from "../api-client";
import { getLocalObsOrigin, isLocalUnlimitedEnabled } from "../local-dev-api";
import { log } from "../log-collector";
import { startInternalWebhookServer, stopInternalWebhookServer } from "./internal-webhook-server";
import { parseHmsRemoteEngineConfig } from "@hms/game-manifest";
import { isAllowedLocalWebGameRequest } from "./web-games";

export const REMOTE_GAME_PARTITION = "persist:hms-remote";
const PARTITION = REMOTE_GAME_PARTITION;
const DEFAULT_WINDOW = { width: 1280, height: 720 };
const DEFAULT_ENTRY = "index.html";
const DEFAULT_WEBHOOK_PORT = 7312;
const MAX_PENDING_EVENTS = 200;
const windows = new Map();
let getMainWindow = () => null;
function getRemoteWindowPresentation(engineConfig) {
  const cfg = parseHmsRemoteEngineConfig(engineConfig);
  return {
    width: cfg?.window.width ?? DEFAULT_WINDOW.width,
    height: cfg?.window.height ?? DEFAULT_WINDOW.height,
    fullscreen: cfg?.window.fullscreen ?? false,
  };
}
function composeRemoteGameUrl(baseUrl, gameKey, entry) {
  const segments = [gameKey, entry].filter((s) => s.length > 0).map((s) => s.replace(/^\/+|\/+$/g, ""));
  const base = baseUrl.replace(/\/+$/g, "");
  return [base, ...segments.filter((s) => s.length > 0)].join("/");
}
function withEntryCacheBust(url, token) {
  const u = new URL(url);
  u.searchParams.set("v", token);
  return u.toString();
}
function pushState(gameId, open, ready) {
  const mw = getMainWindow();
  if (mw && !mw.isDestroyed()) {
    mw.webContents.send(IpcChannels.INTERNAL_GAME_STATE, { gameId, open, ready });
  }
}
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
  if (commands.length === 0) {
    try {
      const res = await get(`/api/games/${encodeURIComponent(game.id)}/commands`);
      if (res.ok) commands = res.data.commands;
      else log("error", `remote-game commands fetch failed: ${res.code} ${res.message}`);
    } catch (err) {
      log("error", `remote-game commands fetch threw: ${String(err)}`);
    }
  }
  if (!windows.has(game.id)) return;
  startInternalWebhookServer(webhookPort, commands, (event) => deliverEvent(game.id, event));
}
const ALLOWED_REMOTE_PERMISSIONS = new Set(["pointerLock"]);
function isRemotePermissionAllowed(permission) {
  return ALLOWED_REMOTE_PERMISSIONS.has(permission);
}

export function initRemoteGame(mainWindowGetter) {
  getMainWindow = mainWindowGetter;
  const ses = session.fromPartition(PARTITION);
  ses.setPermissionRequestHandler((_wc, perm, cb) => cb(isRemotePermissionAllowed(perm)));
  ses.setPermissionCheckHandler((_wc, perm) => isRemotePermissionAllowed(perm));
  // Self-hosted: the games are served by the local server, which also answers the local API on the same origin.
  // The game window may load its /play/ files and nothing else (no local API, no network).
  if (isLocalUnlimitedEnabled()) {
    ses.webRequest.onBeforeRequest((details, callback) => {
      const allowed = isAllowedLocalWebGameRequest(details.url, getLocalObsOrigin());
      if (!allowed) log("warn", `remote-game request blocked: ${details.url.slice(0, 200)}`);
      callback({ cancel: !allowed });
    });
  }
}

export function openRemoteGameWindow(game, baseUrl) {
  const existing = windows.get(game.id);
  if (existing && !existing.win.isDestroyed()) {
    existing.win.focus();
    return;
  }
  const cfg = parseHmsRemoteEngineConfig(game.engineConfig);
  const presentation = getRemoteWindowPresentation(game.engineConfig);
  const entry2 = cfg?.entry ?? DEFAULT_ENTRY;
  const gameKey = cfg?.gameKey ?? "";
  const webhookPort = cfg?.webhookPort ?? DEFAULT_WEBHOOK_PORT;
  const loadUrl = composeRemoteGameUrl(baseUrl, gameKey, entry2);
  const navOrigin = new URL(loadUrl).origin;
  const win = new BrowserWindow({
    ...presentation,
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
  const sendFullscreenState = () => {
    if (!win.isDestroyed()) win.webContents.send("host-fullscreen", win.isFullScreen());
  };
  win.on("enter-full-screen", sendFullscreenState);
  win.on("leave-full-screen", sendFullscreenState);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e, url) => {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(url).origin === navOrigin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) e.preventDefault();
  });
  void startInboundBridge(game, webhookPort);
  win.webContents.on("did-finish-load", () => {
    const h = windows.get(game.id);
    if (!h || h.win.isDestroyed()) return;
    h.ready = true;
    for (const ev of h.pending) h.win.webContents.send("live-event", ev);
    h.pending = [];
    sendFullscreenState();
    h.win.show();
    pushState(game.id, true, true);
  });
  win.webContents.on("did-fail-load", (_e, errorCode, errorDescription, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    log("error", `remote-game did-fail-load (${errorCode}): ${errorDescription}`);
    if (!win.isDestroyed()) win.destroy();
  });
  win.on("closed", () => {
    windows.delete(game.id);
    stopInternalWebhookServer(webhookPort);
    pushState(game.id, false, false);
  });
  win
    .loadURL(withEntryCacheBust(loadUrl, String(Date.now())))
    .catch((err) => log("error", `remote-game load failed: ${String(err)}`));
  pushState(game.id, true, false);
}

export function closeAllRemoteGameWindows() {
  for (const { win } of Array.from(windows.values())) {
    if (!win.isDestroyed()) win.destroy();
  }
}
