import { app } from "electron";
import { autoUpdater } from "electron-updater";
import path from "node:path";
import { IpcChannels } from "../shared/ipc-channels";
import { log } from "./log-collector";
import { isLocalUnlimitedEnabled } from "./local-dev-api";

let phase = "idle";
let availableVersion = null;
let downloadPercent = 0;
let lastError = null;
let downloadedVersion = null;
let updateFailed = false;
let installingUpdate = false;

export function isInstallingUpdate() {
  return installingUpdate;
}

export function getAutoUpdateState() {
  return { phase, availableVersion, downloadPercent, lastError, downloadedVersion, updateFailed };
}

export function initAutoUpdater(getWindow) {
  // Off in the self-hosted (local) build: macOS builds are unsigned (Squirrel.Mac refuses them) and the GitHub
  // repo's releases also carry non-app tags (mods-v1). Builds publish latest.yml to GitHub Releases
  // (electron-builder.yml); only cloud mode (HMS_CLOUD=1) checks them.
  if (isLocalUnlimitedEnabled()) return;
  if (!app.isPackaged) {
    autoUpdater.updateConfigPath = path.join(app.getAppPath(), "dev-app-update.yml");
    autoUpdater.forceDevUpdateConfig = true;
  }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = true;
  autoUpdater.disableDifferentialDownload = true;
  function sendToWindow(channel, data) {
    try {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(channel, data);
      }
    } catch (err) {
      log("error", "Auto-updater sendToWindow failed", {
        channel,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  autoUpdater.on("checking-for-update", () => {
    phase = "checking";
    lastError = null;
    sendToWindow(IpcChannels.AUTO_UPDATE_CHECKING);
  });
  autoUpdater.on("update-not-available", () => {
    phase = "not-available";
    sendToWindow(IpcChannels.AUTO_UPDATE_NOT_AVAILABLE);
  });
  autoUpdater.on("update-available", (info) => {
    phase = "available";
    availableVersion = info.version;
    sendToWindow(IpcChannels.AUTO_UPDATE_AVAILABLE, { version: info.version });
  });
  autoUpdater.on("download-progress", (info) => {
    phase = "downloading";
    downloadPercent = typeof info.percent === "number" ? info.percent : 0;
    sendToWindow(IpcChannels.AUTO_UPDATE_PROGRESS, {
      percent: downloadPercent,
      bytesPerSecond: typeof info.bytesPerSecond === "number" ? info.bytesPerSecond : 0,
    });
  });
  autoUpdater.on("update-downloaded", (info) => {
    phase = "downloaded";
    downloadedVersion = info.version;
    downloadPercent = 100;
    sendToWindow(IpcChannels.AUTO_UPDATE_DOWNLOADED, { version: info.version });
  });
  autoUpdater.on("error", (err) => {
    log("error", "Auto-updater error", { error: err.message, stack: err.stack });
    phase = "error";
    lastError = err.message;
    updateFailed = true;
    sendToWindow(IpcChannels.AUTO_UPDATE_ERROR, { message: err.message });
  });
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      log("error", "Auto-updater check failed", { error: err.message });
    });
  }, 5000);
}

export function checkForUpdatesNow() {
  if (isLocalUnlimitedEnabled() || !app.isPackaged) return;
  if (phase === "checking" || phase === "downloading" || phase === "available" || downloadedVersion) return;
  autoUpdater.checkForUpdates().catch((err) => {
    log("error", "Auto-updater check failed", { error: err.message });
  });
}

export function quitAndInstall() {
  installingUpdate = true;
  try {
    autoUpdater.quitAndInstall(true, true);
  } catch (err) {
    installingUpdate = false;
    throw err;
  }
}
