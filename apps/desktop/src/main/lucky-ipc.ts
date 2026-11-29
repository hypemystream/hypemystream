import { ipcMain } from "electron";
import { IpcChannels } from "../shared/ipc-channels";
import { get, put, post, del, patch } from "./api-client";
import { isEnabled, onFeatureFlagsChanged } from "./feature-flags";
import { getLiveManager, getLuckyOrchestrator } from "./live/manager";
import { log } from "./log-collector";
import { isLuckyKind } from "@hms/lucky";

const LUCKY_LIVE_CONFIG_TIMEOUT_MS = 4000;
const LUCKY_LIVE_CONFIG_RETRY_MS = [5000, 15000, 30000, 60000];
function createLuckyLiveConfigLoader(deps) {
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((timer) => clearTimeout(timer));
  let generation = 0;
  let loadedGeneration = null;
  let failureLogged = false;
  let hasConfig = false;
  let unavailable = false;
  let retryWanted = false;
  let retryTimer = null;
  let retryAttempt = 0;
  const fetchConfig = async () => {
    if (!deps.isFlagOn()) return { ok: true, config: null };
    let result;
    try {
      result = await deps.get("/api/lucky-widgets/live-config", {
        timeoutMs: LUCKY_LIVE_CONFIG_TIMEOUT_MS,
      });
    } catch (err) {
      result = { ok: false, code: "NETWORK_ERROR", message: err instanceof Error ? err.message : String(err) };
    }
    if (!result.ok) {
      if (!failureLogged) {
        failureLogged = true;
        deps.log("warn", "Lucky: live config unavailable, Lucky stays off until it loads (retried while live)", {
          code: result.code,
        });
      }
      return { ok: false, retry: result.code !== "NOT_FOUND" };
    }
    if (failureLogged) deps.log("info", "Lucky: live config loaded after a failure");
    failureLogged = false;
    const config = deps.mergeDev ? await deps.mergeDev(result.data) : result.data;
    return { ok: true, config };
  };
  const setUnavailable = (next) => {
    if (next === unavailable) return;
    unavailable = next;
    deps.setUnavailable?.(next);
  };
  const cancelRetry = () => {
    if (retryTimer) clearTimer(retryTimer);
    retryTimer = null;
  };
  const scheduleRetry = () => {
    if (retryTimer || !retryWanted || !deps.isLive()) return;
    const delayMs = LUCKY_LIVE_CONFIG_RETRY_MS[Math.min(retryAttempt, LUCKY_LIVE_CONFIG_RETRY_MS.length - 1)];
    retryAttempt++;
    retryTimer = setTimer(() => {
      retryTimer = null;
      if (!deps.isLive()) {
        retryWanted = false;
        retryAttempt = 0;
        setUnavailable(false);
        return;
      }
      loader.refresh().catch(() => {});
    }, delayMs);
  };
  const settle = (fetched) => {
    if (fetched.ok) {
      retryWanted = false;
      retryAttempt = 0;
      cancelRetry();
      hasConfig = fetched.config !== null;
      setUnavailable(false);
      return;
    }
    retryWanted = fetched.retry;
    setUnavailable(!hasConfig);
    scheduleRetry();
  };
  const loader = {
    async load() {
      cancelRetry();
      retryAttempt = 0;
      hasConfig = false;
      try {
        let mine = generation;
        let fetched = await fetchConfig();
        if (mine !== generation) {
          mine = generation;
          fetched = await fetchConfig();
        }
        loadedGeneration = mine;
        settle(fetched);
        return fetched.ok ? fetched.config : null;
      } catch {
        loadedGeneration = null;
        settle({ ok: false, retry: true });
        return null;
      }
    },
    refreshIfStale() {
      const loaded = loadedGeneration;
      loadedGeneration = null;
      deps.setUnavailable?.(unavailable);
      if (loaded !== null && loaded !== generation) {
        loader.refresh().catch(() => {});
        return;
      }
      scheduleRetry();
    },
    async refresh() {
      const mine = ++generation;
      if (!deps.isLive()) return;
      let fetched;
      try {
        fetched = await fetchConfig();
      } catch {
        fetched = { ok: false, retry: true };
      }
      if (mine !== generation) return;
      settle(fetched);
      if (fetched.ok) deps.apply(fetched.config);
    },
    supersede() {
      generation++;
    },
  };
  return loader;
}
async function devStoreFor(gameId) {
  return null;
}
function invalidKind() {
  return { ok: false, code: "VALIDATION_ERROR", message: "Unknown Lucky kind." };
}
function kindPath(kind) {
  return `/api/lucky-widgets/${encodeURIComponent(kind)}`;
}

