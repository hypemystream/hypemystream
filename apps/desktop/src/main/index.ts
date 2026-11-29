import { app, BrowserWindow, shell, session, Menu } from "electron";
import { is } from "@electron-toolkit/utils";
import path from "node:path";
import { IpcChannels } from "../shared/ipc-channels";
import { PROTOCOL_SCHEME, post } from "./api-client";
import { initAutoUpdater } from "./auto-updater";
import { invalidateCatalogCache } from "./catalog-cache";
import { initCrashHandlers } from "./crash-handlers";
import { createElectronHost } from "./engine-host";
import {
  registerInternalGameSchemes,
  closeAllInternalGameWindows,
  initInternalGame,
} from "./internal-game/game-window";
import { closeAllRemoteGameWindows, initRemoteGame } from "./internal-game/remote-game-window";
import { setWebGamesRoot } from "./internal-game/web-games";
import { registerIpcHandlers } from "./ipc-handlers";
import {
  getOverlayWindow,
  createOverlayWindowAtStartup,
  registerOverlayIpc,
  markOverlayShutdown,
} from "./jumpscare/overlay-window";
import { log, hadUncleanShutdown, drainCrashedSessions, initLogCollector } from "./log-collector";
import {
  flushLocalPersistence,
  initializeLocalPersistence,
  isLocalUnlimitedEnabled,
  setLocalCatalogDirectory,
} from "./local-dev-api";
import { startLocalObsServer, stopLocalObsServer } from "./local-obs-server";
import { bindRendererCrashRecovery } from "./renderer-crash";
import { QUIET_MIN_SIZE, QUIET_TITLE_BAR, applyMainWindowLayout } from "./window-layout";
import { setMainWindow } from "./windows";
import { setEngineHost, reconcileOnStartup } from "@hms/mod-engines";

