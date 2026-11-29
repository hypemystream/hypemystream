import { ipcMain, BrowserWindow, nativeImage, shell, app, clipboard, session, powerMonitor } from "electron";

import * as path from "node:path";
import { getGameEngine } from "../shared/game-connection-types";
import { isGiftNoticeScope } from "../shared/gift-notice";
import { IpcChannels } from "../shared/ipc-channels";
import { TICKET_IMAGE_TYPES } from "../shared/ipc-ticket-images";
import { isModConnectionFailure } from "../shared/mod-connection";
import { parseLikesGoalConfig } from "../shared/overlay-types";
import { isTikTokRegion } from "../shared/tiktok-region";
import { ttsAudienceFromStored, ttsAudienceWrites } from "../shared/tts-audience";
import { parseBlockedWords, serializeBlockedWords } from "../shared/tts-filters";
import { DEFAULT_TTS_VOICE_ID, defaultVoiceForLanguage } from "../shared/tts-voices";
import { get, API_BASE_URL, post, put, del, patch, clearSessionCookie, hasSessionCookie } from "./api-client";
import { quitAndInstall, checkForUpdatesNow, getAutoUpdateState, isInstallingUpdate } from "./auto-updater";
import { getCatalog, invalidateCatalogCache, setCatalogUser } from "./catalog-cache";
import { runModInit, sendGameCommand, shouldPersistAuth } from "./commands/send-game-command";
import { collectModDiagnostics } from "./diagnostics/collect";
import { redactLogMessage } from "./diagnostics/redact";
import { unblockOwnedFiles } from "./diagnostics/remediation";
import { getEngineHandler } from "./engines/registry";
import {
  clearFeatureFlags,
  getFeatureFlagsRevision,
  loadFeatureFlags,
  setFeatureFlagUser,
  getRendererFlagSnapshot,
  onFeatureFlagsChanged,
} from "./feature-flags";
import { withGameOpsLock } from "./game-ops-lock";
import { isUsableRegionalCatalog } from "./gift-catalog-selection";
import { getKeyboardDispatcher } from "./keyboard/dispatcher";
import { addLocalMedia, getLocalObsOrigin, handleLocalApiRequest, isLocalUnlimitedEnabled } from "./local-dev-api";
import { loadKeyboardGap } from "./keyboard/settings";
import { isLiveSimulationForced } from "./live/connector-factory";
import { createGameSwitchQueue, cancelledGameSwitch } from "./live/game-switch-queue";
import { getLiveManager } from "./live/manager";
import { loadWebhookRuntimeConfig } from "./live/webhook-runtime-config";
import {
  getTikTokRegion,
  getAppLanguage,
  getNicknameSettings,
  setAppLanguage,
  getAudioOutputPreference,
  setAudioOutputPreference,
  setTikTokRegion,
  setNormalizeNicknames,
  setStripEmoji,
  getTikTokLiveSettings,
  setTikTokSignApiKey,
  setTikTokLiveSimulation,
} from "./local-settings";
import { log, noteSessionDistributor, setStreamingSession, setUserContext, flushAndUpload } from "./log-collector";
import { registerLuckyIpcHandlers } from "./lucky-ipc";
import { detectMinecraftInstalls } from "./minecraft/detector";
import { getDefaultLocationInfo } from "./minecraft/location";
import { setRemoteHostingLookup } from "./minecraft/remote-delivery";
import {
  getServerState,
  redactMcResult,
  setupNewServer,
  pickServerDirectory,
  acceptEula,
  browseForServer,
  startServer,
  stopServer,
  restartServer,
  sendConsoleCommand,
  installPlugin,
  reinstallPlugin,
  updateServerConfig,
  removeServer,
  getRunningServer,
  switchToServer,
  detectJava,
  installJava,
  openServerFolder,
  stopAllServers,
  stopAllServersGracefully,
} from "./minecraft/server-manager";
import {
  setSetupProgressListener,
  getSetupPlan,
  setupServerV2,
  getSetupProgress,
  backupWorldNow,
  resetWorld,
  reinstallMap,
  dismissMapUpdate,
  migrateServerToV2,
} from "./minecraft/setup-v2";
import { classifyDegradedTransition } from "./mod-degraded-log";
import { registerMuteWheelIpcHandlers } from "./mute-wheel/ipc";
import { createHeartbeatMonitor, loadMeConfirmingUnauthorized } from "./presence-heartbeat";
import { REQUEST_ID_HEADER, newRequestId } from "./request-id";
import { getSmartAppControlState, findBlockedFiles } from "./security/smart-app-control";
import { registerStreamOverlaysIpcHandlers } from "./stream-overlays/ipc";
import { reportGiftEvent, flushGiftEvents } from "./telemetry/gift-event-reporter";
import { reportDesktopEvent, reportModDownload, flushTelemetry } from "./telemetry/usage-reporter";
import { createTicketImageStore, nodeFileDeps } from "./ticket-images";
import { generateTts } from "./tts/tts-service";
import { resolveTtsEnabled, noteTtsEnabledSave, clearUnsavedTtsEnabled } from "./tts/unsaved-enabled";
import { applyWebhookUrlTokens, TEST_WEBHOOK_USER_PICTURE_URL } from "./webhook-url-tokens";
import { startWebhookWatch, stopWebhookWatch, stopAllWebhookWatches } from "./webhook-watcher";
import { withPoolHead, DEFAULT_WEBHOOK_PROFILE_ID } from "@hms/api-contract";
import { initI18n, isLocale, setLocale } from "@hms/i18n";
import {
  setGamePorts,
  detectCached,
  checkModHealth,
  getGamePort,
  getModStatus,
  resolveInstall,
  getInstallPath,
  getInstalledSourceHash,
  invalidateDetectCache,
  listRunningProcesses,
  isProcessRunningUnder,
  XboxAntiCheatUnsupportedError,
  EpicAntiCheatUnsupportedError,
  InstallPathNotWritableError,
  runtimeGateApplies,
  invalidateProcessScanCache,
  XboxLaunchUnsupportedError,
  EpicLaunchUnsupportedError,
  pickInstallDir,
  setInstall,
  getFootprint,
  gameStartUnder,
  hashSourceUrl,
  initMod,
} from "@hms/mod-engines";
import { probeInjectionAsync } from "@hms/mod-engines/diagnostics/injection-probe";
import { wipeIl2cppGenerated } from "@hms/mod-engines/engines/unity/il2cpp-stamp";

const lastDegradedReason = new Map();
const WEBHOOK_CONFIG_REQUEST_TIMEOUT_MS = 5000;
const AUDIO_MIME_TYPES = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  webm: "audio/webm",
};
function getWebhookRuntimeResource(path2) {
  return get(path2, { timeoutMs: WEBHOOK_CONFIG_REQUEST_TIMEOUT_MS });
}
function logDegradedOnChange(gameId, reason) {
  const prev = lastDegradedReason.get(gameId) ?? "";
  const entry = classifyDegradedTransition(prev, reason);
  if (!entry) return;
  lastDegradedReason.set(gameId, reason);
  log(entry.level, entry.message, { gameId, ...entry.meta });
}
/** Where API-relative asset paths live: the local loopback server in local mode, the cloud API otherwise. */
function assetBaseUrl() {
  return isLocalUnlimitedEnabled() ? (getLocalObsOrigin() ?? "") : API_BASE_URL;
}
function resolveUrl(url) {
  if (!url) return null;
  if (url.startsWith("/")) return `${assetBaseUrl()}${url}`;
  return url;
}
function runModInitForGame(gameId) {
  return runModInit(gameId, getLiveManager());
}
async function loadLikeGoalBars() {
  const res = await get("/api/overlays");
  if (!res.ok) return [];
  const bars = [];
  for (const overlay of res.data.overlays) {
    for (const el of overlay.elements) {
      if (el.type !== "like_goal") continue;
      const cfg = parseLikesGoalConfig(el.config);
      bars.push({
        elementId: el.id,
        baseTarget: cfg.baseTarget,
        incrementMode: cfg.incrementMode,
        incrementValue: cfg.incrementValue,
        trigger: cfg.trigger,
      });
    }
  }
  return bars;
}
async function pushBannerActiveGame(gameId) {
  if (!gameId) return;
  const current = await get("/api/banner-overlays/current");
  if (!current.ok) return;
  await post(`/api/banner-overlays/${encodeURIComponent(current.data.bannerOverlay.id)}/active-game`, { gameId });
}
async function loadGameCommands(gameId) {
  const result = await get(`/api/games/${encodeURIComponent(gameId)}/commands`);
  if (result.ok) {
    return { ok: true, data: result.data.commands };
  }
  return result;
}
async function getLiveGiftCatalog() {
  const regional = await get("/api/gifts/v2");
  if (regional.ok && isUsableRegionalCatalog(regional.data)) return regional;
  return get(`/api/gifts?region=${encodeURIComponent(getTikTokRegion() ?? "")}`);
}