export function registerLuckyIpcHandlers(deps) {
  const loader = createLuckyLiveConfigLoader({
    get,
    isFlagOn: () => isEnabled("lucky.widgets"),
    mergeDev: async (config) => {
      return config;
    },
    apply: (config) => getLiveManager().updateConfig({ lucky: config }),
    isLive: () => getLiveManager().currentState !== "disconnected",
    log: (level, message, meta) => log(level, message, meta),
    setUnavailable: (unavailable) => getLiveManager().setLuckyConfigUnavailable(unavailable),
  });
  const refreshLiveLucky = () => {
    loader.refresh().catch(() => {});
  };
  getLiveManager().luckyRefresh = refreshLiveLucky;
  let flagWasOn = isEnabled("lucky.widgets");
  onFeatureFlagsChanged(() => {
    const on = isEnabled("lucky.widgets");
    if (on === flagWasOn) return;
    flagWasOn = on;
    if (!on) getLuckyOrchestrator().reset("flag_off");
    refreshLiveLucky();
  });
  ipcMain.handle(IpcChannels.LUCKY_GET_WIDGETS, async () => {
    return get("/api/lucky-widgets");
  });
  ipcMain.handle(IpcChannels.LUCKY_UPDATE_WIDGET, async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    const { kind, ...body } = input;
    const result = await put(kindPath(kind), body);
    if (!result.ok) return result;
    if (typeof body.enabled === "boolean") {
      loader.supersede();
      getLiveManager().setLuckyEnabled(kind, body.enabled);
    }
    refreshLiveLucky();
    return result;
  });
  ipcMain.handle(IpcChannels.LUCKY_REGENERATE_URL, async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    return post(`${kindPath(input.kind)}/regenerate-url`, {});
  });
  ipcMain.handle(IpcChannels.LUCKY_GET_PROFILES, async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    const result = await get(`${kindPath(input.kind)}/profiles`);
    return result;
  });
  ipcMain.handle(IpcChannels.LUCKY_GET_PROFILE, async (_e, input) => {
    if (!isLuckyKind(input?.kind) || typeof input.gameId !== "string") return invalidKind();
    return loadProfile(input.kind, input.gameId);
  });
  ipcMain.handle(IpcChannels.LUCKY_SAVE_PROFILE, async (_e, input) => {
    if (!isLuckyKind(input?.kind) || typeof input.gameId !== "string") return invalidKind();
    const { kind, gameId, enabled, entries } = input;
    const dev = await devStoreFor();
    let result;
    if (dev) {
      result = { ok: true, data: dev.saveDevLuckyProfile(kind, gameId, { enabled, entries }) };
    } else {
      const saved = await put(`${kindPath(kind)}/profiles/${encodeURIComponent(gameId)}`, { enabled, entries });
      result = saved.ok ? { ok: true, data: saved.data.profile } : saved;
    }
    if (result.ok) refreshLiveLucky();
    return result;
  });
  ipcMain.handle(IpcChannels.LUCKY_DELETE_PROFILE, async (_e, input) => {
    if (!isLuckyKind(input?.kind) || typeof input.gameId !== "string") return invalidKind();
    const dev = await devStoreFor(input.gameId);
    const result = dev
      ? { ok: true, data: { deleted: dev.deleteDevLuckyProfile(input.kind, input.gameId) } }
      : await del(`${kindPath(input.kind)}/profiles/${encodeURIComponent(input.gameId)}`);
    if (result.ok) refreshLiveLucky();
    return result;
  });
  ipcMain.handle(IpcChannels.LUCKY_GET_TRIGGERS, async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    const result = await get(`${kindPath(input.kind)}/triggers`);
    return result.ok ? { ok: true, data: result.data.triggers } : result;
  });
  ipcMain.handle(IpcChannels.LUCKY_CREATE_TRIGGER, async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    const result = await post(`${kindPath(input.kind)}/triggers`, input.trigger);
    if (!result.ok) return result;
    refreshLiveLucky();
    return { ok: true, data: result.data.trigger };
  });
  ipcMain.handle(IpcChannels.LUCKY_UPDATE_TRIGGER, async (_e, input) => {
    if (!isLuckyKind(input?.kind) || typeof input.triggerId !== "string") return invalidKind();
    const result = await patch(`${kindPath(input.kind)}/triggers/${encodeURIComponent(input.triggerId)}`, input.patch);
    if (!result.ok) return result;
    refreshLiveLucky();
    return { ok: true, data: result.data.trigger };
  });
  ipcMain.handle(IpcChannels.LUCKY_DELETE_TRIGGER, async (_e, input) => {
    if (!isLuckyKind(input?.kind) || typeof input.triggerId !== "string") return invalidKind();
    const result = await del(`${kindPath(input.kind)}/triggers/${encodeURIComponent(input.triggerId)}`);
    if (result.ok) refreshLiveLucky();
    return result;
  });
  ipcMain.handle(IpcChannels.LUCKY_PLAY_NOW, async (_e, input) => {
    if (!isLuckyKind(input?.kind) || typeof input.gameId !== "string") return invalidKind();
    if (!isEnabled("lucky.widgets")) return { ok: true, data: { status: "skipped", reason: "refused" } };
    const manager = getLiveManager();
    const mode =
      manager.currentState === "disconnected" ? "test" : manager.activeGameId === input.gameId ? "live" : "animation";
    const manual = await loadManualPlay(input.kind, input.gameId, mode, input.fireEvent !== false);
    if (!manual) return { ok: true, data: { status: "skipped", reason: "refused" } };
    const name = manager.connectedUsername ?? "HypeMyStream";
    const result = getLuckyOrchestrator().playNow(input.kind, manual, {
      nickname: name,
      username: name,
      userPicture: null,
    });
    log("info", "Lucky: play now", { kind: input.kind, gameId: input.gameId, mode, status: result.status });
    return { ok: true, data: result };
  });
  const control = (action) => async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    action(input.kind);
    return { ok: true, data: { success: true } };
  };
  ipcMain.handle(
    IpcChannels.LUCKY_SKIP_CURRENT,
    control((kind) => getLuckyOrchestrator().skipCurrent(kind)),
  );
  ipcMain.handle(
    IpcChannels.LUCKY_CLEAR_QUEUE,
    control((kind) => getLuckyOrchestrator().clear(kind, "cleared by the streamer")),
  );
  ipcMain.handle(
    IpcChannels.LUCKY_RESUME,
    control((kind) => getLuckyOrchestrator().resume(kind)),
  );
  ipcMain.handle(IpcChannels.LUCKY_GET_QUEUE_STATE, async (_e, input) => {
    if (!isLuckyKind(input?.kind)) return invalidKind();
    return { ok: true, data: getLuckyOrchestrator().getQueueState(input.kind) };
  });
  async function loadProfile(kind, gameId) {
    const dev = await devStoreFor();
    if (dev) return { ok: true, data: dev.getDevLuckyProfile(kind, gameId) };
    const result = await get(`${kindPath(kind)}/profiles/${encodeURIComponent(gameId)}`);
    return result.ok ? { ok: true, data: result.data.profile } : result;
  }
  async function loadManualPlay(kind, gameId, mode, fireEvent) {
    const liveWidgets = getLiveManager().luckyConfig?.widgets;
    const [profile, widget, commands, game] = await Promise.all([
      loadProfile(kind, gameId),
      liveWidgets ? (liveWidgets.find((w) => w.kind === kind) ?? null) : loadWidget(kind),
      // On the live game the orchestrator resolves against the live session's commands.
      mode === "live" ? Promise.resolve({ ok: true, data: [] }) : deps.getGameCommands(gameId),
      // getCatalogGame throws when the catalog is unreachable: an unknown engine only means the test fire may
      // fail; the animation still plays, and the IPC call never rejects.
      mode === "live"
        ? Promise.resolve(null)
        : deps.getCatalogGame(gameId).catch((err) => {
            log("warn", "Lucky: play now could not resolve the game's engine", {
              gameId,
              error: err instanceof Error ? err.message : String(err),
            });
            return null;
          }),
    ]);
    if (!profile.ok || !commands.ok) {
      log("warn", "Lucky: play now could not load the profile", {
        kind,
        gameId,
        code: !profile.ok ? profile.code : !commands.ok ? commands.code : undefined,
      });
      return null;
    }
    return {
      mode,
      fireEvent,
      gameId,
      engine: game?.engine ?? null,
      commands: commands.data,
      entries: profile.data?.entries ?? null,
      profileEnabled: profile.data?.enabled ?? false,
      widget,
    };
  }
  async function loadWidget(kind) {
    const result = await get("/api/lucky-widgets");
    return result.ok ? (result.data.widgets[kind] ?? null) : null;
  }
  return loader;
}
