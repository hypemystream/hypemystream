import { screen, BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { is } from "@electron-toolkit/utils";
import { IpcChannels } from "../../shared/ipc-channels";
import { getJumpscareDisplayMode, setJumpscareDisplayMode } from "../local-settings";
import { getMainWindow } from "../windows";

let overlayWindow = null;
let overlayReady = false;
let pendingData = null;
let currentMode = "overlay";
let shuttingDown = false;
const OVERLAY_TITLE = "HypeMyStream Overlay";
const EXTERNAL_TITLE = "HypeMyStream Jumpscare Window";
function isExternal() {
  return currentMode === "external";
}
function createOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) return;
  currentMode = getJumpscareDisplayMode();
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.bounds;
  overlayWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    focusable: false,
    show: false,
    title: isExternal() ? EXTERNAL_TITLE : OVERLAY_TITLE,
    webPreferences: {
      preload: path.join(__dirname, "../preload/jumpscare-overlay-preload.js"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  overlayWindow.setAlwaysOnTop(true, "screen-saver", 1);
  overlayWindow.setVisibleOnAllWorkspaces(true);
  overlayWindow.setIgnoreMouseEvents(true);
  overlayReady = false;
  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    overlayWindow.loadURL(`${process.env.ELECTRON_RENDERER_URL}/jumpscare-overlay.html`);
  } else {
    overlayWindow.loadFile(path.join(__dirname, "../renderer/jumpscare-overlay.html"));
  }
  overlayWindow.webContents.on("did-finish-load", () => {
    overlayReady = true;
    if (isExternal() && overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.showInactive();
    }
    if (pendingData) {
      showJumpscare(pendingData);
      pendingData = null;
    }
  });
  overlayWindow.on("closed", () => {
    overlayWindow = null;
    overlayReady = false;
  });
}

export function createOverlayWindowAtStartup() {
  if (getJumpscareDisplayMode() === "external") createOverlayWindow();
}

export function prewarmOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) return;
  setTimeout(() => {
    if (shuttingDown || !getMainWindow()) return;
    createOverlayWindow();
  }, 0);
}

export function markOverlayShutdown() {
  shuttingDown = true;
}

export function showJumpscare(data) {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    pendingData = data;
    createOverlayWindow();
    return;
  }
  if (!overlayReady) {
    pendingData = data;
    return;
  }
  overlayWindow.setAlwaysOnTop(true, "screen-saver", 1);
  overlayWindow.showInactive();
  overlayWindow.webContents.send("jumpscare:show-overlay", data);
}

function rebuildOverlayWindow() {
  const wasCreated = overlayWindow !== null && !overlayWindow.isDestroyed();
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.destroy();
    overlayWindow = null;
    overlayReady = false;
  }
  currentMode = getJumpscareDisplayMode();
  if (wasCreated || isExternal()) createOverlayWindow();
}

export function registerOverlayIpc() {
  ipcMain.on("jumpscare:hide-overlay", () => {
    if (!overlayWindow || overlayWindow.isDestroyed()) return;
    if (!isExternal()) {
      overlayWindow.hide();
    }
  });
  ipcMain.handle(IpcChannels.JUMPSCARE_TEST, (_e, data) => {
    showJumpscare(data);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_JUMPSCARE_DISPLAY_MODE, () => {
    return { ok: true, data: { mode: getJumpscareDisplayMode() } };
  });
  ipcMain.handle(IpcChannels.SET_JUMPSCARE_DISPLAY_MODE, (_e, mode) => {
    if (mode !== "overlay" && mode !== "external") {
      return { ok: false, error: { code: "INVALID_MODE", message: "Invalid display mode" } };
    }
    setJumpscareDisplayMode(mode);
    if (mode !== currentMode) {
      rebuildOverlayWindow();
    }
    return { ok: true, data: { success: true } };
  });
}

export function getOverlayWindow() {
  return overlayWindow;
}