setEngineHost(createElectronHost());
if (process.env.ELECTRON_CDP_PORT) {
  app.commandLine.appendSwitch("remote-debugging-port", process.env.ELECTRON_CDP_PORT);
}
app.commandLine.appendSwitch("disable-http2");
app.commandLine.appendSwitch("disable-features", "HardwareMediaKeyHandling");
if (is.dev && process.platform === "win32") {
  app.setAsDefaultProtocolClient(PROTOCOL_SCHEME, process.execPath, [app.getAppPath()]);
} else {
  app.setAsDefaultProtocolClient(PROTOCOL_SCHEME);
}
registerInternalGameSchemes();
let mainWindow = null;
function handleDeepLink(url) {
  if (!url) return;
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "impersonate") {
      const token = parsed.searchParams.get("token");
      if (token) {
        handleImpersonateDeepLink(token);
      }
      return;
    }
    if (
      parsed.hostname === "payment-complete" ||
      parsed.hostname === "payment-cancelled" ||
      parsed.hostname === "billing-complete"
    ) {
      if (parsed.hostname === "payment-complete") invalidateCatalogCache();
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
        mainWindow.webContents.send(
          parsed.hostname === "payment-cancelled"
            ? IpcChannels.DEEP_LINK_PAYMENT_CANCELLED
            : IpcChannels.DEEP_LINK_PAYMENT_COMPLETE,
        );
      }
      return;
    }
    const hashIndex = url.indexOf("#");
    if (hashIndex === -1) return;
    const hash = url.substring(hashIndex + 1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const type = params.get("type");
    if (type === "recovery" && accessToken && refreshToken) {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
        mainWindow.webContents.send(IpcChannels.DEEP_LINK_RESET_PASSWORD, { accessToken, refreshToken });
      }
    }
  } catch {}
}
async function handleImpersonateDeepLink(token) {
  const result = await post("/api/auth/adopt-session", { sessionToken: token });
  if (!result.ok) return;
  invalidateCatalogCache();
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    mainWindow.webContents.send(IpcChannels.DEEP_LINK_IMPERSONATE);
  }
}
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  let createWindow = function () {
      mainWindow = new BrowserWindow({
        width: QUIET_MIN_SIZE.width,
        height: QUIET_MIN_SIZE.height,
        minWidth: QUIET_MIN_SIZE.width,
        minHeight: QUIET_MIN_SIZE.height,
        show: false,
        title: "HypeMyStream",
        titleBarStyle: "hidden",
        titleBarOverlay: { ...QUIET_TITLE_BAR },
        webPreferences: {
          preload: path.join(__dirname, "../preload/index.js"),
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      setMainWindow(mainWindow);
      const crashWindow = mainWindow;
      const unbindCrashRecovery = bindRendererCrashRecovery(crashWindow, {
        reloadWithHash: (hash) => loadRenderer(crashWindow, hash),
        log,
      });
      mainWindow.on("ready-to-show", () => {
        if (mainWindow) {
          try {
            applyMainWindowLayout(mainWindow);
          } catch (err) {
            log("warn", "Window layout failed", { error: err instanceof Error ? err.message : String(err) });
          }
        }
        mainWindow?.show();
        setTimeout(() => {
          if (!getOverlayWindow()) {
            createOverlayWindowAtStartup();
          }
        }, 0);
      });
      mainWindow.on("closed", () => {
        unbindCrashRecovery();
        mainWindow = null;
        setMainWindow(null);
        const overlay = getOverlayWindow();
        if (overlay && !overlay.isDestroyed()) {
          overlay.destroy();
        }
        closeAllInternalGameWindows();
        closeAllRemoteGameWindows();
      });
      mainWindow.webContents.setWindowOpenHandler((details) => {
        let parsed = null;
        try {
          parsed = new URL(details.url);
        } catch {
          parsed = null;
        }
        if (parsed && (parsed.protocol === "https:" || parsed.protocol === "http:")) {
          shell.openExternal(details.url);
        }
        return { action: "deny" };
      });
      mainWindow.webContents.on("will-navigate", (event, navigationUrl) => {
        const current = mainWindow?.webContents.getURL();
        if (!current) return;
        try {
          if (new URL(navigationUrl).origin !== new URL(current).origin) {
            event.preventDefault();
          }
        } catch {
          event.preventDefault();
        }
      });
      if (process.platform === "win32") {
        mainWindow.webContents.on("did-finish-load", () => {
          const deepLinkUrl = process.argv.find((a) => a.startsWith(`${PROTOCOL_SCHEME}://`));
          if (deepLinkUrl) {
            handleDeepLink(deepLinkUrl);
          }
        });
      }
      loadRenderer(mainWindow);
    },
    loadRenderer = function (win, hash) {
      if (win.isDestroyed()) return;
      const onFail = (err) =>
        log("error", "Main window failed to load", { error: err instanceof Error ? err.message : String(err) });
      if (is.dev && process.env.ELECTRON_RENDERER_URL) {
        const base = process.env.ELECTRON_RENDERER_URL.split("#")[0];
        win.loadURL(hash ? `${base}#${hash}` : base).catch(onFail);
      } else {
        win.loadFile(path.join(__dirname, "../renderer/index.html"), hash ? { hash } : undefined).catch(onFail);
      }
    };
  app.on("second-instance", (_event, argv) => {
    const deepLinkUrl = argv.find((a) => a.startsWith(`${PROTOCOL_SCHEME}://`));
    if (deepLinkUrl) {
      handleDeepLink(deepLinkUrl);
    } else if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
  });
  app.whenReady().then(async () => {
    if (isLocalUnlimitedEnabled()) {
      initializeLocalPersistence(app.getPath("userData"));
      // The original game library ships as extraResources (electron-builder.yml) next to the asar.
      const resourcesDir = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), "resources");
      setLocalCatalogDirectory(path.join(resourcesDir, "catalog"));
      // Hosted web games are downloaded here on first play and served by the local server at /play/<gameKey>/.
      setWebGamesRoot(path.join(app.getPath("userData"), "web-games"));
      await startLocalObsServer();
    }
    const uncleanShutdown = hadUncleanShutdown();
    drainCrashedSessions().catch(() => {});
    initLogCollector();
    initCrashHandlers();
    reconcileOnStartup();
    if (uncleanShutdown) {
      session.defaultSession
        .clearCache()
        .then(() => {
          log("info", "Cleared HTTP cache after unclean shutdown");
        })
        .catch(() => {});
    }
    if (!is.dev) Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      callback(permission === "speaker-selection" && webContents === mainWindow?.webContents);
    });
    registerIpcHandlers();
    registerOverlayIpc();
    createWindow();
    initInternalGame(() => mainWindow);
    initRemoteGame(() => mainWindow);
    initAutoUpdater(() => mainWindow);
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
  app.on("before-quit", () => {
    markOverlayShutdown();
    if (isLocalUnlimitedEnabled()) {
      flushLocalPersistence();
      void stopLocalObsServer();
    }
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