export function registerIpcHandlers() {
  initI18n(getAppLanguage());
  const nicknameSettings = getNicknameSettings();
  getLiveManager().normalizeNicknames = nicknameSettings.normalizeNicknames;
  getLiveManager().stripEmoji = nicknameSettings.stripEmoji;
  ipcMain.on(IpcChannels.REPORT_RENDERER_ERROR, (_e, report) => {
    if (!report || typeof report !== "object") return;
    const r = report;
    const kind = typeof r.kind === "string" ? r.kind : "error";
    const message = typeof r.message === "string" ? r.message : "(no message)";
    const stack = typeof r.stack === "string" ? r.stack.slice(0, 4000) : undefined;
    const source = typeof r.source === "string" ? r.source.slice(0, 500) : undefined;
    log("error", `renderer ${kind}: ${message}`, { stack, source });
  });
  ipcMain.handle(IpcChannels.GET_GAMES, async () => {
    const result = await getCatalog({ fresh: true });
    if (!result.ok && true) return result;
    const apiGames = result.ok
      ? result.data.games.map((g) => ({
          ...g,
          iconUrl: resolveUrl(g.iconUrl),
          bannerUrl: resolveUrl(g.bannerUrl),
        }))
      : [];
    let games = apiGames;
    setGamePorts(games);
    return { ok: true, data: games };
  });
  ipcMain.handle(IpcChannels.AUTH_SIGNUP, async (_event, input) => {
    const signupResult = await post("/api/auth/signup", input);
    if (!signupResult.ok) return signupResult;
    invalidateCatalogCache();
    await post("/api/auth/login", input);
    return signupResult;
  });
  ipcMain.handle(IpcChannels.AUTH_LOGIN, async (_event, input) => {
    return post("/api/auth/login", input);
  });
  ipcMain.handle(IpcChannels.AUTH_LOGOUT, async () => {
    return post("/api/auth/logout", {});
  });
  ipcMain.handle(IpcChannels.AUTH_GET_ME, async () => {
    return get("/api/me");
  });
  ipcMain.handle(IpcChannels.AUTH_GET_TIERS, async () => {
    return get("/api/tiers");
  });
  ipcMain.handle(IpcChannels.PAYMENTS_START_CHECKOUT, async (_event, input) => {
    return post("/api/payments/checkout", { tier: input.tier });
  });
  ipcMain.handle(IpcChannels.PAYMENTS_GET_SUBSCRIPTION, async () => {
    return get("/api/payments/subscription");
  });
  ipcMain.handle(IpcChannels.PAYMENTS_CANCEL_SUBSCRIPTION, async () => {
    return post("/api/payments/subscription/cancel", {});
  });
  ipcMain.handle(IpcChannels.PAYMENTS_BILLING_PORTAL, async () => {
    return post("/api/payments/billing-portal", {});
  });
  ipcMain.handle(IpcChannels.PAYMENTS_GET_HISTORY, async () => {
    return get("/api/payments/history");
  });
  ipcMain.handle(IpcChannels.PAYMENTS_GET_QUOTE, async () => {
    return get("/api/payments/quote");
  });
  ipcMain.handle(IpcChannels.AUTH_FORGOT_PASSWORD, async (_event, input) => {
    return post("/api/auth/forgot-password", input);
  });
  ipcMain.handle(IpcChannels.AUTH_CHANGE_PASSWORD, async (_event, input) => {
    return post("/api/auth/change-password", input);
  });
  ipcMain.handle(IpcChannels.AUTH_RESET_PASSWORD, async (_event, input) => {
    return post("/api/auth/reset-password", input);
  });
  ipcMain.handle(IpcChannels.SET_LIVE_HANDLE, async (_event, input) => {
    return post("/api/me/live-handle", {
      platform: input.platform,
      handle: input.handle,
    });
  });
  ipcMain.handle(IpcChannels.GET_LIVE_AVATAR, async () => {
    return post("/api/me/live-avatar/refresh", {});
  });
  ipcMain.handle(IpcChannels.GET_MAPPINGS, async (_event, input) => {
    const result = await get(`/api/mappings?gameId=${encodeURIComponent(input.gameId)}`);
    if (result.ok) {
      return { ok: true, data: result.data.mappings };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_MAPPING, async (_event, input) => {
    const result = await put(`/api/mappings/${encodeURIComponent(input.mappingId)}`, {
      enabled: input.enabled,
    });
    if (result.ok) {
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.GET_GIFTS, async (_event, platform) => {
    if (platform === "tiktok" || platform === undefined) {
      const regional = await get("/api/gifts/v2");
      if (regional.ok && isUsableRegionalCatalog(regional.data)) return { ok: true, data: regional.data.gifts };
    }
    const path2 = platform ? `/api/gifts?platform=${encodeURIComponent(platform)}` : "/api/gifts";
    const result = await get(path2);
    if (result.ok) {
      return { ok: true, data: result.data.gifts };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.GAME_GET_COMMANDS, async (_event, gameId) => loadGameCommands(gameId));
  ipcMain.handle(IpcChannels.GAME_DETECT_INSTALLS, async (_event, gameId) => {
    try {
      const catalogId = gameId === "call-of-duty-black-ops-3-zombies" ? `game-${gameId}` : gameId;
      const game = await getCatalogGame(catalogId);
      const engine = game ? game.engine : getGameEngine(gameId);
      if (engine === "minecraft") {
        const installs = await detectMinecraftInstalls();
        return {
          ok: true,
          data: installs.map((inst) => ({
            gameId,
            path: inst.path,
            label: inst.launcher.charAt(0).toUpperCase() + inst.launcher.slice(1),
            details: [inst.modLoader ?? "vanilla", ...(inst.modsCount > 0 ? [`${inst.modsCount} mods`] : [])],
          })),
        };
      }
      const handler = game ? getEngineHandler(game.engine) : null;
      if (game && handler?.detect) {
        const installs = await detectCached(handler, game);
        return {
          ok: true,
          data: installs.map((install) => ({ ...install, gameId })),
        };
      }
      return { ok: true, data: [] };
    } catch (err) {
      return { ok: false, code: "DETECT_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GAME_CHECK_ENGINE_HEALTH, async (_event, engine, port, gameId) => {
    try {
      const res = await checkModHealth(engine, port, gameId);
      if (!res.ok) return res;
      return {
        ok: true,
        data: {
          engine,
          modVersion: res.data.modVersion,
          gameVersion: res.data.gameVersion ?? res.data.mcVersion ?? "unknown",
          playerName: res.data.playerName,
          worldName: res.data.worldName,
          serverRunning: res.data.serverRunning,
          gameSlug: res.data.gameSlug ?? null,
          dispatcherHeartbeatMs: res.data.dispatcher?.heartbeatMs,
          dispatcherConsecutiveErrors: res.data.dispatcher?.consecutiveErrors,
        },
      };
    } catch (err) {
      return { ok: false, code: "HEALTH_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GAME_SEND_COMMAND, async (_event, input) => {
    const manager2 = getLiveManager();
    return sendGameCommand(input, manager2, { persistAuth: shouldPersistAuth(manager2, input.gameId) });
  });
  ipcMain.handle(IpcChannels.GAME_MOD_INIT, async (_event, input) => {
    try {
      const res = await runModInitForGame(input.gameId);
      if (res.ok) {
        void reportModConnected(input.gameId);
        return { ok: true, data: { initialized: true } };
      }
      return { ok: false, code: res.code, message: res.message };
    } catch (err) {
      return { ok: false, code: "MOD_INIT_FAILED", message: String(err) };
    }
  });
  async function reportModConnected(gameId) {
    try {
      const game = await getCatalogGame(gameId);
      if (!game) return;
      const handler = getEngineHandler(game.engine);
      const resolved = handler ? await resolveGameInstall(handler, game) : null;
      const health = await checkModHealth(game.engine, getGamePort(gameId), gameId);
      if (resolved?.source) noteSessionDistributor(resolved.source);
      reportDesktopEvent({
        eventType: "mod_connected",
        gameId,
        props: {
          distributor: resolved?.source ?? null,
          engine: game.engine,
          modVersion: health.ok ? (health.data.modVersion ?? null) : null,
        },
      });
    } catch {}
  }
  ipcMain.handle(IpcChannels.GAME_DEBUG_MOD_STATE, async (_event, input) => {
    return { ok: false, code: "DEV_ONLY", message: "Mod state is a dev-only diagnostic." };
  });
  ipcMain.handle(IpcChannels.GAME_GET_STATUS, async (_event, gameId) => {
    try {
      const engine = getGameEngine(gameId);
      const res = await getModStatus(engine, getGamePort(gameId));
      if (!res.ok) return res;
      const extra = {};
      if (typeof res.data.modResolved === "boolean") extra.modResolved = res.data.modResolved;
      if (typeof res.data.modDegraded === "boolean") extra.modDegraded = res.data.modDegraded;
      const rawReason = typeof res.data.degradedReason === "string" ? res.data.degradedReason : "";
      const reason = rawReason ? redactLogMessage(rawReason).slice(0, 64) : "";
      if (reason) extra.degradedReason = reason;
      logDegradedOnChange(gameId, reason);
      return {
        ok: true,
        data: {
          gameId,
          inWorld: res.data.inWorld,
          playerCount: res.data.playerCount,
          playerPosition: res.data.playerPosition,
          extra,
        },
      };
    } catch (err) {
      return { ok: false, code: "STATUS_ERROR", message: String(err) };
    }
  });
  const getCatalogGame = async (gameId) => {
    const res = await getCatalog();
    const apiGame = res.ok ? (res.data.games.find((g) => g.id === gameId) ?? null) : null;
    if (!res.ok) throw new Error(res.message);
    return apiGame;
  };
  setRemoteHostingLookup(getCatalogGame);
  const resolveGameInstall = (handler, game) => resolveInstall(handler, game, getInstallPath(game.id));
  const resolveInstallPath = async (handler, game) => (await resolveGameInstall(handler, game))?.path ?? null;
  ipcMain.handle(IpcChannels.GAME_CHECK_SETUP, async (_event, gameId) => {
    try {
      const game = await getCatalogGame(gameId);
      if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
      const handler = getEngineHandler(game.engine);
      if (!handler?.inspect) {
        const fixedPath = handler?.resolvePath?.(game) ?? null;
        return {
          ok: true,
          data: {
            installPath: fixedPath,
            installSource: fixedPath ? "fixed" : null,
            installPathRecorded: false,
            detectedInstalls: [],
            hasDependencies: true,
            runtimeManagedByUs: false,
            hasMod: false,
            modVersion: game.modVersion ?? null,
            modSourceHash: null,
            dependency: null,
            conflicts: [],
          },
        };
      }
      const resolved = await resolveGameInstall(handler, game);
      if (!resolved) {
        return {
          ok: true,
          data: {
            installPath: null,
            installSource: null,
            installPathRecorded: false,
            detectedInstalls: [],
            hasDependencies: false,
            runtimeManagedByUs: false,
            hasMod: false,
            modVersion: null,
            modSourceHash: null,
            dependency: null,
            conflicts: [],
          },
        };
      }
      const installPath = resolved.path;
      const state = await handler.inspect(installPath, game);
      return {
        ok: true,
        data: {
          installPath,
          installSource: resolved.source,
          installPathRecorded: resolved.recorded,
          detectedInstalls: resolved.candidates,
          hasDependencies: state.runtimePresent,
          runtimeManagedByUs: state.runtimeManagedByUs,
          hasMod: state.installed,
          modVersion: state.installedVersion ?? null,
          modSourceHash: getInstalledSourceHash(game.id),
          dependency: {
            installedReleaseId: state.runtimeReleaseId ?? null,
            baselineRequired: state.runtimeBaselineRequired ?? false,
            needsRepair: state.runtimeNeedsRepair ?? false,
          },
          conflicts: state.conflicts ?? [],
          il2cppInteropStale: state.il2cppInteropStale ?? false,
        },
      };
    } catch (err) {
      return { ok: false, code: "GAME_CHECK_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GAME_RESCAN_INSTALLS, (_event, gameId) => {
    invalidateDetectCache(gameId);
    return { ok: true, data: { success: true } };
  });
  async function guardGameNotRunning(installPath) {
    const procs = await listRunningProcesses({ fresh: true });
    if (isProcessRunningUnder(installPath, procs) === true) {
      return {
        ok: false,
        code: "GAME_RUNNING",
        message: "The game is currently running. Close it fully, then try again.",
      };
    }
    return null;
  }
  ipcMain.handle(IpcChannels.GAME_INSTALL_DEPENDENCIES, async (_event, gameId) =>
    withGameOpsLock(async () => {
      try {
        const game = await getCatalogGame(gameId);
        if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
        const handler = getEngineHandler(game.engine);
        if (!handler?.ensureRuntime)
          return { ok: false, code: "NO_HANDLER", message: `No dependency installer for engine '${game.engine}'` };
        const installPath = await resolveInstallPath(handler, game);
        if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
        const running = await guardGameNotRunning(installPath);
        if (running) return running;
        await handler.ensureRuntime(installPath, game);
        return { ok: true, data: { success: true } };
      } catch (err) {
        if (err instanceof XboxAntiCheatUnsupportedError || err instanceof EpicAntiCheatUnsupportedError) {
          reportDesktopEvent({
            eventType: "mod_install_blocked",
            gameId,
            props: { distributor: err instanceof EpicAntiCheatUnsupportedError ? "epic" : "xbox", code: err.code },
          });
          return { ok: false, code: err.code, message: err.message };
        }
        if (err instanceof InstallPathNotWritableError) {
          return { ok: false, code: err.code, message: err.message };
        }
        return { ok: false, code: "DEP_INSTALL_ERROR", message: String(err) };
      } finally {
        invalidateDetectCache(gameId);
      }
    }),
  );
  ipcMain.handle(IpcChannels.GAME_INSTALL_MOD, async (_event, gameId) =>
    withGameOpsLock(async () => {
      try {
        const game = await getCatalogGame(gameId);
        if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
        const handler = getEngineHandler(game.engine);
        if (!handler?.installMod)
          return { ok: false, code: "NO_HANDLER", message: `No mod installer for engine '${game.engine}'` };
        const resolved = await resolveGameInstall(handler, game);
        const installPath = resolved?.path ?? null;
        if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
        if (runtimeGateApplies(handler, game) && handler.inspect) {
          const state = await handler.inspect(installPath, game);
          if (state.runtimeBaselineRequired || state.runtimeNeedsRepair || !state.runtimePresent) {
            return {
              ok: false,
              code: "RUNTIME_UPDATE_REQUIRED",
              message: "Update or repair the game runtime before installing the mod.",
            };
          }
        }
        const running = await guardGameNotRunning(installPath);
        if (running) return running;
        const result = await handler.installMod(installPath, game);
        log("info", "Mod: installed", {
          gameId,
          filesWritten: result.filesWritten,
          reaped: result.reaped ?? 0,
          reapFailed: result.reapFailed ?? 0,
        });
        reportModDownload(gameId, game.modVersion ?? null, resolved?.source ?? null);
        return { ok: true, data: { success: true } };
      } catch (err) {
        if (err instanceof XboxAntiCheatUnsupportedError || err instanceof EpicAntiCheatUnsupportedError) {
          reportDesktopEvent({
            eventType: "mod_install_blocked",
            gameId,
            props: { distributor: err instanceof EpicAntiCheatUnsupportedError ? "epic" : "xbox", code: err.code },
          });
          return { ok: false, code: err.code, message: err.message };
        }
        if (err instanceof InstallPathNotWritableError) {
          return { ok: false, code: err.code, message: err.message };
        }
        return { ok: false, code: "MOD_INSTALL_ERROR", message: String(err) };
      } finally {
        invalidateDetectCache(gameId);
      }
    }),
  );
  ipcMain.handle(IpcChannels.GAME_UNINSTALL_MOD, async (_event, gameId) =>
    withGameOpsLock(async () => {
      try {
        const game = await getCatalogGame(gameId);
        if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
        const handler = getEngineHandler(game.engine);
        if (!handler?.uninstall)
          return { ok: false, code: "NO_HANDLER", message: `No uninstaller for engine '${game.engine}'` };
        const installPath = await resolveInstallPath(handler, game);
        if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
        const running = await guardGameNotRunning(installPath);
        if (running) return running;
        const result = await handler.uninstall(installPath, game);
        if (result.failed.length > 0) {
          return {
            ok: false,
            code: "PARTIAL_REMOVE",
            message: `Could not remove: ${result.failed.join(", ")}. Close the game and try again.`,
          };
        }
        return { ok: true, data: result };
      } catch (err) {
        if (err instanceof InstallPathNotWritableError) {
          return { ok: false, code: err.code, message: err.message };
        }
        return { ok: false, code: "UNINSTALL_ERROR", message: String(err) };
      } finally {
        invalidateDetectCache(gameId);
      }
    }),
  );
  ipcMain.handle(IpcChannels.GAME_RECOVER_CONFLICTS, async (_event, gameId) =>
    withGameOpsLock(async () => {
      try {
        const game = await getCatalogGame(gameId);
        if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
        const handler = getEngineHandler(game.engine);
        if (!handler?.recoverConflicts) {
          return { ok: false, code: "NO_HANDLER", message: `No conflict recovery for engine '${game.engine}'` };
        }
        const installPath = await resolveInstallPath(handler, game);
        if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
        const running = await guardGameNotRunning(installPath);
        if (running) return running;
        const result = await handler.recoverConflicts(installPath, game);
        return { ok: true, data: result };
      } catch (err) {
        if (err instanceof InstallPathNotWritableError) {
          return { ok: false, code: err.code, message: err.message };
        }
        return { ok: false, code: "CONFLICT_RECOVERY_ERROR", message: String(err) };
      } finally {
        invalidateDetectCache(gameId);
      }
    }),
  );
  ipcMain.handle(IpcChannels.GAME_CLEAN_REPAIR_MOD, async (_event, gameId) =>
    withGameOpsLock(async () => {
      try {
        const game = await getCatalogGame(gameId);
        if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
        const handler = getEngineHandler(game.engine);
        if (!handler?.deepClean || !handler.ensureRuntime || !handler.installMod)
          return { ok: false, code: "NO_HANDLER", message: `No clean & repair for engine '${game.engine}'` };
        const resolved = await resolveGameInstall(handler, game);
        const installPath = resolved?.path ?? null;
        if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
        const running = await guardGameNotRunning(installPath);
        if (running) return running;
        const cleaned = await handler.deepClean(installPath, game);
        if (cleaned.failed.length > 0) {
          return {
            ok: false,
            code: "PARTIAL_REMOVE",
            message: `Could not remove: ${cleaned.failed.join(", ")}. Close the game and try again.`,
          };
        }
        await handler.ensureRuntime(installPath, game);
        const result = await handler.installMod(installPath, game);
        log("info", "Mod: clean & repair completed", {
          gameId,
          cleanedPaths: cleaned.removed.length,
          filesWritten: result.filesWritten,
        });
        reportModDownload(gameId, game.modVersion ?? null, resolved?.source ?? null);
        return { ok: true, data: { success: true } };
      } catch (err) {
        if (err instanceof InstallPathNotWritableError) {
          return { ok: false, code: err.code, message: err.message };
        }
        return { ok: false, code: "CLEAN_REPAIR_ERROR", message: String(err) };
      } finally {
        invalidateDetectCache(gameId);
      }
    }),
  );
  ipcMain.handle(IpcChannels.GAME_REBUILD_IL2CPP_INTEROP, async (_event, gameId) =>
    withGameOpsLock(async () => {
      try {
        const game = await getCatalogGame(gameId);
        if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
        const handler = getEngineHandler(game.engine);
        if (game.engine !== "unity" || !handler?.installMod)
          return { ok: false, code: "NO_HANDLER", message: `No IL2CPP rebuild for engine '${game.engine}'` };
        const resolved = await resolveGameInstall(handler, game);
        const installPath = resolved?.path ?? null;
        if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
        const running = await guardGameNotRunning(installPath);
        if (running) return running;
        wipeIl2cppGenerated(installPath);
        const result = await handler.installMod(installPath, game);
        log("info", "Mod: IL2CPP interop rebuild completed", {
          gameId,
          filesWritten: result.filesWritten,
        });
        reportModDownload(gameId, game.modVersion ?? null, resolved?.source ?? null);
        return { ok: true, data: { success: true } };
      } catch (err) {
        return { ok: false, code: "IL2CPP_REBUILD_ERROR", message: String(err) };
      } finally {
        invalidateDetectCache(gameId);
      }
    }),
  );
  ipcMain.handle(IpcChannels.GAME_LAUNCH, async (_event, gameId) => {
    let distributor = null;
    const reportLaunch = (ok, code) => {
      reportDesktopEvent({ eventType: "game_launch_result", gameId, props: { distributor, ok, code: code ?? null } });
    };
    try {
      const game = await getCatalogGame(gameId);
      if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
      const handler = getEngineHandler(game.engine);
      if (!handler?.launch)
        return { ok: false, code: "NO_HANDLER", message: `No launcher for engine '${game.engine}'` };
      const resolved = await resolveGameInstall(handler, game);
      const installPath = resolved?.path ?? null;
      distributor = resolved?.source ?? null;
      if (!installPath) {
        reportLaunch(false, "NO_INSTALL");
        return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
      }
      if (runtimeGateApplies(handler, game) && handler.inspect) {
        const state = await handler.inspect(installPath, game);
        if (state.runtimeBaselineRequired || state.runtimeNeedsRepair || !state.runtimePresent) {
          reportLaunch(false, "RUNTIME_UPDATE_REQUIRED");
          return {
            ok: false,
            code: "RUNTIME_UPDATE_REQUIRED",
            message: "Update or repair the game runtime before launching.",
          };
        }
      }
      const data = await handler.launch(installPath, game);
      invalidateProcessScanCache();
      reportLaunch(true);
      return { ok: true, data };
    } catch (err) {
      const storeError =
        err instanceof XboxAntiCheatUnsupportedError ||
        err instanceof XboxLaunchUnsupportedError ||
        err instanceof EpicAntiCheatUnsupportedError ||
        err instanceof EpicLaunchUnsupportedError
          ? err
          : null;
      reportLaunch(false, storeError?.code ?? "LAUNCH_ERROR");
      if (storeError) return { ok: false, code: storeError.code, message: storeError.message };
      return { ok: false, code: "LAUNCH_ERROR", message: err instanceof Error ? err.message : String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GAME_SET_INSTALL_DIR, async (_event, gameId, detectedPath) => {
    try {
      const game = await getCatalogGame(gameId);
      if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
      const handler = getEngineHandler(game.engine);
      if (!handler?.inspect)
        return { ok: false, code: "NO_HANDLER", message: `Engine '${game.engine}' has no install folder` };
      if (handler.resolvePath) return { ok: true, data: { path: handler.resolvePath(game) } };
      const current = getInstallPath(gameId) ?? game.gameLocation ?? null;
      let picked;
      if (detectedPath) {
        const detected = await detectCached(handler, game);
        const selected = detected.find(
          (install) => path.resolve(install.path).toLowerCase() === path.resolve(detectedPath).toLowerCase(),
        );
        if (!selected) {
          return { ok: false, code: "INVALID_INSTALL", message: "Selected game install is no longer detected" };
        }
        picked = selected.path;
      } else {
        picked = await pickInstallDir(current);
      }
      if (!picked) return { ok: true, data: { path: null } };
      if (handler.isUnsupportedStoreCopy?.(picked, game)) {
        return {
          ok: false,
          code: "STEAM_COPY_REQUIRED",
          message: `This is the Xbox app or Microsoft Store copy of ${game.name}. Only the Steam version works with HypeMyStream.`,
        };
      }
      const invalidPath = handler.validateInstallPath?.(picked, game);
      if (invalidPath) return { ok: false, code: "INVALID_INSTALL", message: invalidPath };
      const chosen = picked;
      await withGameOpsLock(() =>
        setInstall(gameId, { path: chosen, sourceHash: getInstalledSourceHash(gameId) ?? "" }),
      );
      return { ok: true, data: { path: picked } };
    } catch (err) {
      return { ok: false, code: "SET_DIR_ERROR", message: String(err) };
    } finally {
      invalidateDetectCache(gameId);
    }
  });
  ipcMain.handle(IpcChannels.GAME_OPEN_FOLDER, async (_event, gameId) => {
    try {
      const game = await getCatalogGame(gameId);
      if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
      const handler = getEngineHandler(game.engine);
      if (!handler?.openFolder)
        return { ok: false, code: "NO_HANDLER", message: `No folder opener for engine '${game.engine}'` };
      const installPath = await resolveInstallPath(handler, game);
      if (!installPath) return { ok: false, code: "NO_INSTALL", message: "Game install not found" };
      await handler.openFolder(installPath, game);
      return { ok: true, data: { success: true } };
    } catch (err) {
      return { ok: false, code: "OPEN_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GAME_FETCH_DEPENDENCY_LATEST, async (_event, gameId) => {
    try {
      const game = await getCatalogGame(gameId);
      if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
      const handler = getEngineHandler(game.engine);
      if (!handler?.fetchRuntimeLatest) return { ok: true, data: null };
      return { ok: true, data: await handler.fetchRuntimeLatest(game) };
    } catch (err) {
      return { ok: false, code: "DEP_FETCH_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GAME_SIMULATE, async (_event, input) => {
    const start = Date.now();
    const steps = [];
    const ts = () => Date.now() - start;
    try {
      const engine = getGameEngine(input.gameId);
      const healthRes = await checkModHealth(engine, getGamePort(input.gameId), input.gameId);
      if (!healthRes.ok) {
        steps.push({
          name: "Connection Check",
          status: "error",
          detail: "Mod is not reachable. Is the game running with the HypeMyStream mod?",
          timestamp: ts(),
        });
        return { ok: true, data: { steps, generatedCommand: null, giftName: "" } };
      }
      steps.push({
        name: "Connection Check",
        status: "done",
        detail: `Connected — mod v${healthRes.data.modVersion}, player: ${healthRes.data.playerName ?? "unknown"}`,
        timestamp: ts(),
      });
      const mappingsRes = await get(`/api/mappings?gameId=${encodeURIComponent(input.gameId)}`);
      const mapping = mappingsRes.ok
        ? mappingsRes.data.mappings.find((m) => m.giftId === input.giftId && m.enabled)
        : null;
      if (!mapping) {
        steps.push({
          name: "Mapping Lookup",
          status: "error",
          detail: "No enabled mapping found for this gift.",
          timestamp: ts(),
        });
        return { ok: true, data: { steps, generatedCommand: null, giftName: "" } };
      }
      steps.push({
        name: "Mapping Lookup",
        status: "done",
        detail: `Found mapping: ${mapping.templateText.slice(0, 60)}${mapping.templateText.length > 60 ? "..." : ""}`,
        timestamp: ts(),
      });
      const testRes = await post("/api/test-gift", {
        giftId: input.giftId,
        gameId: input.gameId,
        gifterName: input.gifterName,
      });
      if (!testRes.ok) {
        steps.push({ name: "Command Generation", status: "error", detail: testRes.message, timestamp: ts() });
        return { ok: true, data: { steps, generatedCommand: null, giftName: "" } };
      }
      steps.push({
        name: "Command Generation",
        status: "done",
        detail: `Resolved: ${testRes.data.text}`,
        timestamp: ts(),
      });
      steps.push({
        name: "Validation",
        status: "done",
        detail: "Ready to send",
        timestamp: ts(),
      });
      const giftsRes = await get("/api/gifts");
      const giftName = giftsRes.ok ? (giftsRes.data.gifts.find((g) => g.id === input.giftId)?.name ?? "Gift") : "Gift";
      return { ok: true, data: { steps, generatedCommand: testRes.data.text, giftName } };
    } catch (err) {
      steps.push({ name: "Error", status: "error", detail: String(err), timestamp: ts() });
      return { ok: true, data: { steps, generatedCommand: null, giftName: "" } };
    }
  });
  ipcMain.handle(IpcChannels.TEST_GIFT, async (_event, input) => {
    return post("/api/test-gift", input);
  });
  ipcMain.handle(IpcChannels.GET_TICKETS, async () => {
    const result = await get("/api/tickets");
    if (result.ok) return { ok: true, data: result.data.tickets };
    return result;
  });
  ipcMain.handle(IpcChannels.GET_TICKET, async (_event, ticketId) => {
    const result = await get(`/api/tickets/${encodeURIComponent(ticketId)}`);
    if (result.ok) return { ok: true, data: result.data.ticket };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_TICKET, async (_event, input) => {
    const result = await post("/api/tickets", input);
    if (result.ok) return { ok: true, data: result.data.ticket };
    return result;
  });
  ipcMain.handle(IpcChannels.ADD_TICKET_MESSAGE, async (_event, input) => {
    const postResult = await post(`/api/tickets/${encodeURIComponent(input.ticketId)}/messages`, {
      body: input.body,
    });
    if (!postResult.ok) return postResult;
    const getResult = await get(`/api/tickets/${encodeURIComponent(input.ticketId)}`);
    if (getResult.ok) return { ok: true, data: getResult.data.ticket };
    return getResult;
  });
  ipcMain.handle(IpcChannels.PICK_AND_UPLOAD_TICKET_ATTACHMENT, async (e, ticketId) => {
    const { dialog } = await import("electron");
    const win = BrowserWindow.fromWebContents(e.sender);
    const dialogOpts = {
      title: "Select Image",
      properties: ["openFile"],
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp"] }],
    };
    const { canceled, filePaths } = win
      ? await dialog.showOpenDialog(win, dialogOpts)
      : await dialog.showOpenDialog(dialogOpts);
    if (canceled || filePaths.length === 0) {
      return { ok: false, code: "CANCELLED", message: "No file selected." };
    }
    const filePath2 = filePaths[0];
    const { promises: fsp } = await import("node:fs");
    const { basename } = await import("node:path");
    const stats = await fsp.stat(filePath2);
    if (stats.size > 5 * 1024 * 1024) {
      return { ok: false, code: "FILE_TOO_LARGE", message: "File must be under 5 MB." };
    }
    const buffer = await fsp.readFile(filePath2);
    const fileName = basename(filePath2);
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    const mimeMap = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      webp: "image/webp",
    };
    const mimeType = mimeMap[ext] ?? "application/octet-stream";
    if (isLocalUnlimitedEnabled()) {
      const result = await handleLocalApiRequest("POST", `/api/tickets/${encodeURIComponent(ticketId)}/attachments`, {
        fileName,
        bytes: buffer,
        mimeType,
      });
      return result.ok ? { ok: true, data: result.data.attachment } : result;
    }
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), fileName);
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/tickets/${encodeURIComponent(ticketId)}/attachments`, {
        method: "POST",
        body: form,
        headers: { [REQUEST_ID_HEADER]: newRequestId() },
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data.attachment };
      return { ok: false, code: json.error?.code ?? "UPLOAD_FAILED", message: json.error?.message || "Upload failed." };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  const postTicketAttachment = async (ticketId, file, fileName) => {
    if (isLocalUnlimitedEnabled()) {
      const result = await handleLocalApiRequest("POST", `/api/tickets/${encodeURIComponent(ticketId)}/attachments`, {
        fileName,
        bytes: new Uint8Array(await file.arrayBuffer()),
        mimeType: file.type || "application/octet-stream",
      });
      return result.ok ? { ok: true, data: result.data.attachment } : result;
    }
    const form = new FormData();
    form.append("file", file, fileName);
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/tickets/${encodeURIComponent(ticketId)}/attachments`, {
        method: "POST",
        body: form,
        headers: { [REQUEST_ID_HEADER]: newRequestId() },
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data.attachment };
      return { ok: false, code: json.error?.code ?? "UPLOAD_FAILED", message: json.error?.message || "Upload failed." };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  };
  let pickSender = null;
  const ticketImages = createTicketImageStore({
    ...nodeFileDeps,
    pickFiles: async () => {
      if (!pickSender) return null;
      const { dialog } = await import("electron");
      const win = BrowserWindow.fromWebContents(pickSender);
      const dialogOpts = {
        title: "Select Image",
        properties: ["openFile", "multiSelections"],
        filters: [{ name: "Images", extensions: Object.keys(TICKET_IMAGE_TYPES) }],
      };
      const { canceled, filePaths } = win
        ? await dialog.showOpenDialog(win, dialogOpts)
        : await dialog.showOpenDialog(dialogOpts);
      return canceled || filePaths.length === 0 ? null : filePaths;
    },
    thumbnail: (filePath2, width) => {
      const image = nativeImage.createFromPath(filePath2);
      if (image.isEmpty()) return null;
      const size = image.getSize();
      const resized = size.width > width ? image.resize({ width, quality: "good" }) : image;
      return `data:image/jpeg;base64,${resized.toJPEG(82).toString("base64")}`;
    },
    postAttachment: postTicketAttachment,
  });
  ipcMain.handle(IpcChannels.PICK_TICKET_IMAGES, async (e, room) => {
    pickSender = e.sender;
    try {
      return await ticketImages.pick(typeof room === "number" ? room : 0);
    } finally {
      pickSender = null;
    }
  });
  ipcMain.handle(IpcChannels.UPLOAD_PICKED_TICKET_IMAGE, (_e, ticketId, token) => ticketImages.upload(ticketId, token));
  ipcMain.handle(IpcChannels.DISCARD_PICKED_TICKET_IMAGES, (_e, tokens) => {
    ticketImages.discard(Array.isArray(tokens) ? tokens : []);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_TICKET_ATTACHMENT_URL, async (_e, ticketId, attachmentId) => {
    const result = await get(`/api/tickets/${ticketId}/attachments/${attachmentId}`);
    if (result.ok) return { ok: true, data: { fileUrl: result.data.attachment.fileUrl } };
    return result;
  });
  ipcMain.handle(IpcChannels.GET_TICKET_UNREAD, async () => {
    return get("/api/tickets/unread");
  });
  ipcMain.handle(IpcChannels.MARK_TICKET_READ, async (_event, ticketId) => {
    return post(`/api/tickets/${ticketId}/read`);
  });
  ipcMain.handle(IpcChannels.GET_USER_GAMES, async () => {
    const result = await get("/api/user-games");
    if (result.ok) {
      return { ok: true, data: result.data.userGames };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.ADD_USER_GAME, async (_e, gameId) => {
    const result = await post("/api/user-games", { gameId });
    if (result.ok) {
      return { ok: true, data: result.data.userGame };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.REMOVE_USER_GAME, async (_e, gameId) => {
    return del(`/api/user-games/${encodeURIComponent(gameId)}`);
  });
  ipcMain.handle(IpcChannels.REORDER_USER_GAMES, async (_e, gameIds) => {
    return put("/api/user-games/reorder", { gameIds });
  });
  ipcMain.handle(IpcChannels.GET_INJECTION_STATE, async (_e, gameId) => {
    try {
      const installPath = getInstallPath(gameId);
      const smartAppControl = await getSmartAppControlState();
      if (!installPath) {
        return {
          ok: true,
          data: { gameRunning: null, verdict: null, gameStart: null, smartAppControl, blockedFiles: [] },
        };
      }
      const game = await getCatalogGame(gameId);
      const owned =
        getFootprint(installPath, gameId)
          ?.files.filter((f) => !f.preexisted)
          .map((f) => f.rel) ?? [];
      const procs = await listRunningProcesses();
      const gameRunning = isProcessRunningUnder(installPath, procs);
      const gameStart = gameStartUnder(installPath, procs);
      const verdict = game
        ? ((await probeInjectionAsync(game.engine, installPath, gameStart, owned))?.verdict ?? null)
        : null;
      const blockedFiles =
        smartAppControl === "on" &&
        gameRunning === true &&
        gameStart != null &&
        verdict !== null &&
        verdict !== "loader-disabled"
          ? await findBlockedFiles(installPath, gameStart - 5000)
          : [];
      return { ok: true, data: { gameRunning, verdict, gameStart, smartAppControl, blockedFiles } };
    } catch (err) {
      return { ok: false, code: "INJECTION_STATE_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.UNBLOCK_MOD, async (_e, input) => {
    try {
      const { gameId, verdict } = input;
      const installPath = getInstallPath(gameId);
      if (!installPath) return { ok: true, data: { cleared: 0 } };
      if (verdict === "blocked" || verdict === "loader-disabled") {
        log("info", "guided fix: clearing blocked injection", { gameId, verdict });
      }
      const owned =
        getFootprint(installPath, gameId)
          ?.files.filter((f) => !f.preexisted)
          .map((f) => f.rel) ?? [];
      return { ok: true, data: { cleared: unblockOwnedFiles(installPath, owned) } };
    } catch (err) {
      return { ok: false, code: "UNBLOCK_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.OPEN_AV_EXCLUSIONS, async () => {
    if (process.platform !== "win32") return { ok: true, data: { opened: false } };
    try {
      await shell.openExternal("windowsdefender://threat");
      return { ok: true, data: { opened: true } };
    } catch {
      return { ok: true, data: { opened: false } };
    }
  });
  ipcMain.handle(IpcChannels.GET_SMART_APP_CONTROL, async () => ({
    ok: true,
    data: { state: await getSmartAppControlState() },
  }));
  ipcMain.handle(IpcChannels.OPEN_SMART_APP_CONTROL, async () => {
    if (process.platform !== "win32") return { ok: true, data: { opened: false } };
    try {
      await shell.openExternal("windowsdefender://appbrowser");
      return { ok: true, data: { opened: true } };
    } catch {
      return { ok: true, data: { opened: false } };
    }
  });
  ipcMain.handle(IpcChannels.HASH_SOURCE_URL, (_event, url) => hashSourceUrl(url));
  const refreshLiveMappings = async () => {
    const manager2 = getLiveManager();
    const gameId = manager2.activeGameId;
    if (!gameId) return;
    const res = await get(`/api/user-trigger-mappings?gameId=${encodeURIComponent(gameId)}&_t=${Date.now()}`);
    if (res.ok) {
      manager2.updateConfig({ mappings: res.data.mappings });
    }
  };
  ipcMain.handle(IpcChannels.GET_TRIGGER_MAPPINGS, async (_e, gameId) => {
    const result = await get(`/api/user-trigger-mappings?gameId=${encodeURIComponent(gameId)}`);
    if (result.ok) return { ok: true, data: result.data.mappings };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_TRIGGER_MAPPING, async (_e, input) => {
    const body = withPoolHead(input);
    const result = await post("/api/user-trigger-mappings", body);
    if (result.ok) {
      getLiveManager().patchMappings((ms) => [...ms, result.data.mapping]);
      refreshLiveMappings().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_TRIGGER_MAPPING, async (_e, input) => {
    const { id, ...rest } = withPoolHead(input);
    const result = await patch(`/api/user-trigger-mappings/${encodeURIComponent(id)}`, rest);
    if (result.ok) {
      const manager2 = getLiveManager();
      manager2.patchMappings((ms) => ms.map((m) => (m.id === result.data.mapping.id ? result.data.mapping : m)));
      refreshLiveMappings().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_TRIGGER_MAPPING, async (_e, id) => {
    const result = await del(`/api/user-trigger-mappings/${encodeURIComponent(id)}`);
    if (result.ok) {
      getLiveManager().patchMappings((ms) => ms.filter((m) => m.id !== id));
      refreshLiveMappings().catch(() => {});
    }
    return result;
  });
  ipcMain.handle(IpcChannels.REORDER_TRIGGER_MAPPINGS, async (_e, input) => {
    const result = await post("/api/user-trigger-mappings/reorder", input);
    if (result.ok) {
      const manager2 = getLiveManager();
      if (manager2.activeGameId === input.gameId) {
        manager2.updateConfig({ mappings: result.data.mappings });
      }
      return { ok: true, data: result.data.mappings };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.MAPPING_SHARE_GET, async (_e, gameId) => {
    const result = await get(`/api/mapping-shares?gameId=${encodeURIComponent(gameId)}`);
    if (result.ok) return { ok: true, data: result.data.share };
    return result;
  });
  ipcMain.handle(IpcChannels.MAPPING_SHARE_CREATE, async (_e, input) => {
    const result = await post("/api/mapping-shares", input);
    if (result.ok) return { ok: true, data: result.data.share };
    return result;
  });
  ipcMain.handle(IpcChannels.MAPPING_SHARE_LOOKUP, async (_e, code) => {
    const result = await get(`/api/mapping-shares/lookup?code=${encodeURIComponent(code)}`);
    if (result.ok) return { ok: true, data: result.data.preview };
    return result;
  });
  ipcMain.handle(IpcChannels.MAPPING_SHARE_IMPORT, async (_e, input) => {
    const result = await post("/api/mapping-shares/import", input);
    if (result.ok) {
      refreshLiveMappings().catch(() => {});
      return { ok: true, data: result.data };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.KEYBOARD_CLONE_DEFAULTS, async (_e, gameId, platform) => {
    const result = await post(`/api/games/${encodeURIComponent(gameId)}/keyboard-defaults/clone`, { platform });
    if (result.ok) {
      refreshLiveMappings().catch(() => {});
      return { ok: true, data: result.data.mappings };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.KEYBOARD_TEST, async (_e, input) => {
    if (!Array.isArray(input.keys) || input.keys.length === 0) {
      return { ok: false, code: "NO_KEYS", message: "This mapping has no keys to press." };
    }
    getKeyboardDispatcher().enqueue({
      gameId: input.gameId,
      keys: input.keys.map((k) => String(k).toLowerCase()),
      durationMs: Math.max(1, Math.round(input.durationMs)),
      preDelayMs: input.delayMs ?? 0,
    });
    return { ok: true, data: { queued: true } };
  });
  ipcMain.handle(IpcChannels.KEYBOARD_GET_QUEUE_STATUS, async () => {
    return { ok: true, data: getKeyboardDispatcher().getStatus() };
  });
  ipcMain.handle(IpcChannels.KEYBOARD_CLEAR_QUEUE, async (_e, gameId) => {
    const dispatcher = getKeyboardDispatcher();
    if (gameId) dispatcher.clearQueueForGame(gameId);
    else dispatcher.clearQueue();
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.KEYBOARD_SET_ENABLED, async (_e, input) => {
    getKeyboardDispatcher().setGameEnabled(input.gameId, input.enabled);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.KEYBOARD_SET_USER_GAP_MS, async (_e, input) => {
    const res = await patch(`/api/user-games/${encodeURIComponent(input.gameId)}/keyboard-settings`, {
      keyboardGapMs: input.gapMs,
    });
    if (!res.ok) return res;
    let effectiveGap = input.gapMs;
    if (effectiveGap == null) {
      const gamesRes = await getCatalog();
      const game = gamesRes.ok ? gamesRes.data.games.find((g) => g.id === input.gameId) : null;
      effectiveGap = game?.keyboardGapMs ?? 250;
    }
    getKeyboardDispatcher().setGap(input.gameId, effectiveGap);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_USER_AUDIO, async () => {
    const result = await get("/api/audio");
    if (result.ok) return { ok: true, data: result.data.uploads };
    return result;
  });
  ipcMain.handle(IpcChannels.PICK_AND_UPLOAD_AUDIO, async (e) => {
    const { dialog } = await import("electron");
    const win = BrowserWindow.fromWebContents(e.sender);
    const dialogOpts = {
      title: "Select Audio File",
      filters: [{ name: "Audio", extensions: ["mp3", "wav", "ogg", "webm"] }],
      properties: ["openFile"],
    };
    const { canceled, filePaths } = win
      ? await dialog.showOpenDialog(win, dialogOpts)
      : await dialog.showOpenDialog(dialogOpts);
    if (canceled || filePaths.length === 0) {
      return { ok: false, code: "CANCELLED", message: "No file selected." };
    }
    const filePath2 = filePaths[0];
    const { promises: fsp } = await import("node:fs");
    const { basename, extname } = await import("node:path");
    const buffer = await fsp.readFile(filePath2);
    const fileName = basename(filePath2);
    const ext = extname(filePath2).slice(1).toLowerCase();
    const mimeMap = {
      mp3: "audio/mpeg",
      wav: "audio/wav",
      ogg: "audio/ogg",
      webm: "audio/webm",
    };
    const mimeType = mimeMap[ext] ?? "audio/mpeg";
    if (isLocalUnlimitedEnabled()) {
      return { ok: true, data: addLocalMedia("audio", fileName, buffer, mimeType) };
    }
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), fileName);
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/audio/upload`, {
        method: "POST",
        body: form,
        headers: { [REQUEST_ID_HEADER]: newRequestId() },
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data.upload };
      return { ok: false, code: json.error?.code ?? "UPLOAD_FAILED", message: json.error?.message || "Upload failed." };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.UPLOAD_AUDIO_FILE, async (_e, input) => {
    if (!(input?.bytes instanceof Uint8Array) || input.bytes.byteLength === 0) {
      return { ok: false, code: "VALIDATION_ERROR", message: "No audio data provided." };
    }
    const fileName = typeof input.fileName === "string" ? input.fileName.split(/[\\/]/).pop() || "" : "";
    const ext = fileName.includes(".") ? (fileName.split(".").pop() ?? "").toLowerCase() : "";
    const mimeType = AUDIO_MIME_TYPES[ext];
    if (!mimeType) {
      return { ok: false, code: "VALIDATION_ERROR", message: "Use an MP3, WAV, OGG or WebM file." };
    }
    if (isLocalUnlimitedEnabled()) {
      return { ok: true, data: addLocalMedia("audio", fileName, input.bytes, mimeType) };
    }
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(input.bytes)], { type: mimeType }), fileName);
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/audio/upload`, {
        method: "POST",
        body: form,
        headers: { [REQUEST_ID_HEADER]: newRequestId() },
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data.upload };
      return {
        ok: false,
        code: json.error?.code ?? "UPLOAD_FAILED",
        message: json.error?.message || "Upload failed.",
      };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.DELETE_AUDIO, async (_e, id) => {
    return del(`/api/audio/${encodeURIComponent(id)}`);
  });
  ipcMain.handle(IpcChannels.GET_NEWS, async () => {
    const result = await get("/api/news");
    if (result.ok) {
      return { ok: true, data: result.data.news };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.GET_BANNER, async () => {
    const result = await get("/api/banner");
    if (result.ok) return { ok: true, data: result.data.banner };
    return result;
  });
  ipcMain.handle(IpcChannels.GET_APP_STATUS, async () => {
    return get("/api/app-status");
  });
  ipcMain.handle(IpcChannels.GET_CHANGELOGS, async () => {
    const result = await get("/api/changelogs");
    if (result.ok) return { ok: true, data: result.data.changelogs };
    return result;
  });
  ipcMain.handle(IpcChannels.GET_APP_LANGUAGE, () => {
    return { ok: true, data: { language: getAppLanguage() } };
  });
  ipcMain.handle(IpcChannels.SET_APP_LANGUAGE, (_e, language) => {
    if (!isLocale(language)) {
      return { ok: false, error: { code: "INVALID_LANGUAGE", message: "Invalid app language" } };
    }
    setAppLanguage(language);
    setLocale(language);
    if (heartbeatInterval) sendHeartbeat({ languageChanged: true });
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_AUDIO_OUTPUT, () => {
    return { ok: true, data: getAudioOutputPreference() };
  });
  ipcMain.handle(IpcChannels.SET_AUDIO_OUTPUT, (_e, deviceId, label) => {
    const validDeviceId =
      deviceId === null || (typeof deviceId === "string" && deviceId.length > 0 && deviceId.length <= 2048);
    const validLabel = label === null || (typeof label === "string" && label.length <= 512);
    if (!validDeviceId || !validLabel || (deviceId === null && label !== null)) {
      return { ok: false, error: { code: "INVALID_AUDIO_OUTPUT", message: "Invalid audio output device" } };
    }
    setAudioOutputPreference(deviceId, label);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_TIKTOK_REGION, async () => {
    let region = getTikTokRegion();
    if (!region) {
      const meResult = await get("/api/me");
      const marketCode = meResult.ok ? meResult.data.giftSettings?.marketCode : null;
      const desktopCode = marketCode?.toLowerCase() === "gb" ? "uk" : marketCode?.toLowerCase();
      if (isTikTokRegion(desktopCode)) {
        region = desktopCode;
        setTikTokRegion(region);
      }
    }
    return { ok: true, data: { region } };
  });
  ipcMain.handle(IpcChannels.SET_TIKTOK_REGION, async (_e, region) => {
    if (region !== null && !isTikTokRegion(region)) {
      return { ok: false, error: { code: "INVALID_REGION", message: "Invalid TikTok region" } };
    }
    const settingsResult = await post(
      "/api/me/gift-market",
      region === null ? { action: "unlisted" } : { action: "select", marketCode: region },
    );
    if (!settingsResult.ok && settingsResult.code !== "NOT_FOUND") return settingsResult;
    setTikTokRegion(region);
    if (heartbeatInterval) sendHeartbeat({ tiktokRegionChanged: true });
    const manager2 = getLiveManager();
    if (manager2.currentState !== "disconnected") {
      try {
        const giftsRes = await getLiveGiftCatalog();
        if (giftsRes.ok) manager2.updateConfig({ aliases: giftsRes.data.aliases ?? {} });
      } catch (err) {
        log("warn", "Failed to refresh gift aliases after region change", { err: err?.message });
      }
    }
    return { ok: true, data: { success: true } };
  });
  ipcMain.removeHandler(IpcChannels.GIFT_CATALOG_SEEN);
  ipcMain.handle(IpcChannels.GIFT_CATALOG_SEEN, async (_e, runId) => {
    if (typeof runId !== "string" || !runId) {
      return { ok: false, error: { code: "INVALID_RUN_ID", message: "Invalid catalog run id" } };
    }
    const result = await post("/api/me/gift-catalog/seen", { runId });
    if (!result.ok) return result;
    return { ok: true, data: { success: true } };
  });
  ipcMain.removeHandler(IpcChannels.GET_GIFT_NOTICE);
  ipcMain.handle(IpcChannels.GET_GIFT_NOTICE, async (_e, scope) => {
    if (!isGiftNoticeScope(scope)) {
      return { ok: false, code: "INVALID_SCOPE", message: "Invalid gift notice scope" };
    }
    return get(`/api/me/gift-notices?scope=${encodeURIComponent(scope)}`);
  });
  ipcMain.removeHandler(IpcChannels.ACK_GIFT_NOTICE);
  ipcMain.handle(IpcChannels.ACK_GIFT_NOTICE, async (_e, scope, runId) => {
    if (!isGiftNoticeScope(scope) || typeof runId !== "string" || !runId) {
      return { ok: false, code: "INVALID_GIFT_NOTICE", message: "Invalid gift notice acknowledgement" };
    }
    const result = await post("/api/me/gift-notices/ack", { scope, runId });
    if (!result.ok) return result;
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.TWITCH_AUTH_START, async () => {
    const clientId = process.env.TWITCH_CLIENT_ID;
    if (!clientId) {
      return {
        ok: false,
        code: "TWITCH_CLIENT_ID_MISSING",
        message: "Set TWITCH_CLIENT_ID (dev only) to connect Twitch",
      };
    }
    try {
      const { getTwitchAuthSession } = await import("./live/twitch-auth-store");
      const grant = await getTwitchAuthSession().start(clientId);
      void shell.openExternal(grant.verificationUri);
      return {
        ok: true,
        data: { userCode: grant.userCode, verificationUri: grant.verificationUri, expiresIn: grant.expiresIn },
      };
    } catch (err) {
      return { ok: false, code: "TWITCH_AUTH_START_FAILED", message: err.message };
    }
  });
  ipcMain.handle(IpcChannels.TWITCH_AUTH_STATUS, async () => {
    const { getTwitchAuthSession } = await import("./live/twitch-auth-store");
    return { ok: true, data: { status: getTwitchAuthSession().getStatus() } };
  });
  ipcMain.handle(IpcChannels.TWITCH_AUTH_DISCONNECT, async () => {
    const { getTwitchAuthSession } = await import("./live/twitch-auth-store");
    getTwitchAuthSession().disconnect();
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SUBMIT_BUG_REPORT, async (_e, input) => {
    const result = await post("/api/bug-reports", input);
    if (result.ok) return { ok: true, data: { success: true } };
    return result;
  });
  ipcMain.handle(IpcChannels.COLLECT_DIAGNOSTICS, async (_e, games) => {
    try {
      const diagnostics = await collectModDiagnostics(Array.isArray(games) ? games : []);
      return { ok: true, data: diagnostics };
    } catch (err) {
      return {
        ok: false,
        code: "DIAGNOSTICS_ERROR",
        message: err instanceof Error ? err.message : String(err),
      };
    }
  });
  ipcMain.handle(IpcChannels.GET_BUG_REPORT_CATEGORIES, async () => {
    const result = await get("/api/bug-report-categories");
    if (result.ok) return { ok: true, data: result.data.categories };
    return result;
  });
  ipcMain.handle(IpcChannels.MC_GET_SERVER_STATE, async (_e, gameId) => {
    return { ok: true, data: getServerState(gameId) };
  });
  ipcMain.handle(IpcChannels.MC_SETUP_NEW_SERVER, async (_e, input) => {
    return redactMcResult(await setupNewServer(input));
  });
  ipcMain.handle(IpcChannels.MC_GET_DEFAULT_LOCATION, async (_e, gameName) => {
    try {
      return { ok: true, data: await getDefaultLocationInfo(gameName) };
    } catch (err) {
      return { ok: false, code: "LOCATION_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.MC_PICK_SERVER_DIR, async () => {
    return pickServerDirectory();
  });
  ipcMain.handle(IpcChannels.MC_ACCEPT_EULA, async (_e, gameId) => {
    return redactMcResult(acceptEula(gameId));
  });
  ipcMain.handle(IpcChannels.MC_BROWSE_SERVER, async (_e, gameId) => {
    return redactMcResult(await browseForServer(gameId));
  });
  ipcMain.handle(IpcChannels.MC_START_SERVER, async (_e, gameId) => {
    return startServer(gameId);
  });
  ipcMain.handle(IpcChannels.MC_STOP_SERVER, async (_e, gameId) => {
    return stopServer(gameId);
  });
  ipcMain.handle(IpcChannels.MC_RESTART_SERVER, async (_e, gameId) => {
    return restartServer(gameId);
  });
  ipcMain.handle(IpcChannels.MC_SEND_CONSOLE, async (_e, input) => {
    return sendConsoleCommand(input.gameId, input.command);
  });
  ipcMain.handle(IpcChannels.MC_INSTALL_PLUGIN, async (_e, input) => {
    return redactMcResult(await installPlugin(input.gameId, input.url, input.version));
  });
  ipcMain.handle(IpcChannels.MC_REINSTALL_PLUGIN, async (_e, input) => {
    return redactMcResult(await reinstallPlugin(input.gameId, input.url, input.version));
  });
  ipcMain.handle(IpcChannels.MC_UPDATE_CONFIG, async (_e, input) => {
    return redactMcResult(
      updateServerConfig(input.gameId, {
        ramGb: input.ramGb,
        installJava: input.installJava,
        javaPath: input.javaPath,
        maxPlayers: input.maxPlayers,
        admin: input.admin,
        autoStartOnLive: input.autoStartOnLive,
      }),
    );
  });
  ipcMain.handle(IpcChannels.MC_REMOVE_SERVER, async (_e, input) => {
    return removeServer(input.gameId, input.deleteFiles);
  });
  ipcMain.handle(IpcChannels.MC_GET_RUNNING_SERVER, async (_e, excludeGameId) => {
    return { ok: true, data: getRunningServer(excludeGameId ?? undefined) };
  });
  ipcMain.handle(IpcChannels.MC_SWITCH_SERVER, async (_e, gameId) => {
    return switchToServer(gameId);
  });
  ipcMain.handle(IpcChannels.MC_DETECT_JAVA, async () => {
    try {
      const result = await detectJava();
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, code: "DETECT_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.MC_INSTALL_JAVA, async () => {
    return installJava();
  });
  const resolveMcGame = async (gameId) => {
    const game = await getCatalogGame(gameId);
    if (!game) return { ok: false, code: "NO_GAME", message: `Game ${gameId} not found` };
    const engineConfig = game.engineConfig ?? {};
    if (engineConfig.hosting === "remote") {
      return { ok: false, code: "REMOTE_HOSTING", message: `${game.name} runs on HMS servers, not on this PC` };
    }
    if (engineConfig.engine !== "minecraft" || typeof engineConfig.serverVersion !== "string") {
      return { ok: false, code: "NO_SERVER_VERSION", message: `${game.name} has no Minecraft server version` };
    }
    return {
      ok: true,
      data: {
        id: game.id,
        name: game.name,
        serverVersion: engineConfig.serverVersion,
        modFileUrl: game.modFileUrl,
        modVersion: game.modVersion,
        map: engineConfig.map === true,
      },
    };
  };
  setSetupProgressListener((progress) => {
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        win.webContents.send(IpcChannels.MC_SETUP_PROGRESS, progress);
      } catch {}
    }
  });
  ipcMain.handle(IpcChannels.MC_GET_SETUP_PLAN, async (_e, gameId) => {
    try {
      const game = await resolveMcGame(gameId);
      if (!game.ok) return game;
      return { ok: true, data: await getSetupPlan(game.data) };
    } catch (err) {
      return { ok: false, code: "PLAN_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.MC_SETUP_V2, async (_e, input) => {
    try {
      const game = await resolveMcGame(input.gameId);
      if (!game.ok) return game;
      return await setupServerV2(input, game.data);
    } catch (err) {
      return { ok: false, code: "SETUP_FAILED", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.MC_GET_SETUP_PROGRESS, async (_e, gameId) => {
    return { ok: true, data: getSetupProgress(gameId) };
  });
  ipcMain.handle(IpcChannels.MC_OPEN_SERVER_FOLDER, async (_e, gameId) => {
    return openServerFolder(gameId);
  });
  ipcMain.handle(IpcChannels.MC_BACKUP_WORLD, async (_e, gameId) => {
    return backupWorldNow(gameId);
  });
  ipcMain.handle(IpcChannels.MC_RESET_WORLD, async (_e, gameId) => {
    return resetWorld(gameId);
  });
  ipcMain.handle(IpcChannels.MC_REINSTALL_MAP, async (_e, gameId) => {
    return reinstallMap(gameId);
  });
  ipcMain.handle(IpcChannels.MC_DISMISS_MAP_UPDATE, async (_e, gameId) => {
    return redactMcResult(dismissMapUpdate(gameId));
  });
  ipcMain.handle(IpcChannels.MC_MIGRATE_V2, async (_e, gameId) => {
    try {
      const game = await resolveMcGame(gameId);
      if (!game.ok) return game;
      return await migrateServerToV2(game.data);
    } catch (err) {
      return { ok: false, code: "MIGRATE_FAILED", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.GET_JUMPSCARE_SETTINGS, async () => {
    const result = await get("/api/jumpscare-settings");
    if (result.ok) {
      const enabled = result.data.settings.enabled !== "false";
      const manager3 = getLiveManager();
      manager3.jumpscareEnabled = enabled;
      return { ok: true, data: { enabled } };
    }
    const manager2 = getLiveManager();
    return { ok: true, data: { enabled: manager2.jumpscareEnabled } };
  });
  ipcMain.handle(IpcChannels.SET_JUMPSCARE_ENABLED, async (_e, value) => {
    getLiveManager().jumpscareEnabled = value;
    await put("/api/jumpscare-settings", { key: "enabled", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_JUMPSCARE_MAPPINGS, async () => {
    const result = await get("/api/jumpscare-mappings");
    if (result.ok) return { ok: true, data: result.data.mappings };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_JUMPSCARE_MAPPING, async (_e, input) => {
    const result = await post("/api/jumpscare-mappings", input);
    if (result.ok) {
      refreshLiveJumpscares().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_JUMPSCARE_MAPPING, async (_e, input) => {
    const { id, ...rest } = input;
    const result = await patch(`/api/jumpscare-mappings/${encodeURIComponent(id)}`, rest);
    if (result.ok) {
      refreshLiveJumpscares().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_JUMPSCARE_MAPPING, async (_e, id) => {
    const result = await del(`/api/jumpscare-mappings/${encodeURIComponent(id)}`);
    if (result.ok) refreshLiveJumpscares().catch(() => {});
    return result;
  });
  ipcMain.handle(IpcChannels.PICK_JUMPSCARE_MEDIA, async (e) => {
    const { dialog } = await import("electron");
    const win = BrowserWindow.fromWebContents(e.sender);
    const dialogOpts = {
      title: "Select Image",
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp"] }],
      properties: ["openFile"],
    };
    const { canceled, filePaths } = win
      ? await dialog.showOpenDialog(win, dialogOpts)
      : await dialog.showOpenDialog(dialogOpts);
    if (canceled || filePaths.length === 0) {
      return { ok: false, code: "CANCELLED", message: "No file selected." };
    }
    const filePath2 = filePaths[0];
    const { promises: fsp } = await import("node:fs");
    const { basename, extname } = await import("node:path");
    const stats = await fsp.stat(filePath2);
    if (stats.size > 20 * 1024 * 1024) {
      return { ok: false, code: "FILE_TOO_LARGE", message: "File must be under 20 MB." };
    }
    const buffer = await fsp.readFile(filePath2);
    const fileName = basename(filePath2);
    const ext = extname(filePath2).slice(1).toLowerCase();
    const mimeMap = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      webp: "image/webp",
    };
    const mimeType = mimeMap[ext] ?? "application/octet-stream";
    if (isLocalUnlimitedEnabled()) {
      return { ok: true, data: addLocalMedia("jumpscare", fileName, buffer, mimeType) };
    }
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), fileName);
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/jumpscare-media`, {
        method: "POST",
        body: form,
        headers: { [REQUEST_ID_HEADER]: newRequestId() },
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data };
      return { ok: false, code: json.error?.code ?? "UPLOAD_FAILED", message: json.error?.message || "Upload failed." };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  const refreshLiveJumpscares = async () => {
    const manager2 = getLiveManager();
    if (!manager2.activeGameId) return;
    const res = await get("/api/jumpscare-mappings");
    if (res.ok) {
      manager2.updateConfig({
        jumpscareMappings: res.data.mappings,
      });
    }
  };
  ipcMain.handle(IpcChannels.GET_SOUNDBOARD_SETTINGS, async () => {
    const result = await get("/api/soundboard-settings");
    if (result.ok) {
      const enabled = result.data.settings.enabled !== "false";
      const manager3 = getLiveManager();
      manager3.enabled = enabled;
      return { ok: true, data: { enabled } };
    }
    const manager2 = getLiveManager();
    return { ok: true, data: { enabled: manager2.enabled } };
  });
  ipcMain.handle(IpcChannels.SET_SOUNDBOARD_ENABLED, async (_e, value) => {
    getLiveManager().enabled = value;
    await put("/api/soundboard-settings", { key: "enabled", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_SOUNDBOARD_MAPPINGS, async () => {
    const result = await get("/api/soundboard-mappings");
    if (result.ok) return { ok: true, data: result.data.mappings };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_SOUNDBOARD_MAPPING, async (_e, input) => {
    const result = await post("/api/soundboard-mappings", input);
    if (result.ok) {
      refreshLiveSoundboard().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_SOUNDBOARD_MAPPING, async (_e, input) => {
    const { id, ...rest } = input;
    const result = await patch(`/api/soundboard-mappings/${encodeURIComponent(id)}`, rest);
    if (result.ok) {
      refreshLiveSoundboard().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_SOUNDBOARD_MAPPING, async (_e, id) => {
    const result = await del(`/api/soundboard-mappings/${encodeURIComponent(id)}`);
    if (result.ok) refreshLiveSoundboard().catch(() => {});
    return result;
  });
  const refreshLiveSoundboard = async () => {
    const manager2 = getLiveManager();
    if (!manager2.activeGameId) return;
    const [sbRes, audioRes] = await Promise.all([get("/api/soundboard-mappings"), get("/api/audio")]);
    if (sbRes.ok) {
      manager2.updateConfig({
        soundboardMappings: sbRes.data.mappings,
        audioUploads: audioRes.ok ? audioRes.data.uploads : undefined,
      });
    }
  };
  const applyVoiceLockReply = (manager2, res) => {
    if (!res?.ok || typeof res.data.voiceLocked !== "boolean") return;
    manager2.ttsVoiceLocked = res.data.voiceLocked;
    if (res.data.effectiveVoice) manager2.ttsEffectiveVoice = res.data.effectiveVoice;
  };
  ipcMain.handle(IpcChannels.GET_TTS_SETTINGS, async () => {
    const result = await get("/api/tts-settings");
    const manager2 = getLiveManager();
    if (result.ok) {
      const s = result.data.settings;
      const enabled = resolveTtsEnabled(s.enabled);
      const voice = s.voice || DEFAULT_TTS_VOICE_ID;
      const language = s.language || "en";
      const voiceLocked = result.data.voiceLocked === true;
      const effectiveVoice = voiceLocked ? result.data.effectiveVoice || defaultVoiceForLanguage(language) : voice;
      const minMessageLength = Number.parseInt(s.min_message_length, 10) || 2;
      const volume = Number.parseFloat(s.volume);
      const clampedVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.8;
      const { allowedUsers, fanClubMinLevel } = ttsAudienceFromStored(s.allowed_users, s.fan_club_min_level);
      const allowModerators = s.allow_moderators === "true";
      const userCooldownMs = Math.max(0, Number.parseInt(s.user_cooldown_ms, 10) || 5000);
      const maxCommentLength = Math.max(1, Number.parseInt(s.max_comment_length, 10) || 280);
      const blockLetterSpam = s.block_letter_spam === "true";
      const blockMentions = s.block_mentions === "true";
      const blockedWords = parseBlockedWords(s.blocked_words ?? "");
      const randomMode = s.random_mode === "true";
      const playbackGapMs = Math.max(0, Number.parseInt(s.playback_gap_ms, 10) || 1000);
      const requirePrefix = s.require_prefix === "true";
      const commandPrefix = s.command_prefix || "!";
      manager2.ttsEnabled = enabled;
      manager2.ttsVoice = voice;
      manager2.ttsVoiceLocked = voiceLocked;
      manager2.ttsEffectiveVoice = effectiveVoice;
      manager2.ttsLanguage = language;
      manager2.ttsMinMessageLength = minMessageLength;
      manager2.ttsVolume = clampedVolume;
      manager2.ttsAllowedUsers = allowedUsers;
      manager2.ttsFanClubMinLevel = fanClubMinLevel;
      manager2.ttsAllowModerators = allowModerators;
      manager2.ttsUserCooldownMs = userCooldownMs;
      manager2.ttsMaxCommentLength = maxCommentLength;
      manager2.ttsBlockLetterSpam = blockLetterSpam;
      manager2.ttsBlockMentions = blockMentions;
      manager2.ttsBlockedWords = blockedWords;
      manager2.ttsRandomMode = randomMode;
      manager2.ttsPlaybackGapMs = playbackGapMs;
      manager2.ttsRequirePrefix = requirePrefix;
      manager2.ttsCommandPrefix = commandPrefix;
      return {
        ok: true,
        data: {
          enabled,
          voice,
          voiceLocked,
          effectiveVoice,
          language,
          minMessageLength,
          volume: clampedVolume,
          allowedUsers,
          fanClubMinLevel,
          allowModerators,
          userCooldownMs,
          maxCommentLength,
          blockLetterSpam,
          blockMentions,
          blockedWords: manager2.ttsBlockedWords,
          randomMode,
          playbackGapMs,
          requirePrefix,
          commandPrefix: manager2.ttsCommandPrefix,
        },
      };
    }
    return {
      ok: true,
      data: {
        enabled: manager2.ttsEnabled,
        voice: manager2.ttsVoice,
        voiceLocked: manager2.ttsVoiceLocked,
        effectiveVoice: manager2.ttsVoiceLocked ? manager2.ttsEffectiveVoice : manager2.ttsVoice,
        language: manager2.ttsLanguage,
        minMessageLength: manager2.ttsMinMessageLength,
        volume: manager2.ttsVolume,
        allowedUsers: manager2.ttsAllowedUsers,
        fanClubMinLevel: manager2.ttsFanClubMinLevel,
        allowModerators: manager2.ttsAllowModerators,
        userCooldownMs: manager2.ttsUserCooldownMs,
        maxCommentLength: manager2.ttsMaxCommentLength,
        blockLetterSpam: manager2.ttsBlockLetterSpam,
        blockMentions: manager2.ttsBlockMentions,
        blockedWords: manager2.ttsBlockedWords,
        randomMode: manager2.ttsRandomMode,
        playbackGapMs: manager2.ttsPlaybackGapMs,
        requirePrefix: manager2.ttsRequirePrefix,
        commandPrefix: manager2.ttsCommandPrefix,
      },
    };
  });
  ipcMain.handle(IpcChannels.SET_TTS_ENABLED, async (_e, value) => {
    getLiveManager().ttsEnabled = value;
    const res = await put("/api/tts-settings", { key: "enabled", value: String(value) }).catch(() => null);
    noteTtsEnabledSave(value, res?.ok === true);
    if (res?.ok) return { ok: true, data: { success: true } };
    log("warn", "TTS: couldn't save the Enable switch", { value, code: res?.code ?? "NETWORK_ERROR" });
    return res && !res.ok
      ? res
      : { ok: false, code: "NETWORK_ERROR", message: "Couldn't save your text to speech change." };
  });
  ipcMain.handle(IpcChannels.SET_TTS_VOICE, async (_e, value) => {
    const manager2 = getLiveManager();
    manager2.ttsVoice = value;
    const res = await put("/api/tts-settings", { key: "voice", value }).catch(() => null);
    applyVoiceLockReply(manager2, res);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_LANGUAGE, async (_e, value) => {
    const manager2 = getLiveManager();
    manager2.ttsLanguage = value;
    const res = await put("/api/tts-settings", { key: "language", value }).catch(() => null);
    applyVoiceLockReply(manager2, res);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_MIN_MESSAGE_LENGTH, async (_e, value) => {
    const clamped = Math.max(0, Math.round(value));
    getLiveManager().ttsMinMessageLength = clamped;
    await put("/api/tts-settings", { key: "min_message_length", value: String(clamped) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_VOLUME, async (_e, value) => {
    const clamped = Math.max(0, Math.min(1, value));
    getLiveManager().ttsVolume = clamped;
    await put("/api/tts-settings", { key: "volume", value: String(clamped) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_ALLOWED_USERS, async (_e, value, fanClubMinLevel) => {
    const manager2 = getLiveManager();
    const audience = ttsAudienceFromStored(
      value === "fan_club" ? "followers" : value,
      value === "fan_club" ? (fanClubMinLevel ?? 1) : 0,
    );
    manager2.ttsAllowedUsers = audience.allowedUsers;
    manager2.ttsFanClubMinLevel = audience.fanClubMinLevel;
    for (const write of ttsAudienceWrites(audience)) {
      const res = await put("/api/tts-settings", write).catch(() => null);
      if (res?.ok) continue;
      log("warn", "TTS: couldn't save who can be read", { key: write.key, code: res?.code ?? "NETWORK_ERROR" });
      return res && !res.ok
        ? res
        : { ok: false, code: "NETWORK_ERROR", message: "Couldn't save your text to speech change." };
    }
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_USER_COOLDOWN, async (_e, value) => {
    const clamped = Math.max(0, Math.round(value));
    getLiveManager().ttsUserCooldownMs = clamped;
    await put("/api/tts-settings", { key: "user_cooldown_ms", value: String(clamped) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_MAX_COMMENT_LENGTH, async (_e, value) => {
    const clamped = Math.max(1, Math.round(value));
    getLiveManager().ttsMaxCommentLength = clamped;
    await put("/api/tts-settings", { key: "max_comment_length", value: String(clamped) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_ALLOW_MODERATORS, async (_e, value) => {
    getLiveManager().ttsAllowModerators = value;
    await put("/api/tts-settings", { key: "allow_moderators", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_BLOCK_LETTER_SPAM, async (_e, value) => {
    getLiveManager().ttsBlockLetterSpam = value;
    await put("/api/tts-settings", { key: "block_letter_spam", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_BLOCK_MENTIONS, async (_e, value) => {
    getLiveManager().ttsBlockMentions = value;
    await put("/api/tts-settings", { key: "block_mentions", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_BLOCKED_WORDS, async (_e, value) => {
    const manager2 = getLiveManager();
    manager2.ttsBlockedWords = Array.isArray(value) ? value.filter((w) => typeof w === "string") : [];
    const words = manager2.ttsBlockedWords;
    await put("/api/tts-settings", { key: "blocked_words", value: serializeBlockedWords(words) }).catch(() => {});
    return { ok: true, data: { success: true, words } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_RANDOM_MODE, async (_e, value) => {
    getLiveManager().ttsRandomMode = value;
    await put("/api/tts-settings", { key: "random_mode", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_PLAYBACK_GAP, async (_e, value) => {
    const clamped = Math.max(0, Math.round(value));
    getLiveManager().ttsPlaybackGapMs = clamped;
    await put("/api/tts-settings", { key: "playback_gap_ms", value: String(clamped) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_REQUIRE_PREFIX, async (_e, value) => {
    getLiveManager().ttsRequirePrefix = value;
    await put("/api/tts-settings", { key: "require_prefix", value: String(value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.SET_TTS_COMMAND_PREFIX, async (_e, value) => {
    const manager2 = getLiveManager();
    manager2.ttsCommandPrefix = value;
    await put("/api/tts-settings", { key: "command_prefix", value: manager2.ttsCommandPrefix }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_TTS_USER_OVERRIDES, async () => {
    const result = await get("/api/tts-user-overrides");
    if (result.ok) return { ok: true, data: result.data.overrides };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_TTS_USER_OVERRIDE, async (_e, input) => {
    const result = await post("/api/tts-user-overrides", input);
    if (result.ok) {
      refreshLiveTtsOverrides().catch(() => {});
      return { ok: true, data: result.data.override };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_TTS_USER_OVERRIDE, async (_e, input) => {
    const { id, ...rest } = input;
    const result = await patch(`/api/tts-user-overrides/${encodeURIComponent(id)}`, rest);
    if (result.ok) {
      refreshLiveTtsOverrides().catch(() => {});
      return { ok: true, data: result.data.override };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_TTS_USER_OVERRIDE, async (_e, id) => {
    const result = await del(`/api/tts-user-overrides/${encodeURIComponent(id)}`);
    if (result.ok) refreshLiveTtsOverrides().catch(() => {});
    return result;
  });
  const refreshLiveTtsOverrides = async () => {
    const manager2 = getLiveManager();
    if (!manager2.activeGameId) return;
    const res = await get("/api/tts-user-overrides");
    if (res.ok) {
      manager2.updateConfig({
        ttsUserOverrides: res.data.overrides,
      });
    }
  };
  const refreshLiveTtsVoiceLock = async () => {
    const res = await get("/api/tts-settings");
    if (!res.ok) return;
    const manager2 = getLiveManager();
    manager2.ttsVoiceLocked = res.data.voiceLocked === true;
    manager2.ttsEffectiveVoice = res.data.effectiveVoice || defaultVoiceForLanguage(res.data.settings.language);
  };
  ipcMain.handle(IpcChannels.TTS_PREVIEW, async (_e, input) => {
    const result = await generateTts(input.text, input.voice);
    if (!result.ok) {
      return { ok: false, code: "TTS_ERROR", message: result.error };
    }
    return { ok: true, data: { audioBase64: result.base64 } };
  });
  const TTS_PLAYBACK_ISSUE_REASONS = new Set(["stalled", "paused", "media-error", "play-rejected"]);
  ipcMain.on(IpcChannels.TTS_PLAYBACK_ISSUE, (_e, issue) => {
    if (!issue || typeof issue !== "object") return;
    const i = issue;
    const reason = typeof i.reason === "string" && TTS_PLAYBACK_ISSUE_REASONS.has(i.reason) ? i.reason : "unknown";
    const finite = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null);
    log("warn", "TTS: playback stuck, skipped clip", {
      reason,
      positionMs: finite(i.positionMs),
      queued: finite(i.queued),
      detail: typeof i.detail === "string" ? i.detail.slice(0, 300) : undefined,
    });
  });
  ipcMain.handle(IpcChannels.GET_SOUND_OVERLAP_SETTINGS, async () => {
    const defaults = {
      mode: "off",
      bouncer_max: 3,
      bouncer_overflow: "stop-oldest",
      priority_default: 50,
      priority_overlap: "duck",
      cooldown_ms: 500,
      cooldown_scope: "category",
    };
    const result = await get("/api/sound-overlap-settings");
    if (!result.ok) {
      return { ok: true, data: defaults };
    }
    const s = result.data.settings;
    const mode = s.mode === "bouncer" || s.mode === "priority" || s.mode === "cooldown" ? s.mode : "off";
    const bouncerMax = Math.max(1, Math.min(10, Number.parseInt(s.bouncer_max ?? "", 10) || defaults.bouncer_max));
    const bouncerOverflow = s.bouncer_overflow === "drop-new" ? "drop-new" : "stop-oldest";
    const priorityDefault = Math.max(
      0,
      Math.min(100, Number.parseInt(s.priority_default ?? "", 10) || defaults.priority_default),
    );
    const priorityOverlap = s.priority_overlap === "skip" ? "skip" : "duck";
    const cooldownMs = Math.max(0, Math.min(5000, Number.parseInt(s.cooldown_ms ?? "", 10) || defaults.cooldown_ms));
    const cooldownScope = s.cooldown_scope === "same-sound" ? "same-sound" : "category";
    return {
      ok: true,
      data: {
        mode,
        bouncer_max: bouncerMax,
        bouncer_overflow: bouncerOverflow,
        priority_default: priorityDefault,
        priority_overlap: priorityOverlap,
        cooldown_ms: cooldownMs,
        cooldown_scope: cooldownScope,
      },
    };
  });
  ipcMain.handle(IpcChannels.SET_SOUND_OVERLAP_SETTING, async (_e, input) => {
    await put("/api/sound-overlap-settings", { key: input.key, value: String(input.value) }).catch(() => {});
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_WEBHOOK_MAPPING_SETTINGS, async () => {
    const result = await get("/api/webhook-settings");
    if (result.ok) {
      const enabled = result.data.settings.enabled !== "false";
      getLiveManager().webhookEnabled = enabled;
      return {
        ok: true,
        data: { enabled, activeProfileId: result.data.settings.activeProfile ?? DEFAULT_WEBHOOK_PROFILE_ID },
      };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.SET_WEBHOOK_MAPPING_ENABLED, async (_e, value) => {
    const result = await put("/api/webhook-settings", {
      key: "enabled",
      value: String(value),
    });
    if (!result.ok) return result;
    getLiveManager().webhookEnabled = value;
    return result;
  });
  ipcMain.handle(IpcChannels.GET_WEBHOOK_MAPPINGS, async () => {
    const result = await get("/api/webhook-mappings");
    if (result.ok) return { ok: true, data: result.data.mappings };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_WEBHOOK_MAPPING, async (_e, input) => {
    const result = await post("/api/webhook-mappings", input);
    if (result.ok) {
      refreshLiveWebhooks().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_WEBHOOK_MAPPING, async (_e, input) => {
    const { id, ...rest } = input;
    const result = await patch(`/api/webhook-mappings/${encodeURIComponent(id)}`, rest);
    if (result.ok) {
      refreshLiveWebhooks().catch(() => {});
      return { ok: true, data: result.data.mapping };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_WEBHOOK_MAPPING, async (_e, id) => {
    const result = await del(`/api/webhook-mappings/${encodeURIComponent(id)}`);
    if (result.ok) refreshLiveWebhooks().catch(() => {});
    return result;
  });
  ipcMain.handle(IpcChannels.GET_WEBHOOK_PROFILES, async () => get("/api/webhook-profiles"));
  ipcMain.handle(IpcChannels.CREATE_WEBHOOK_PROFILE, async (_e, input) => {
    const result = await post("/api/webhook-profiles", input);
    if (result.ok) return { ok: true, data: result.data.profile };
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_WEBHOOK_PROFILE, async (_e, input) => {
    const { id, ...rest } = input;
    const result = await patch(`/api/webhook-profiles/${encodeURIComponent(id)}`, rest);
    if (result.ok) return { ok: true, data: result.data.profile };
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_WEBHOOK_PROFILE, async (_e, id) => {
    const result = await del(`/api/webhook-profiles/${encodeURIComponent(id)}`);
    if (result.ok) refreshLiveWebhooks().catch(() => {});
    return result;
  });
  ipcMain.handle(IpcChannels.SET_ACTIVE_WEBHOOK_PROFILE, async (_e, profileId) => {
    const result = await put("/api/webhook-profiles/active", { profileId });
    if (result.ok) refreshLiveWebhooks().catch(() => {});
    return result;
  });
  ipcMain.handle(IpcChannels.TEST_WEBHOOK_MAPPING, async (_e, input) => {
    try {
      const parsed = new URL(input.url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { ok: false, code: "VALIDATION_ERROR", message: "URL must be http or https." };
      }
    } catch {
      return { ok: false, code: "VALIDATION_ERROR", message: "Invalid URL." };
    }
    const samplePayload = {
      trigger: input.trigger,
      test: true,
      timestamp: Date.now(),
      sender: "test_user",
      giftId: input.trigger === "gift" ? "test_gift" : null,
      giftName: input.trigger === "gift" ? "Test Gift" : null,
      giftCount: input.trigger === "gift" ? 1 : null,
    };
    try {
      const { net } = await import("electron");
      const tokenizedUrl = applyWebhookUrlTokens(input.url, {
        nickname: "Test User",
        username: "test_user",
        userPicture: TEST_WEBHOOK_USER_PICTURE_URL,
      });
      let finalUrl = tokenizedUrl;
      const init = { method: input.method };
      if (input.method === "POST") {
        init.headers = { "Content-Type": "application/json" };
        init.body = JSON.stringify(samplePayload);
      } else {
        const u = new URL(tokenizedUrl);
        for (const [k, v] of Object.entries(samplePayload)) {
          if (v !== null) u.searchParams.set(k, String(v));
        }
        finalUrl = u.toString();
      }
      const response = await net.fetch(finalUrl, init);
      return {
        ok: true,
        data: { status: response.status, statusText: response.statusText, ok: response.ok },
      };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  const refreshLiveWebhooks = async () => {
    const manager2 = getLiveManager();
    if (manager2.currentState === "disconnected") return;
    const result = await loadWebhookRuntimeConfig(getWebhookRuntimeResource);
    if (!result.ok) {
      log("warn", "Failed to refresh live webhook config", {
        code: result.code,
        message: result.message,
        requestId: result.requestId,
      });
      return;
    }
    manager2.webhookEnabled = result.data.enabled;
    manager2.updateConfig({ webhookMappings: result.data.mappings });
  };
  ipcMain.handle(IpcChannels.LIVE_REFRESH_LOCKS, async () => {
    await Promise.allSettled([
      refreshLiveMappings(),
      refreshLiveSoundboard(),
      refreshLiveJumpscares(),
      refreshLiveWebhooks(),
      refreshLiveTtsVoiceLock(),
    ]);
  });
  ipcMain.handle(IpcChannels.GET_OVERLAY_SETTINGS, async () => {
    const result = await get("/api/overlay-settings");
    if (result.ok) {
      return {
        ok: true,
        data: {
          enabled: result.data.settings.enabled === "true",
          followerAlertEnabled: result.data.settings.follower_alert_enabled === "true",
        },
      };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.SET_OVERLAY_ENABLED, async (_e, value) => {
    const result = await put("/api/overlay-settings", { key: "enabled", value: String(value) });
    return result;
  });
  ipcMain.handle(IpcChannels.SET_OVERLAY_FOLLOWER_ALERT_ENABLED, async (_e, value) => {
    const result = await put("/api/overlay-settings", {
      key: "follower_alert_enabled",
      value: String(value),
    });
    return result;
  });
  ipcMain.handle(IpcChannels.GET_OVERLAYS, async () => {
    const result = await get("/api/overlays");
    if (result.ok) return { ok: true, data: result.data.overlays };
    return result;
  });
  ipcMain.handle(IpcChannels.CREATE_OVERLAY, async (_e, input) => {
    const result = await post("/api/overlays", input);
    if (result.ok) return { ok: true, data: result.data.overlay };
    return result;
  });
  ipcMain.handle(IpcChannels.UPDATE_OVERLAY, async (_e, input) => {
    const { id, ...rest } = input;
    const result = await put(`/api/overlays/${encodeURIComponent(id)}`, rest);
    if (result.ok) {
      try {
        getLiveManager().updateConfig({ likeGoalBars: await loadLikeGoalBars() });
      } catch (err) {
        log("warn", "Failed to refresh likeGoalBars after overlay save", { err: err?.message });
      }
      return { ok: true, data: result.data.overlay };
    }
    return result;
  });
  ipcMain.handle(IpcChannels.DELETE_OVERLAY, async (_e, id) => {
    return del(`/api/overlays/${encodeURIComponent(id)}`);
  });
  ipcMain.handle(IpcChannels.GET_OVERLAY_OBS_URL, async (_e, overlayId) => {
    return get(`/api/overlays/${encodeURIComponent(overlayId)}/obs-url`);
  });
  ipcMain.handle(IpcChannels.ROTATE_OVERLAY_SECRET, async (_e, overlayId) => {
    return post(`/api/overlays/${encodeURIComponent(overlayId)}/secret/rotate`);
  });
  ipcMain.handle(IpcChannels.TEST_OVERLAY_FOLLOWER_ALERT, async (_e, elementId) => {
    return post("/api/overlay-follower-alert", {
      nickname: "TestUser",
      username: "testuser",
      ...(elementId ? { elementId } : {}),
    });
  });
  ipcMain.handle(IpcChannels.GET_BANNER_OVERLAY, async () => {
    return get("/api/banner-overlays/current");
  });
  ipcMain.handle(IpcChannels.GET_BANNER_OVERLAY_OBS_URL, async (_e, bannerOverlayId) => {
    return get(`/api/banner-overlays/${encodeURIComponent(bannerOverlayId)}/obs-url`);
  });
  ipcMain.handle(IpcChannels.ROTATE_BANNER_OVERLAY_SECRET, async (_e, bannerOverlayId) => {
    return post(`/api/banner-overlays/${encodeURIComponent(bannerOverlayId)}/secret/rotate`);
  });
  ipcMain.handle(IpcChannels.GET_BANNER_OVERLAY_GAME_STATE, async (_e, input) => {
    return get(
      `/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/games/${encodeURIComponent(input.gameId)}`,
    );
  });
  ipcMain.handle(IpcChannels.UPDATE_BANNER_OVERLAY_STYLE, async (_e, input) => {
    return put(`/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/style`, { style: input.style });
  });
  ipcMain.handle(IpcChannels.UPDATE_BANNER_OVERLAY_GAME_SETTINGS, async (_e, input) => {
    return put(
      `/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/games/${encodeURIComponent(input.gameId)}`,
      {
        enabled: input.enabled,
        mappingOrder: input.mappingOrder,
        mappingOverrides: input.mappingOverrides,
      },
    );
  });
  ipcMain.handle(IpcChannels.UPDATE_BANNER_OVERLAY_MAPPING_OVERRIDE, async (_e, input) => {
    const body = {};
    if (input.textOverride !== undefined) body.textOverride = input.textOverride;
    if (typeof input.showOnBanner === "boolean") body.showOnBanner = input.showOnBanner;
    if (typeof input.showText === "boolean") body.showText = input.showText;
    return patch(
      `/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/games/${encodeURIComponent(input.gameId)}/mappings/${encodeURIComponent(input.mappingId)}`,
      body,
    );
  });
  ipcMain.handle(IpcChannels.SET_BANNER_OVERLAY_ACTIVE_GAME, async (_e, input) => {
    return post(`/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/active-game`, {
      gameId: input.gameId,
    });
  });
  ipcMain.handle(IpcChannels.UPLOAD_BANNER_OVERLAY_CARD_ART, async (_e, input) => {
    if (!(input.bytes instanceof Uint8Array) || input.bytes.byteLength === 0) {
      return { ok: false, code: "VALIDATION_ERROR", message: "No image data provided." };
    }
    if (isLocalUnlimitedEnabled()) {
      return handleLocalApiRequest(
        "POST",
        `/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/games/${encodeURIComponent(input.gameId)}/art/${encodeURIComponent(input.mappingId)}`,
        { fileName: input.fileName || "card-art.png", bytes: input.bytes, mimeType: "image/png" },
      );
    }
    const form = new FormData();
    form.append("file", new Blob([input.bytes], { type: "image/png" }), input.fileName || "card-art.png");
    try {
      const { net } = await import("electron");
      const response = await net.fetch(
        `${API_BASE_URL}/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/games/${encodeURIComponent(input.gameId)}/art/${encodeURIComponent(input.mappingId)}`,
        { method: "POST", body: form, credentials: "include" },
      );
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data };
      return {
        ok: false,
        code: json.error?.code ?? "UPLOAD_FAILED",
        message: json.error?.message || "Upload failed.",
      };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.REVERT_BANNER_OVERLAY_CARD_ART, async (_e, input) => {
    return del(
      `/api/banner-overlays/${encodeURIComponent(input.bannerOverlayId)}/games/${encodeURIComponent(input.gameId)}/art/${encodeURIComponent(input.mappingId)}`,
    );
  });
  ipcMain.handle(IpcChannels.DELETE_IMAGE, async (_e, url) => {
    if (typeof url !== "string" || url.length === 0) {
      return { ok: false, code: "VALIDATION_ERROR", message: "url is required." };
    }
    if (isLocalUnlimitedEnabled()) return { ok: true, data: { success: true } };
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/media-upload`, {
        method: "DELETE",
        headers: { "content-type": "application/json", [REQUEST_ID_HEADER]: newRequestId() },
        body: JSON.stringify({ url }),
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data };
      return {
        ok: false,
        code: json.error?.code ?? "DELETE_FAILED",
        message: json.error?.message || "Delete failed.",
      };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  ipcMain.handle(IpcChannels.PICK_IMAGE, async (e, bucket = "media") => {
    const { dialog } = await import("electron");
    const win = BrowserWindow.fromWebContents(e.sender);
    const dialogOpts = {
      title: "Select Image",
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp"] }],
      properties: ["openFile"],
    };
    const { canceled, filePaths } = win
      ? await dialog.showOpenDialog(win, dialogOpts)
      : await dialog.showOpenDialog(dialogOpts);
    if (canceled || filePaths.length === 0) {
      return { ok: false, code: "CANCELLED", message: "No file selected." };
    }
    const filePath2 = filePaths[0];
    const { promises: fsp } = await import("node:fs");
    const { basename, extname } = await import("node:path");
    const stats = await fsp.stat(filePath2);
    if (stats.size > 20 * 1024 * 1024) {
      return { ok: false, code: "FILE_TOO_LARGE", message: "File must be under 20 MB." };
    }
    const buffer = await fsp.readFile(filePath2);
    const fileName = basename(filePath2);
    const ext = extname(filePath2).slice(1).toLowerCase();
    const mimeMap = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      webp: "image/webp",
    };
    const mimeType = mimeMap[ext] ?? "application/octet-stream";
    if (isLocalUnlimitedEnabled()) {
      return { ok: true, data: addLocalMedia("image", fileName, buffer, mimeType) };
    }
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), fileName);
    form.append("bucket", bucket);
    try {
      const { net } = await import("electron");
      const response = await net.fetch(`${API_BASE_URL}/api/media-upload`, {
        method: "POST",
        body: form,
        headers: { [REQUEST_ID_HEADER]: newRequestId() },
        credentials: "include",
      });
      const json = await response.json();
      if (json.ok && json.data) return { ok: true, data: json.data };
      return { ok: false, code: json.error?.code ?? "UPLOAD_FAILED", message: json.error?.message || "Upload failed." };
    } catch (err) {
      return { ok: false, code: "NETWORK_ERROR", message: String(err) };
    }
  });
  const luckyLiveConfig = registerLuckyIpcHandlers({
    getCatalogGame: (gameId) => getCatalogGame(gameId),
    getGameCommands: loadGameCommands,
  });
  const streamOverlaysLiveConfig = registerStreamOverlaysIpcHandlers();
  registerMuteWheelIpcHandlers();
  const connectToLive = async (input) => {
    // Never connect to a LIVE without the user's own username: it would play a stranger's gifts and chat.
    if (typeof input?.handle !== "string" || !input.handle.trim()) {
      return { ok: false, code: "LIVE_HANDLE_REQUIRED", message: "Add your LIVE username before you go LIVE." };
    }
    try {
      const luckyConfig = luckyLiveConfig.load();
      const streamOverlaysConfig = streamOverlaysLiveConfig.load();
      const gameScopedFetches = input.gameId
        ? Promise.all([
            get(`/api/user-trigger-mappings?gameId=${encodeURIComponent(input.gameId)}`),
            get(`/api/games/${encodeURIComponent(input.gameId)}/commands`),
          ])
        : Promise.resolve(null);
      const [
        gameScoped,
        giftsRes,
        audioRes,
        soundboardRes,
        sbSettingsRes,
        jumpscareRes,
        jsSettingsRes,
        webhookConfigRes,
      ] = await Promise.all([
        gameScopedFetches,
        getLiveGiftCatalog(),
        get("/api/audio"),
        get("/api/soundboard-mappings"),
        get("/api/soundboard-settings"),
        get("/api/jumpscare-mappings"),
        get("/api/jumpscare-settings"),
        loadWebhookRuntimeConfig(getWebhookRuntimeResource),
      ]);
      if (!webhookConfigRes.ok) {
        return {
          ok: false,
          code: webhookConfigRes.code,
          message: webhookConfigRes.message,
          requestId: webhookConfigRes.requestId,
        };
      }
      const ttsSettingsRes = await get("/api/tts-settings").catch(() => ({
        ok: false,
        code: "FETCH_ERROR",
        message: "",
      }));
      const ttsOverridesRes = await get("/api/tts-user-overrides").catch(() => ({
        ok: false,
        code: "FETCH_ERROR",
        message: "",
      }));
      let mappings = [];
      let commands = [];
      let engine = null;
      let game = null;
      if (input.gameId && gameScoped) {
        const [mappingsRes, commandsRes] = gameScoped;
        if (!mappingsRes.ok) return { ok: false, code: "FETCH_ERROR", message: "Failed to load trigger mappings" };
        if (!commandsRes.ok) return { ok: false, code: "FETCH_ERROR", message: "Failed to load commands" };
        mappings = mappingsRes.data.mappings;
        commands = commandsRes.data.commands;
        const gamesRes = await getCatalog();
        if (!gamesRes.ok) {
          return { ok: false, code: "FETCH_ERROR", message: `Failed to load games list: ${gamesRes.message}` };
        }
        const found = gamesRes.data.games.find((g) => g.id === input.gameId);
        if (!found) return { ok: false, code: "GAME_NOT_FOUND", message: `Game ${input.gameId} not found` };
        game = found;
        engine = found.engine ?? null;
        if (!engine)
          return { ok: false, code: "UNSUPPORTED_GAME", message: "This game is not supported for live connections" };
      }
      const existingMgr = getLiveManager();
      if (existingMgr.sessionId) {
        const staleId = existingMgr.sessionId;
        console.log(`[ipc] Cleaning up prior session ${staleId} before new connect`);
        existingMgr.disconnect();
        await post("/api/sessions/stop", { sessionId: staleId }).catch((err) => {
          console.warn(`[ipc] Cleanup of session ${staleId} failed:`, err);
        });
        existingMgr.sessionId = null;
        setStreamingSession(null);
      }
      const sessionStartRes = await post("/api/sessions/start", {
        gameId: input.gameId,
        deviceId: `desktop_${Date.now()}`,
        platform: input.platform,
      });
      if (!sessionStartRes.ok) {
        return {
          ok: false,
          code: "SESSION_START_FAILED",
          message: `Could not start streaming session: ${sessionStartRes.message}`,
        };
      }
      const sessionId2 = sessionStartRes.data.session.id;
      try {
        const managerForAuth = getLiveManager();
        managerForAuth.modAuthState = "n/a";
        if (input.gameId && engine && sessionStartRes.data.modToken && sessionStartRes.data.actionMap) {
          const freshModToken = sessionStartRes.data.modToken;
          const freshActionMap = new Map(sessionStartRes.data.actionMap.map((e) => [e.commandCode, e.actionId]));
          const actionCount = sessionStartRes.data.actionMap.length;
          log("info", "Mod: /init handshake starting", {
            engine,
            gameId: input.gameId,
            actionCount,
          });
          const initResult = await initMod(
            engine,
            freshModToken,
            sessionStartRes.data.actionMap,
            getGamePort(input.gameId),
          );
          if (initResult.ok) {
            managerForAuth.setModAuth({
              gameId: input.gameId,
              modToken: freshModToken,
              actionMap: freshActionMap,
            });
            managerForAuth.modAuthState = "ok";
            log("info", "Mod: /init handshake succeeded", {
              engine,
              gameId: input.gameId,
              actionCount,
            });
          } else {
            managerForAuth.setModAuth(null);
            managerForAuth.modAuthState = isModConnectionFailure(initResult.code) ? "n/a" : "mod_outdated";
            log("error", "Mod: /init handshake failed — falling back to unsigned", {
              engine,
              gameId: input.gameId,
              actionCount,
              code: initResult.code,
              message: initResult.message,
            });
          }
        } else if (input.gameId) {
          log("info", "Mod: no mod token issued — not entitled to this game, or HMAC not enabled — skipping /init", {
            engine,
            gameId: input.gameId,
          });
        } else {
          log("info", "Mod: feature-only mode (no gameId) — skipping /init");
        }
        const manager2 = getLiveManager();
        if (sbSettingsRes.ok) {
          manager2.enabled = sbSettingsRes.data.settings.enabled !== "false";
        }
        if (jsSettingsRes.ok) {
          manager2.jumpscareEnabled = jsSettingsRes.data.settings.enabled !== "false";
        }
        manager2.webhookEnabled = webhookConfigRes.data.enabled;
        if (ttsSettingsRes.ok) {
          const s = ttsSettingsRes.data.settings;
          manager2.ttsEnabled = resolveTtsEnabled(s.enabled);
          manager2.ttsVoice = s.voice || DEFAULT_TTS_VOICE_ID;
          manager2.ttsVoiceLocked = ttsSettingsRes.data.voiceLocked === true;
          manager2.ttsEffectiveVoice =
            ttsSettingsRes.data.effectiveVoice || defaultVoiceForLanguage(s.language || "en");
          manager2.ttsLanguage = s.language || "en";
          manager2.ttsMinMessageLength = Number.parseInt(s.min_message_length, 10) || 2;
          const vol = Number.parseFloat(s.volume);
          manager2.ttsVolume = Number.isFinite(vol) ? vol : 0.8;
          const audience = ttsAudienceFromStored(s.allowed_users, s.fan_club_min_level);
          manager2.ttsAllowedUsers = audience.allowedUsers;
          manager2.ttsFanClubMinLevel = audience.fanClubMinLevel;
          manager2.ttsAllowModerators = s.allow_moderators === "true";
          manager2.ttsUserCooldownMs = Math.max(0, Number.parseInt(s.user_cooldown_ms, 10) || 5000);
          manager2.ttsMaxCommentLength = Math.max(1, Number.parseInt(s.max_comment_length, 10) || 280);
          manager2.ttsBlockLetterSpam = s.block_letter_spam === "true";
          manager2.ttsBlockMentions = s.block_mentions === "true";
          manager2.ttsBlockedWords = parseBlockedWords(s.blocked_words ?? "");
          manager2.ttsRandomMode = s.random_mode === "true";
          manager2.ttsPlaybackGapMs = Math.max(0, Number.parseInt(s.playback_gap_ms, 10) || 1000);
          manager2.ttsRequirePrefix = s.require_prefix === "true";
          manager2.ttsCommandPrefix = s.command_prefix || "!";
        } else {
          log("warn", "Live: TTS settings unavailable at go-live, keeping current", {
            code: ttsSettingsRes.code,
            ttsEnabled: manager2.ttsEnabled,
          });
        }
        if (input.gameId && engine === "keyboard" && game) {
          getKeyboardDispatcher().setGap(input.gameId, await loadKeyboardGap(get, input.gameId, game.keyboardGapMs));
        }
        manager2.sessionId = sessionId2;
        manager2.giftReportSink = reportGiftEvent;
        await manager2.connect({
          username: input.handle,
          platform: input.platform,
          gameId: input.gameId,
          engine,
          gifts: giftsRes.ok ? giftsRes.data.gifts : [],
          aliases: giftsRes.ok ? (giftsRes.data.aliases ?? {}) : {},
          mappings,
          commands,
          audioUploads: audioRes.ok ? audioRes.data.uploads : [],
          soundboardMappings: soundboardRes.ok ? soundboardRes.data.mappings : [],
          jumpscareMappings: jumpscareRes.ok ? jumpscareRes.data.mappings : [],
          webhookMappings: webhookConfigRes.data.mappings,
          ttsUserOverrides: ttsOverridesRes.ok ? ttsOverridesRes.data.overrides : [],
          likeGoalBars: await loadLikeGoalBars(),
          lucky: await luckyConfig,
          streamOverlays: await streamOverlaysConfig,
        });
        luckyLiveConfig.refreshIfStale();
        streamOverlaysLiveConfig.refreshIfStale();
        await patch(`/api/sessions/${sessionId2}/status`, { status: "active" }).catch((err) => {
          console.warn(`[ipc] Failed to advance session ${sessionId2} to active:`, err);
        });
        managerForAuth.notifyStatus();
        setStreamingSession(manager2.sessionId);
        manager2.onGift = (giftName, gifterName, giftId) => {
          if (manager2.sessionId) {
            console.log(`[GiftAnalytics] Logging gift: ${giftName} from ${gifterName}`);
            post(`/api/sessions/${manager2.sessionId}/gift`, { giftName, gifterName, giftId }).catch(() => {});
          }
        };
        pushBannerActiveGame(input.gameId).catch((err) => {
          log("warn", "Failed to push banner active game after live connect", {
            err: err instanceof Error ? err.message : String(err),
            gameId: input.gameId,
          });
        });
        return { ok: true, data: { status: "connected" } };
      } catch (err) {
        console.warn(`[ipc] Connect failed after session start — rolling back session ${sessionId2}`);
        const failedManager = getLiveManager();
        failedManager.sessionId = null;
        setStreamingSession(null);
        await post("/api/sessions/stop", { sessionId: sessionId2 }).catch((stopErr) => {
          console.warn(`[ipc] Failed to roll back session ${sessionId2}:`, stopErr);
        });
        return {
          ok: false,
          code: "CONNECT_ERROR",
          message: err.message || "Failed to connect",
        };
      }
    } catch (err) {
      return {
        ok: false,
        code: "CONNECT_ERROR",
        message: err.message || "Failed to connect",
      };
    }
  };
  let liveConnectInFlight = null;
  const runLiveConnect = (input) => {
    if (liveConnectInFlight) {
      return Promise.resolve({ ok: false, code: "CONNECT_IN_PROGRESS", message: "A live connection is starting." });
    }
    liveConnectInFlight = (async () => {
      await streamOverlaysLiveConfig.offline.holdForLive();
      const result = await connectToLive(input);
      if (result.ok) streamOverlaysLiveConfig.offline.liveStarted();
      else streamOverlaysLiveConfig.offline.endLive().catch(() => {});
      return result;
    })().finally(() => {
      liveConnectInFlight = null;
    });
    return liveConnectInFlight;
  };
  ipcMain.handle(IpcChannels.LIVE_CONNECT, async (_event, input) => runLiveConnect(input));
  ipcMain.handle(IpcChannels.LIVE_GET_STATUS, async () => {
    const manager2 = getLiveManager();
    return {
      ok: true,
      data: {
        state: manager2.currentState,
        gameId: manager2.activeGameId ?? undefined,
        modAuthState: manager2.modAuthState,
      },
    };
  });
  ipcMain.handle(IpcChannels.LIVE_GET_STATS, async () => ({
    ok: true,
    data: getLiveManager().sessionStats,
  }));
  const runGameSwitch = createGameSwitchQueue(() => {
    const manager2 = getLiveManager();
    return manager2.currentState === "disconnected" ? null : manager2.sessionId;
  });
  ipcMain.handle(IpcChannels.LIVE_SWITCH_GAME, (_e, input) =>
    runGameSwitch(async (sessionId2, isCurrent, isSessionCurrent) => {
      const manager2 = getLiveManager();
      if (manager2.currentState === "disconnected") {
        return { ok: false, code: "NOT_CONNECTED", message: "Not connected to a live stream" };
      }
      if (input.gameId == null) {
        return { ok: false, code: "VALIDATION_ERROR", message: "switchLiveGame requires a gameId" };
      }
      if (manager2.activeGameId === input.gameId) {
        return { ok: true, data: { status: "already-active" } };
      }
      try {
        const [mappingsRes, commandsRes, giftsRes, audioRes, soundboardRes, jumpscareRes] = await Promise.all([
          get(`/api/user-trigger-mappings?gameId=${encodeURIComponent(input.gameId)}`),
          get(`/api/games/${encodeURIComponent(input.gameId)}/commands`),
          getLiveGiftCatalog(),
          get("/api/audio"),
          get("/api/soundboard-mappings"),
          get("/api/jumpscare-mappings"),
        ]);
        if (
          !mappingsRes.ok ||
          !commandsRes.ok ||
          !giftsRes.ok ||
          !audioRes.ok ||
          !soundboardRes.ok ||
          !jumpscareRes.ok
        ) {
          return { ok: false, code: "FETCH_ERROR", message: "Could not load the new game configuration." };
        }
        if (!isCurrent()) return cancelledGameSwitch();
        const gamesRes = await getCatalog();
        if (!gamesRes.ok) {
          return { ok: false, code: "FETCH_ERROR", message: `Failed to load games list: ${gamesRes.message}` };
        }
        const game = gamesRes.data.games.find((g) => g.id === input.gameId);
        if (!game) return { ok: false, code: "GAME_NOT_FOUND", message: `Game ${input.gameId} not found` };
        const engine = game.engine;
        if (!engine) {
          return { ok: false, code: "UNSUPPORTED_GAME", message: "This game is not supported for live connections" };
        }
        if (engine === "keyboard") {
          getKeyboardDispatcher().setGap(input.gameId, await loadKeyboardGap(get, input.gameId, game.keyboardGapMs));
        }
        const nextConfig = {
          gameId: input.gameId,
          engine,
          gifts: giftsRes.ok ? giftsRes.data.gifts : [],
          aliases: giftsRes.ok ? (giftsRes.data.aliases ?? {}) : {},
          mappings: mappingsRes.ok ? mappingsRes.data.mappings : [],
          commands: commandsRes.ok ? commandsRes.data.commands : [],
          audioUploads: audioRes.ok ? audioRes.data.uploads : [],
          soundboardMappings: soundboardRes.ok ? soundboardRes.data.mappings : [],
          jumpscareMappings: jumpscareRes.ok ? jumpscareRes.data.mappings : [],
          likeGoalBars: await loadLikeGoalBars(),
        };
        if (!isCurrent()) return cancelledGameSwitch();
        const sessionRes = await post(`/api/sessions/${encodeURIComponent(sessionId2)}/game`, { gameId: input.gameId });
        if (!isSessionCurrent()) return cancelledGameSwitch();
        if (!sessionRes.ok) {
          return { ok: false, code: sessionRes.code, message: sessionRes.message };
        }
        if (sessionRes.data.session.id !== sessionId2) {
          return { ok: false, code: "SWITCH_ERROR", message: "The live session changed during the game switch." };
        }
        let nextModAuth = null;
        let nextModAuthState = "n/a";
        if (sessionRes.data.modToken && sessionRes.data.actionMap) {
          const freshModToken = sessionRes.data.modToken;
          const freshActionMap = new Map(sessionRes.data.actionMap.map((e) => [e.commandCode, e.actionId]));
          log("info", "Mod: /init handshake starting (game switch)", {
            engine,
            gameId: input.gameId,
            actionCount: sessionRes.data.actionMap.length,
          });
          const initResult = await initMod(engine, freshModToken, sessionRes.data.actionMap, getGamePort(input.gameId));
          if (initResult.ok) {
            nextModAuth = { gameId: input.gameId, modToken: freshModToken, actionMap: freshActionMap };
            nextModAuthState = "ok";
          } else {
            nextModAuthState = isModConnectionFailure(initResult.code) ? "n/a" : "mod_outdated";
            log("error", "Mod: /init handshake failed on game switch", {
              engine,
              gameId: input.gameId,
              code: initResult.code,
              message: initResult.message,
            });
          }
        }
        if (!isSessionCurrent()) return cancelledGameSwitch();
        manager2.setModAuth(nextModAuth);
        manager2.modAuthState = nextModAuthState;
        manager2.updateConfig(nextConfig);
        log("info", "Live: Game switched without reconnecting", { sessionId: sessionId2, gameId: input.gameId });
        pushBannerActiveGame(input.gameId).catch((err) => {
          log("warn", "Failed to push banner active game after live switch", {
            err: err instanceof Error ? err.message : String(err),
            gameId: input.gameId,
          });
        });
        return { ok: true, data: { status: "switched" } };
      } catch (err) {
        return {
          ok: false,
          code: "SWITCH_ERROR",
          message: err.message || "Failed to switch game",
        };
      }
    }),
  );
  ipcMain.handle(IpcChannels.LIVE_DISCONNECT, async () => {
    const manager2 = getLiveManager();
    const sessionId2 = manager2.sessionId;
    manager2.disconnect();
    streamOverlaysLiveConfig.offline.endLive().catch(() => {});
    manager2.sessionId = null;
    manager2.modAuthState = "n/a";
    setStreamingSession(null);
    if (sessionId2) {
      const res = await post("/api/sessions/stop", { sessionId: sessionId2 }).catch((err) => {
        console.warn(`[ipc] Failed to stop session ${sessionId2} on disconnect:`, err);
        return { ok: false };
      });
      if (!res.ok) {
        console.warn(`[ipc] /api/sessions/stop returned non-ok for session ${sessionId2}`);
      }
    }
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.LIVE_GET_NICKNAME_SETTINGS, async () => {
    return { ok: true, data: getNicknameSettings() };
  });
  ipcMain.handle(IpcChannels.LIVE_SET_NORMALIZE_NICKNAMES, async (_e, value) => {
    setNormalizeNicknames(value);
    getLiveManager().normalizeNicknames = value;
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.LIVE_SET_STRIP_EMOJI, async (_e, value) => {
    setStripEmoji(value);
    getLiveManager().stripEmoji = value;
    return { ok: true, data: { success: true } };
  });
  const tiktokLiveSettingsView = () => {
    const { signApiKey, simulation } = getTikTokLiveSettings();
    return {
      hasSignKey: Boolean(signApiKey),
      // Only the end of the key goes to the window: enough to recognise it, not to copy it.
      signKeyHint: signApiKey ? `…${signApiKey.slice(-4)}` : null,
      simulation: simulation || isLiveSimulationForced(),
      simulationForced: isLiveSimulationForced(),
    };
  };
  ipcMain.handle(IpcChannels.LIVE_GET_TIKTOK_SETTINGS, async () => {
    if (!isLocalUnlimitedEnabled()) return { ok: false, code: "LOCAL_ONLY", message: "Only used in local mode." };
    return { ok: true, data: tiktokLiveSettingsView() };
  });
  ipcMain.handle(IpcChannels.LIVE_SET_TIKTOK_SIGN_KEY, async (_e, key) => {
    if (!isLocalUnlimitedEnabled()) return { ok: false, code: "LOCAL_ONLY", message: "Only used in local mode." };
    const next = typeof key === "string" ? key.trim() : "";
    if (next && (next.length > 512 || /\s/.test(next))) {
      return { ok: false, code: "INVALID_SIGN_KEY", message: "That doesn't look like an Euler Stream API key." };
    }
    setTikTokSignApiKey(next || null);
    return { ok: true, data: tiktokLiveSettingsView() };
  });
  ipcMain.handle(IpcChannels.LIVE_SET_TIKTOK_SIMULATION, async (_e, value) => {
    if (!isLocalUnlimitedEnabled()) return { ok: false, code: "LOCAL_ONLY", message: "Only used in local mode." };
    setTikTokLiveSimulation(value === true);
    return { ok: true, data: tiktokLiveSettingsView() };
  });
  ipcMain.handle(IpcChannels.LIVE_INJECT_TEST_EVENT, async (_e, input) => {
    if (!isLocalUnlimitedEnabled()) {
      return { ok: false, code: "DEV_ONLY", message: "Test-event injection is a dev-only harness." };
    }
    const accepted = getLiveManager().injectTestEvent(input?.event, input?.payload);
    return accepted
      ? { ok: true, data: { accepted: true, localSimulation: true } }
      : {
          ok: false,
          code: "NOT_CONNECTED",
          message: "Connect to TikTok LIVE (or turn on offline simulation in Settings) first.",
        };
  });
  ipcMain.handle(IpcChannels.ROBLOX_GET_LINK_CODE, async (_event, gameId) => {
    const result = await get(`/api/roblox-link?gameId=${encodeURIComponent(gameId)}`);
    if (!result.ok) return result;
    return { ok: true, data: result.data.linkCode };
  });
  ipcMain.handle(IpcChannels.ROBLOX_RESET_LINK_CODE, async (_event, gameId) => {
    const result = await post("/api/roblox-link", { gameId });
    if (!result.ok) return result;
    if (!result.data.linkCode) {
      return { ok: false, code: "ROBLOX_LINK_CODE_EMPTY", message: "Server did not return a Roblox link code." };
    }
    return { ok: true, data: result.data.linkCode };
  });
  ipcMain.handle(IpcChannels.ROBLOX_CHECK_HEARTBEAT, async (_event, gameId) => {
    return get(`/api/roblox-heartbeat?gameId=${encodeURIComponent(gameId)}`);
  });
  ipcMain.handle(IpcChannels.MC_REMOTE_GET_LINK, async () => {
    const result = await get("/api/minecraft/link");
    return result.ok ? { ok: true, data: result.data.link } : result;
  });
  ipcMain.handle(IpcChannels.MC_REMOTE_ENSURE_LINK, async (_event, gameId) => {
    const result = await post("/api/minecraft/link", { gameId });
    return result.ok ? { ok: true, data: result.data.link } : result;
  });
  ipcMain.handle(IpcChannels.MC_REMOTE_RESET_LINK, async (_event, gameId) => {
    const result = await post("/api/minecraft/link/reset", { gameId });
    return result.ok ? { ok: true, data: result.data.link } : result;
  });
  ipcMain.handle(IpcChannels.WEBHOOK_WATCH_START, (_event, input) => {
    startWebhookWatch(input.gameId, input.origin);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.WEBHOOK_WATCH_STOP, (_event, gameId) => {
    stopWebhookWatch(gameId);
    return { ok: true, data: { success: true } };
  });
  ipcMain.handle(IpcChannels.GET_APP_VERSION, () => ({
    version: app.getVersion(),
    dev: !app.isPackaged,
  }));
  ipcMain.handle(IpcChannels.GET_API_BASE_URL, () => ({ url: assetBaseUrl() }));
  ipcMain.handle(IpcChannels.COPY_TEXT, (_event, text2) => {
    if (typeof text2 !== "string" || text2.length === 0) {
      return { ok: false, code: "INVALID_TEXT", message: "Text is required" };
    }
    clipboard.writeText(text2);
    return { ok: true, data: { success: true } };
  });
  ipcMain.on(IpcChannels.QUIT_APP, () => app.quit());
  ipcMain.handle(IpcChannels.CLEAR_CACHE, async () => {
    try {
      await session.defaultSession.clearCache();
      log("info", "HTTP cache cleared (manual)");
      return { ok: true, data: { success: true } };
    } catch (err) {
      log("error", "Manual cache clear failed", { error: err instanceof Error ? err.message : String(err) });
      return { ok: false, code: "INTERNAL_ERROR", message: "Failed to clear cache" };
    }
  });
  // Not exposed to the renderer (the auto-updater reports updates). It used to read the cloud update feed;
  // the self-hosted build has no feed of its own, so it only reports the running version.
  ipcMain.handle(IpcChannels.UPDATE_CHECK, () => ({
    ok: true,
    data: {
      updateAvailable: false,
      latestVersion: app.getVersion(),
      currentVersion: app.getVersion(),
      downloadUrl: null,
    },
  }));
  ipcMain.handle(IpcChannels.AUTO_UPDATE_INSTALL, () => {
    for (const win of BrowserWindow.getAllWindows()) win.hide();
    quitAndInstall();
  });
  ipcMain.handle(IpcChannels.AUTO_UPDATE_CHECK, () => {
    checkForUpdatesNow();
  });
  ipcMain.handle(IpcChannels.AUTO_UPDATE_GET_STATUS, () => {
    return getAutoUpdateState();
  });
  ipcMain.handle(IpcChannels.OPEN_URL, async (_e, url) => {
    const loopback = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:[/?#]|$)/i.test(url);
    if (!url.startsWith("https://") && !loopback) {
      return { ok: false, code: "INVALID_URL", message: "Only HTTPS and local overlay URLs are allowed" };
    }
    await shell.openExternal(url);
    return { ok: true, data: { success: true } };
  });
  const GET_ME_CONFIRM_DELAY_MS = 5000;
  const ME_TIMEOUT_MS = 10000;
  let currentRendererView = "dashboard";
  let currentViewGameId = null;
  let heartbeatInterval = null;
  let heartbeatFailures = 0;
  function broadcast(channel, payload) {
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        win.webContents.send(channel, payload);
      } catch {}
    }
  }
  const heartbeatMonitor = createHeartbeatMonitor({
    onStatusChange: (status) => {
      log("info", "api connection status", { ...status });
      broadcast(IpcChannels.CONNECTION_STATUS_CHANGED, status);
    },
  });
  async function handleSessionExpired(source) {
    const wasRunning = heartbeatInterval !== null;
    stopHeartbeat();
    setUserContext(null, null);
    clearFeatureFlags();
    setCatalogUser(null);
    invalidateCatalogCache();
    await clearSessionCookie();
    log("warn", "session expired; showing sign-in", { source, heartbeatWasRunning: wasRunning });
    broadcast(IpcChannels.AUTH_SESSION_EXPIRED);
  }
  ipcMain.handle(IpcChannels.CONNECTION_STATUS_GET, () => heartbeatMonitor.status());
  ipcMain.handle(IpcChannels.CONNECTION_RETRY, async () => {
    if (heartbeatInterval) await sendHeartbeat();
    return heartbeatMonitor.status();
  });
  ipcMain.on(IpcChannels.PRESENCE_VIEW_UPDATE, (_e, view, gameId) => {
    currentRendererView = view;
    currentViewGameId = gameId;
  });
  function deriveActivity() {
    const manager2 = getLiveManager();
    const state = manager2.currentState;
    if (state === "connected") return "live_streaming";
    if (state === "connecting" || state === "reconnecting") return "connecting_tiktok";
    if (["detail", "mapping-config", "game-info"].includes(currentRendererView)) return "configuring_game";
    if (["support", "support-ticket"].includes(currentRendererView)) return "viewing_support";
    return "app_open";
  }
  function deriveActiveGameId() {
    const manager2 = getLiveManager();
    return manager2.activeGameId ?? currentViewGameId;
  }
  async function sendHeartbeat(opts) {
    const manager2 = getLiveManager();
    const startedAt = Date.now();
    const result = await post(
      "/api/presence/heartbeat",
      {
        activity: deriveActivity(),
        tiktokState: manager2.currentState,
        streamingSessionId: manager2.sessionId,
        activeGameId: deriveActiveGameId(),
        appVersion: app.getVersion(),
        // In-app UI language (resolved choice) + raw OS locale (carries the region subtag, e.g. "en-US").
        // Surfaced on the admin presence/directory views for support context only. Gift-market
        // selection is never inferred from the OS locale, IP address, or VPN location.
        language: getAppLanguage(),
        locale: app.getLocale(),
        // The user-declared TikTok gift market, or null before selection/dismissal. Distinct from
        // `locale` (OS-derived) and used as the explicit source for regional gift behavior.
        tiktokRegion: getTikTokRegion(),
        // Set only on the off-cycle beat we fire when the user switches language in-app, so the
        // server persists it immediately instead of waiting for the next session. Regular 15s beats
        // omit it (false), keeping the once-per-session write cadence on the server.
        languageChanged: opts?.languageChanged ?? false,
        // Same as languageChanged for the gift market, so an explicit change can persist
        // mid-session instead of waiting for the next session.
        tiktokRegionChanged: opts?.tiktokRegionChanged ?? false,
      },
      { timeoutMs: 10000 },
    );
    const ms = Date.now() - startedAt;
    if (!heartbeatInterval) return;
    const verdict = heartbeatMonitor.record(result.ok ? { ok: true } : { ok: false, code: result.code });
    if (verdict === "session-expired") {
      await handleSessionExpired("heartbeat");
      return;
    }
    if (result.ok) {
      if (heartbeatFailures > 0) {
        log("info", "presence heartbeat recovered", { afterFailures: heartbeatFailures, ms });
        heartbeatFailures = 0;
      }
      const flagsRevision = result.data.flagsRevision;
      if (flagsRevision && flagsRevision !== getFeatureFlagsRevision()) {
        void loadFeatureFlags(get).then((flags) => {
          if (!flags.ok) log("warn", "feature flags refresh failed", { code: flags.code, message: flags.message });
        });
      }
      return;
    }
    heartbeatFailures += 1;
    log("warn", "presence heartbeat failed", {
      code: result.code,
      message: result.message,
      consecutiveFailures: heartbeatFailures,
      ms,
    });
  }
  function startHeartbeat() {
    if (heartbeatInterval) return;
    heartbeatMonitor.reset();
    heartbeatFailures = 0;
    heartbeatInterval = setInterval(sendHeartbeat, 15000);
    sendHeartbeat();
  }
  function stopHeartbeat() {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
    heartbeatMonitor.reset();
  }
  ipcMain.listeners(IpcChannels.AUTH_LOGIN);
  ipcMain.removeHandler(IpcChannels.AUTH_LOGIN);
  ipcMain.handle(IpcChannels.AUTH_LOGIN, async (_event, input) => {
    const result = await post("/api/auth/login", input);
    if (result.ok) {
      setUserContext(result.data.user.id);
      clearUnsavedTtsEnabled();
      setFeatureFlagUser(result.data.user.id);
      setCatalogUser(result.data.user.id);
      invalidateCatalogCache();
      await loadFeatureFlags(get);
      startHeartbeat();
    }
    return result;
  });
  let communityGiftRefreshRequested = false;
  ipcMain.removeHandler(IpcChannels.AUTH_GET_ME);
  ipcMain.handle(IpcChannels.AUTH_GET_ME, async () => {
    const result = await loadMeConfirmingUnauthorized({
      // 10 s like the heartbeat: during a blip the boot check surfaces as NETWORK_ERROR quickly instead of
      // waiting on a slow API (each auth-store timeout is ~10 s server-side).
      load: () => get("/api/me", { timeoutMs: ME_TIMEOUT_MS }),
      hasSessionCookie,
      wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      delayMs: GET_ME_CONFIRM_DELAY_MS,
      clearSession: clearSessionCookie,
      onConfirming: (first) =>
        log("warn", "getMe unauthorized with a session cookie; confirming once", {
          requestId: first.ok ? undefined : first.requestId,
        }),
    });
    if (!result.ok && result.code === "UNAUTHORIZED") {
      if (heartbeatInterval) await handleSessionExpired("get-me");
      return result;
    }
    if (result.ok) {
      setUserContext(result.data.user.id);
      setFeatureFlagUser(result.data.user.id);
      setCatalogUser(result.data.user.id);
      await loadFeatureFlags(get);
      startHeartbeat();
      if (!communityGiftRefreshRequested) {
        communityGiftRefreshRequested = true;
        void post("/api/me/community-gift/refresh", {}).catch(() => {});
      }
    }
    return result;
  });
  ipcMain.removeHandler(IpcChannels.AUTH_LOGOUT);
  ipcMain.handle(IpcChannels.AUTH_LOGOUT, async () => {
    setUserContext(null, null);
    clearUnsavedTtsEnabled();
    clearFeatureFlags();
    setCatalogUser(null);
    invalidateCatalogCache();
    stopHeartbeat();
    await post("/api/presence/disconnect", { reason: "logout" }).catch(() => {});
    return post("/api/auth/logout", {});
  });
  ipcMain.handle(IpcChannels.FEATURE_FLAGS_GET, () => getRendererFlagSnapshot());
  onFeatureFlagsChanged((snapshot) => {
    log("info", snapshot ? "feature flags updated" : "feature flags cleared", {
      revision: snapshot?.revision ?? null,
      flags: snapshot?.flags ?? {},
    });
    const payload = getRendererFlagSnapshot();
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        win.webContents.send(IpcChannels.FEATURE_FLAGS_CHANGED, payload);
      } catch {}
    }
  });
  const manager = getLiveManager();
  const origConnect = manager.connect.bind(manager);
  const origDisconnect = manager.disconnect.bind(manager);
  manager.connect = async (config) => {
    await origConnect(config);
    if (heartbeatInterval) sendHeartbeat();
  };
  manager.disconnect = (reason) => {
    origDisconnect(reason);
    if (heartbeatInterval) sendHeartbeat();
  };
  powerMonitor.on("resume", () => {
    if (heartbeatInterval) sendHeartbeat();
  });
  app.on("browser-window-focus", () => {
    if (heartbeatInterval) sendHeartbeat();
  });
  let isQuitting = false;
  app.on("before-quit", (event) => {
    if (isQuitting) return;
    isQuitting = true;
    event.preventDefault();
    try {
      stopAllWebhookWatches();
    } catch {}
    try {
      getLiveManager().disconnect();
    } catch {}
    if (isInstallingUpdate()) {
      try {
        stopAllServers();
      } catch {}
      stopHeartbeat();
      setTimeout(() => app.exit(0), 1500);
      return;
    }
    stopHeartbeat();
    Promise.allSettled([
      // save-all + stop every Minecraft server in parallel (capped at 20 s overall), then
      // force-kill leftovers, so quitting the app never loses an unsaved world.
      stopAllServersGracefully(20000).catch(() => stopAllServers()),
      flushAndUpload(),
      flushTelemetry(),
      flushGiftEvents(),
      post("/api/presence/disconnect", { reason: "app_quit" }),
    ]).finally(() => app.quit());
  });
}
